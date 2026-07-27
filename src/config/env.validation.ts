import { plainToInstance } from 'class-transformer';
import { IsEnum, IsNumber, IsString, validateSync, IsOptional, Min, Max, IsIn } from 'class-validator';
import { APP_LOG_LEVELS } from './logging.config';

enum Environment {
  Development = 'development',
  Production = 'production',
  Test = 'test',
}

export class EnvironmentVariables {
  @IsEnum(Environment)
  NODE_ENV: Environment = Environment.Development;

  @IsNumber()
  @Min(1000)
  @Max(65535)
  PORT: number = 3000;

  @IsString()
  DATABASE_URL: string;

  @IsString()
  DB_HOST: string;

  @IsNumber()
  @Min(1)
  @Max(65535)
  DB_PORT: number;

  @IsString()
  DB_NAME: string;

  @IsString()
  DB_USER: string;

  @IsString()
  DB_PASSWORD: string;

  @IsString()
  JWT_SECRET: string;

  @IsString()
  JWT_EXPIRES_IN: string = '7d';

  @IsString()
  @IsOptional()
  CORS_ORIGIN?: string;

  @IsString()
  @IsOptional()
  CORS_EXTRA_ORIGINS?: string;

  @IsString()
  @IsOptional()
  CORS_DEV_ORIGINS?: string;

  @IsNumber()
  @IsOptional()
  @Min(1000)
  TENANT_DOMAIN_CACHE_TTL_MS?: number = 60_000;

  @IsNumber()
  @IsOptional()
  MAX_FILE_SIZE?: number = 5242880;

  @IsString()
  @IsOptional()
  UPLOAD_PATH?: string = './uploads';

  @IsString()
  @IsOptional()
  STOREFRONT_HTML_ENABLED?: string = 'false';

  @IsString()
  @IsOptional()
  @IsIn([...APP_LOG_LEVELS])
  LOG_LEVEL?: string;

  @IsString()
  @IsOptional()
  LOG_DIR?: string;
}

export function validate(config: Record<string, unknown>) {
  const validatedConfig = plainToInstance(EnvironmentVariables, config, {
    enableImplicitConversion: true,
  });

  const errors = validateSync(validatedConfig, {
    skipMissingProperties: false,
  });

  if (errors.length > 0) {
    const errorMessages = errors
      .map((error) => {
        const constraints = error.constraints
          ? Object.values(error.constraints).join(', ')
          : 'Unknown error';
        return `${error.property}: ${constraints}`;
      })
      .join('\n');

    throw new Error(`Environment validation failed:\n${errorMessages}`);
  }

  return validatedConfig;
}
