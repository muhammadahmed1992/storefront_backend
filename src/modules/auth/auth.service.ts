// src/modules/auth/auth.service.ts
import { Injectable, UnauthorizedException, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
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
import {
  INVALID_CREDENTIALS_MESSAGE,
  validateAuthenticatedSession,
} from '@Common/utils/auth-session.util';
import { AuthTokensService } from './auth-tokens.service';
import { runDbOperation } from '@Common/utils/database-error.util';
import { buildMailConfig } from '@Config/mail.config';

const EMAIL_NOT_VERIFIED_MESSAGE =
  'Please verify your email before signing in. Check your inbox for the verification code.';

@Injectable()
export class AuthService {
  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly jwtService: JwtService,
    private readonly rolesLookup: RolesLookupService,
    private readonly authTokensService: AuthTokensService,
    private readonly configService: ConfigService,
  ) {}

  async register(dto: RegisterDto, tenantId: number) {
    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(dto.password, saltRounds);

    const user = await runDbOperation(
      () =>
        this.db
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
          .executeTakeFirstOrThrow(),
      { entity: 'user' },
    );

    try {
      await this.authTokensService.issueEmailVerificationOtp(
        tenantId,
        user.id,
        user.email,
        user.first_name,
        true,
      );
    } catch {
      // Registration must succeed even if verification email dispatch fails.
    }

    return {
      message: 'Account created. Please verify your email to continue.',
      requiresEmailVerification: true,
      email: user.email,
      user: {
        id: user.id,
        email: user.email,
        firstName: user.first_name,
        lastName: user.last_name,
        createdAt: user.created_at,
      },
    };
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

  async getProfile(userId: number): Promise<AuthUserDto> {
    const user = await validateAuthenticatedSession(this.db, userId);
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
        throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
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
        'email_verified_at',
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
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    if (!user.is_active) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const passwordMatches = await bcrypt.compare(dto.password, user.password_hash);
    if (!passwordMatches) {
      throw new UnauthorizedException(INVALID_CREDENTIALS_MESSAGE);
    }

    const mailEnabled = buildMailConfig(this.configService).enabled;
    if (
      mailEnabled &&
      !user.is_platform_admin &&
      user.tenant_id != null &&
      !user.email_verified_at
    ) {
      throw new UnauthorizedException(EMAIL_NOT_VERIFIED_MESSAGE);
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