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
import {
  ROLE_CUSTOMER,
  ROLE_SUPER_ADMIN,
} from '@Common/constants/roles.constants';
import { AuthUserDto } from './dto/auth-user.dto';
import { isTenantOperational } from '@Common/utils/tenant-lifecycle';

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

  async login(dto: LoginDto, tenantId: number | null) {
    const user = await this.findUserForLogin(dto, tenantId);
    const token = await this.signUser(user);
    
    // Get enabled features for the user's tenant
    const userDto = await this.toAuthUserDto(user);
    
    return {
      token,
      user: userDto,
    };
  }

  async getProfile(userId: number, tenantId: number | null): Promise<AuthUserDto> {
    const user = await this.db
      .selectFrom('users')
      .select([
        'id',
        'email',
        'first_name',
        'last_name',
        'role_id',
        'is_active',
        'is_platform_admin',
        'tenant_id',
      ])
      .where('id', '=', userId)
      .where((eb) =>
        tenantId != null
          ? eb.or([
              eb('tenant_id', '=', tenantId),
              eb('is_platform_admin', '=', true),
            ])
          : eb('is_platform_admin', '=', true),
      )
      .executeTakeFirst();

    if (!user || !user.is_active) {
      throw new UnauthorizedException('User not found or inactive.');
    }

    return this.toAuthUserDto(user);
  }

  private async findUserForLogin(dto: LoginDto, tenantId: number | null) {
    if (tenantId != null) {
      const tenant = await this.db
        .selectFrom('tenants')
        .select(['is_active', 'deleted_at'])
        .where('id', '=', tenantId)
        .executeTakeFirst();

      if (!tenant || !isTenantOperational(tenant.is_active, tenant.deleted_at)) {
        throw new UnauthorizedException('This storefront is unavailable.');
      }
    }

    let query = this.db
      .selectFrom('users')
      .select([
        'id',
        'email',
        'password_hash',
        'first_name',
        'last_name',
        'role_id',
        'is_active',
        'is_platform_admin',
        'tenant_id',
      ])
      .where('email', '=', dto.email.toLowerCase().trim());

    if (tenantId != null) {
      query = query.where((eb) =>
        eb.or([
          eb('tenant_id', '=', tenantId),
          eb('is_platform_admin', '=', true),
        ]),
      );
    } else {
      query = query.where('is_platform_admin', '=', true);
    }

    const user = await query.executeTakeFirst();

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

    return user;
  }

  private async signUser(user: {
    id: number;
    email: string;
    role_id: number;
    is_platform_admin: boolean | null;
    tenant_id: number | null;
  }): Promise<string> {
    console.log('[DEBUG] signUser - user.tenant_id:', user.tenant_id);
    console.log('[DEBUG] signUser - user.is_platform_admin:', user.is_platform_admin);
    
    let enabledFeatures: string[] = [];
    if (!user.is_platform_admin && user.tenant_id) {
      const features = await this.db
        .selectFrom('tenant_features')
        .innerJoin(
          'platform_features',
          'platform_features.id',
          'tenant_features.feature_id',
        )
        .select('platform_features.slug')
        .where('tenant_features.tenant_id', '=', user.tenant_id)
        .where('tenant_features.is_enabled', '=', true)
        .where('platform_features.is_active', '=', true)
        .execute();

      enabledFeatures = features.map((f) => f.slug);
      console.log('[DEBUG] signUser - queried features from DB:', enabledFeatures);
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

    console.log('[DEBUG] JWT payload being signed:', JSON.stringify(payload, null, 2));

    return this.jwtService.signAsync(payload);
  }

  private async toAuthUserDto(user: {
    id: number;
    email: string;
    first_name: string | null;
    last_name: string | null;
    role_id: number;
    is_platform_admin: boolean | null;
    tenant_id: number | null;
  }): Promise<AuthUserDto> {
    const roleName = user.is_platform_admin
      ? ROLE_SUPER_ADMIN
      : this.rolesLookup.getNameById(user.role_id) ?? ROLE_CUSTOMER;

    // Fetch enabled features for non-super-admin users
    let enabledFeatures: string[] = [];
    if (!user.is_platform_admin && user.tenant_id) {
      const features = await this.db
        .selectFrom('tenant_features')
        .innerJoin(
          'platform_features',
          'platform_features.id',
          'tenant_features.feature_id',
        )
        .select('platform_features.slug')
        .where('tenant_features.tenant_id', '=', user.tenant_id)
        .where('tenant_features.is_enabled', '=', true)
        .where('platform_features.is_active', '=', true)
        .execute();

      enabledFeatures = features.map((f) => f.slug);
    }

    console.log('[DEBUG] toAuthUserDto - user.tenant_id:', user.tenant_id, '- enabledFeatures:', enabledFeatures);

    return {
      id: user.id,
      email: user.email,
      firstName: user.first_name,
      lastName: user.last_name,
      role: roleName,
      roleId: user.role_id,
      tenantId: user.tenant_id,
      isPlatformAdmin: !!user.is_platform_admin,
      enabledFeatures,
    };
  }
}