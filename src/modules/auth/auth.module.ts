// src/modules/auth/auth.module.ts
import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { AuthTokensService } from './auth-tokens.service';

@Module({
  controllers: [AuthController],
  providers: [AuthService, AuthTokensService],
  exports: [AuthService, AuthTokensService],
})
export class AuthModule {}