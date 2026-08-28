import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { join } from 'path';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { CorsOriginValidator } from './common/services/cors-origin.validator';
import { ValidationPipe, RequestMethod } from '@nestjs/common';
import { StripParsedQueryPipe } from './common/pipes/parse-query.pipe';
import { parseQueryMiddleware } from './common/middleware/parse-query.middleware';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { Request, Response, NextFunction } from 'express';
import { TenantContextMiddleware } from './data-access/tenant-context/tenant-context.middleware';
import { StorefrontHtmlMiddleware } from './modules/storefront-html/storefront-html.middleware';
import { isStorefrontHtmlRoute } from './modules/storefront-html/routes/storefront-route.resolver';
import { Logger } from 'nestjs-pino';
import { resolveLogDirectory } from './config/logging.config';

async function bootstrap() {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    bufferLogs: true,
  });

  app.useLogger(app.get(Logger));
  const logger = app.get(Logger);

  try {
    // Nested filter[...] query params (ParsedQuery contract) require the extended parser.
    app.set('query parser', 'extended');

    const corsOriginValidator = app.get(CorsOriginValidator);

    app.use(cookieParser());
    app.use(parseQueryMiddleware);

    const tenantMiddleware = app.get(TenantContextMiddleware);
    app.use((req: Request, res: Response, next: NextFunction) => {
      void tenantMiddleware.use(req, res, next);
    });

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

    app.useStaticAssets(join(process.cwd(), 'wwwroot'), {
      prefix: '/',
    });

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

    app.setGlobalPrefix('api', {
      exclude: [
        'health',
        'docs',
        'docs-json',
        { path: '', method: RequestMethod.GET },
      ],
    });

    if (process.env.NODE_ENV !== 'production') {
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
    }

    app.useGlobalInterceptors(new TransformInterceptor());
    app.useGlobalFilters(new HttpExceptionFilter());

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

    app.enableShutdownHooks();

    const port = process.env.PORT || 3000;
    await app.listen(port);

    const logDir = resolveLogDirectory();
    logger.log(`Application listening on http://localhost:${port}`);
    logger.log(`Health check: http://localhost:${port}/health`);
    logger.log(`API: http://localhost:${port}/api`);
    logger.log(`Log file: ${join(logDir, 'app.log')}`);
    logger.log(`Environment: ${process.env.NODE_ENV || 'development'}`);
  } catch (error) {
    logger.error({ err: error }, 'Application failed to start');
    process.exit(1);
  }
}

bootstrap();
