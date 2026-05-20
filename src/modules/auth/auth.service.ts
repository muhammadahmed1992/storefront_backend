// src/modules/auth/auth.service.ts
import { Injectable, UnauthorizedException, BadRequestException, Inject } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Kysely } from 'kysely';
import * as bcrypt from 'bcrypt';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { RolesLookupService } from '@Common/services/roles-lookup.service';
import { ROLE_CUSTOMER } from '@Common/constants/roles.constants';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly jwtService: JwtService,
    private readonly rolesLookup: RolesLookupService,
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
          role_id: this.rolesLookup.requireIdByName(ROLE_CUSTOMER),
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
      .select(['id', 'email', 'password_hash', 'role_id', 'is_active', 'is_platform_admin', 'tenant_id'])
      .where('email', '=', dto.email.toLowerCase().trim())
      .where((eb) => 
        eb.or([
          eb('tenant_id', '=', tenantId),
          eb('is_platform_admin', '=', true)  // Allow super admin login from any domain
        ])
      )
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

    // Get enabled features for tenant (if not super admin)
    let enabledFeatures: string[] = [];
    if (!user.is_platform_admin && user.tenant_id) {
      const features = await this.db
        .selectFrom('tenant_features')
        .innerJoin('platform_features', 'platform_features.id', 'tenant_features.feature_id')
        .select('platform_features.slug')
        .where('tenant_features.tenant_id', '=', user.tenant_id)
        .where('tenant_features.is_enabled', '=', true)
        .where('platform_features.is_active', '=', true)
        .execute();
      
      enabledFeatures = features.map(f => f.slug);
    }

    const roleName = this.rolesLookup.getNameById(user.role_id);

    const payload = {
      sub: user.id,
      email: user.email,
      roleId: user.role_id,
      roleName: roleName ?? null,
      tenantId: user.tenant_id,
      isPlatformAdmin: user.is_platform_admin || false,
      enabledFeatures,
    };

    return this.jwtService.signAsync(payload);
  }
}