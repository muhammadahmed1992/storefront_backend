import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { TransformInterceptor } from './common/interceptors/transform.interceptor';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';
import { ValidationPipe } from '@nestjs/common';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  // 1. Success Transfomer Interceptor
  app.useGlobalInterceptors(new TransformInterceptor());

  // 2. Failure/Validation Transformer Filter
  app.useGlobalFilters(new HttpExceptionFilter());
  
  // 3. Strict Validation Pipes for incoming DTO validations
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // strip out properties not defined in the DTO schema
      transform: true, // auto-convert types (e.g., string to number in params)
    }),
  );
  
  const port = process.env.PORT || 3000;
  await app.listen(port);
  console.log(`🚀 Application is running on: http://localhost:${port}`);
}
bootstrap();
