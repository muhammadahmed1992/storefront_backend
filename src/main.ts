import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { CorsOriginValidator } from './common/services/cors-origin.validator';
import { ValidationPipe, Logger, RequestMethod } from '@nestjs/common';
import { StripParsedQueryPipe } from './common/pipes/parse-query.pipe';
import { parseQueryMiddleware } from './common/middleware/parse-query.middleware';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { Request, Response, NextFunction } from 'express';
import { TenantContextMiddleware } from './data-access/tenant-context/tenant-context.middleware';
import { StorefrontHtmlMiddleware } from './modules/storefront-html/storefront-html.middleware';
import { isStorefrontHtmlRoute } from './modules/storefront-html/routes/storefront-route.resolver';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  try {
    const app = await NestFactory.create<NestExpressApplication>(AppModule, {
      logger: ['error', 'warn', 'log', 'debug', 'verbose'],
    });

    // Nested filter[...] query params (ParsedQuery contract) require the extended parser.
    app.set('query parser', 'extended');

    const corsOriginValidator = app.get(CorsOriginValidator);

    // 1. Cookie parser for JWT refresh tokens
    app.use(cookieParser());

    // Parse ParsedQuery (page, pageSize, filter, sort, search) before Nest validation.
    app.use(parseQueryMiddleware);

    // Tenant resolution for all HTTP routes (Nest 11 module path wildcards miss /api/*).
    const tenantMiddleware = app.get(TenantContextMiddleware);
    app.use((req: Request, res: Response, next: NextFunction) => {
      void tenantMiddleware.use(req, res, next);
    });

    // Cacheable storefront HTML (except home — dedicated controller). Nest 11 middleware
    // wildcards miss nested paths such as /categories/:slug.
    const storefrontHtmlMiddleware = app.get(StorefrontHtmlMiddleware);
    app.use((req: Request, res: Response, next: NextFunction) => {
      if (req.method !== 'GET') {
        return next();
      }
      const pathname = (req.path || '/').split('?')[0] || '/';
      if (pathname === '/' || !isStorefrontHtmlRoute(pathname)) {
        return next();
      }
      void storefrontHtmlMiddleware.use(req, res, next);
    });

    // 1b. Serve uploaded files (matches legacy /uploads/* paths)
    app.useStaticAssets(join(process.cwd(), 'wwwroot'), {
      prefix: '/',
    });

    // 2. Dynamic CORS — origins validated against registered tenant domains
    app.enableCors({
      origin: (origin, callback) => {
        corsOriginValidator
          .validateOrigin(origin)
          .then((allowed) => callback(null, allowed))
          .catch(() => callback(null, false));
      },
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'X-Tenant-ID',
        'x-tenant-domain',
        'Idempotency-Key',
      ],
    });

    // 3. Global prefix for all API routes
    app.setGlobalPrefix('api', {
      exclude: [
        'health',
        'docs',
        'docs-json',
        { path: '', method: RequestMethod.GET },
      ],
    });

    // 4. Swagger/OpenAPI documentation
    const config = new DocumentBuilder()
      .setTitle('ISR Multi-Tenant Ecommerce API')
      .setDescription(
        'Production-grade API for ISR-based multi-tenant ecommerce marketplace with zero-trust checkout',
      )
      .setVersion('1.0')
      .setContact(
        'API Support',
        'https://github.com/your-org/storefront',
        'support@example.com',
      )
      .setLicense('MIT', 'https://opensource.org/licenses/MIT')
      .addServer('http://localhost:3000', 'Development Server')
      .addServer('https://api.example.com', 'Production Server')
      .addBearerAuth(
        {
          type: 'http',
          scheme: 'bearer',
          bearerFormat: 'JWT',
          name: 'JWT',
          description: 'Enter JWT token',
          in: 'header',
        },
        'JWT-auth',
      )
      .addApiKey(
        {
          type: 'apiKey',
          name: 'X-Tenant-ID',
          in: 'header',
          description: 'Tenant identifier for multi-tenant isolation',
        },
        'tenant-header',
      )
      .addTag('Auth', 'Authentication and authorization endpoints')
      .addTag('Products', 'Product catalog management')
      .addTag('Orders', 'Order processing and management')
      .addTag('Users', 'User profile management')
      .addTag('Health', 'System health and monitoring')
      .build();

    const document = SwaggerModule.createDocument(app, config);
    SwaggerModule.setup('docs', app, document, {
      customSiteTitle: 'Storefront API Documentation',
      customfavIcon: 'https://nestjs.com/img/logo-small.svg',
      customCss: '.swagger-ui .topbar { display: none }',
      swaggerOptions: {
        persistAuthorization: true,
        docExpansion: 'none',
        filter: true,
        showRequestDuration: true,
        syntaxHighlight: {
          activate: true,
          theme: 'monokai',
        },
      },
    });

    // 5. Logging interceptor (request/response tracking)
    app.useGlobalInterceptors(new LoggingInterceptor());

    // 6. Success transformer interceptor
    app.useGlobalInterceptors(new TransformInterceptor());

    // 7. Error handling filter
    app.useGlobalFilters(new HttpExceptionFilter());

    // 8. Strip ParsedQuery keys before strict DTO validation.
    app.useGlobalPipes(
      new StripParsedQueryPipe(),
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    // 9. Graceful shutdown handlers
    app.enableShutdownHooks();

    const port = process.env.PORT || 3000;
    await app.listen(port);

    logger.log(`🚀 Application is running on: http://localhost:${port}`);
    logger.log(`📊 Health check available at: http://localhost:${port}/health`);
    logger.log(`🔗 API endpoints available at: http://localhost:${port}/api`);
    logger.log(`📚 API documentation available at: http://localhost:${port}/docs`);
    logger.log(`📄 OpenAPI JSON available at: http://localhost:${port}/docs-json`);
    logger.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  } catch (error) {
    logger.error('❌ Failed to start application', error);
    process.exit(1);
  }
}

bootstrap();
