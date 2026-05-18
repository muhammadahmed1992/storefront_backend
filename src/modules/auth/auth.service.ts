// src/modules/auth/auth.service.ts
import { Injectable, UnauthorizedException, BadRequestException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Kysely } from 'kysely';
import * as bcrypt from 'bcrypt';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto, tenantId: number) {
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    try {
      return await this.db
        .insertInto('users')
        .values({
          tenant_id: tenantId,
          email: dto.email.toLowerCase().trim(),
          password_hash: passwordHash,
          first_name: dto.firstName,
          last_name: dto.lastName,
          role_id: 1, // Defaulting to standard customer/user role
          is_active: true,
        })
        .returning(['id', 'email', 'first_name', 'last_name', 'created_at'])
        .executeTakeFirstOrThrow();
    } catch (error: any) {
      if (error.code === '23505') {
        throw new BadRequestException('An account with this email already exists on this storefront.');
      }
      throw error;
    }
  }

  async validateAndSignUser(dto: LoginDto, tenantId: number): Promise<string> {
    const user = await this.db
      .selectFrom('users')
      .select(['id', 'email', 'password_hash', 'role_id', 'is_active'])
      .where('email', '=', dto.email.toLowerCase().trim())
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst();

    if (!user || !user.password_hash) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    if (!user.is_active) {
      throw new UnauthorizedException('This account has been deactivated.');
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.password_hash);
    if (!passwordMatches) {
      throw new UnauthorizedException('Invalid credentials.');
    }

    const payload = {
      sub: user.id,
      email: user.email,
      roleId: user.role_id,
      tenantId: tenantId,
    };

    return this.jwtService.signAsync(payload);
  }
}