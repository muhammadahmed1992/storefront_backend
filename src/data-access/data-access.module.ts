import { Module, Global, NestModule, MiddlewareConsumer, RequestMethod } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { Pool } from 'pg';
import { Kysely, PostgresDialect } from 'kysely';
import cookieParser from 'cookie-parser';
import { DATABASE_CONNECTION } from './database.constants';
import { TenantContextMiddleware } from './tenant-context/tenant-context.middleware';
import { TenantDomainCacheService } from './tenant-context/tenant-domain-cache.service';
import { DB } from './database.types'; // 1. Ensure DB type is imported here
import { TenantTestController } from './tenant-test.controller';
import { ConfigModule, ConfigService } from '@nestjs/config';

const devControllers =
  process.env.NODE_ENV !== 'production' ? [TenantTestController] : [];

@Global()
@Module({
  imports: [
      JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (configService: ConfigService) => ({
        secret: configService.get<string>('JWT_SECRET'),
        signOptions: { expiresIn: '1d' },
      }),
    }),
  ],
  providers: [
    TenantDomainCacheService,
    TenantContextMiddleware,
    {
        provide: DATABASE_CONNECTION,
        inject: [ConfigService],
        useFactory: (configService: ConfigService) => {
          const connectionString = configService.get<string>('DATABASE_URL');

          if (!connectionString) {
            throw new Error('Database connection string is not defined in environment variables.');
          }
          const pool = new Pool({
            connectionString,
            max: 20,
            idleTimeoutMillis: 30000,
            connectionTimeoutMillis: 2000,
          });

          // Initialize and return Kysely wrapper instance
          return new Kysely<DB>({
            dialect: new PostgresDialect({ pool }),
          });
        },
      },
    ],
  controllers: devControllers,
  exports: [DATABASE_CONNECTION, JwtModule, TenantDomainCacheService],
})
export class DataAccessModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(cookieParser()).forRoutes({ path: '*', method: RequestMethod.ALL });

    consumer.apply(TenantContextMiddleware).forRoutes({ path: '*', method: RequestMethod.ALL });
  }
}
