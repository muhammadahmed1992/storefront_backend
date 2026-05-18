import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { LoggingInterceptor } from './common/interceptors/logging.interceptor';
import { ValidationPipe, Logger } from '@nestjs/common';
import cookieParser from 'cookie-parser';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  try {
    const app = await NestFactory.create(AppModule, {
      logger: ['error', 'warn', 'log', 'debug', 'verbose'],
    });

    // 1. Cookie parser for JWT refresh tokens
    app.use(cookieParser());

    // 2. CORS configuration
    const corsOrigins = process.env.CORS_ORIGIN?.split(',') || [
      'http://localhost:3000',
      'http://localhost:8080',
    ];
    app.enableCors({
      origin: corsOrigins,
      credentials: true,
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization', 'X-Tenant-ID'],
    });

    // 3. Global prefix for all API routes
    app.setGlobalPrefix('api', {
      exclude: ['health'],
    });

    // 4. Logging interceptor (request/response tracking)
    app.useGlobalInterceptors(new LoggingInterceptor());

    // 5. Success transformer interceptor
    app.useGlobalInterceptors(new TransformInterceptor());

    // 6. Error handling filter
    app.useGlobalFilters(new HttpExceptionFilter());

    // 7. Strict validation pipes for incoming DTO validations
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        transform: true,
        forbidNonWhitelisted: true,
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    // 8. Graceful shutdown handlers
    app.enableShutdownHooks();

    const port = process.env.PORT || 3000;
    await app.listen(port);

    logger.log(`🚀 Application is running on: http://localhost:${port}`);
    logger.log(`📊 Health check available at: http://localhost:${port}/health`);
    logger.log(`🔗 API endpoints available at: http://localhost:${port}/api`);
    logger.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  } catch (error) {
    logger.error('❌ Failed to start application', error);
    process.exit(1);
  }
}

bootstrap();
