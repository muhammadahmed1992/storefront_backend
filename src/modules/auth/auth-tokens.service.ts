import { createHash, randomBytes, randomInt } from 'crypto';
import {
  Injectable,
  BadRequestException,
  NotFoundException,
  Inject,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { Kysely } from 'kysely';
import * as bcrypt from 'bcrypt';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { buildMailConfig } from '@Config/mail.config';
import { NOTIFICATION_EVENTS } from '@Modules/notifications/events/event-names';
import {
  CustomerRegisteredEvent,
  EmailVerificationRequestedEvent,
  PasswordResetRequestedEvent,
  PasswordChangedEvent,
} from '@Modules/notifications/events/auth.events';

@Injectable()
export class AuthTokensService {
  private readonly logger = new Logger(AuthTokensService.name);

  constructor(
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
    private readonly configService: ConfigService,
    private readonly eventEmitter: EventEmitter2,
  ) {}

  async issueEmailVerificationOtp(
    tenantId: number,
    userId: number,
    email: string,
    firstName: string | null,
    emitWelcome = false,
  ): Promise<void> {
    const mailConfig = buildMailConfig(this.configService);
    const otp = await this.persistEmailVerificationOtp(tenantId, userId, 0);
    this.logDevOtp(email, otp);

    const expiryMinutes = Math.ceil(mailConfig.otpExpirySeconds / 60);
    this.emitSafely(
      emitWelcome
        ? NOTIFICATION_EVENTS.CUSTOMER_REGISTERED
        : NOTIFICATION_EVENTS.EMAIL_VERIFICATION_REQUESTED,
      emitWelcome
        ? new CustomerRegisteredEvent(
            tenantId,
            userId,
            email,
            firstName,
            otp,
            expiryMinutes,
          )
        : new EmailVerificationRequestedEvent(
            tenantId,
            userId,
            email,
            firstName,
            otp,
            expiryMinutes,
          ),
    );
  }

  private async persistEmailVerificationOtp(
    tenantId: number,
    userId: number,
    resendCount: number,
  ): Promise<string> {
    const mailConfig = buildMailConfig(this.configService);
    const expiresAt = new Date(Date.now() + mailConfig.otpExpirySeconds * 1000);
    const otp = String(randomInt(100000, 999999));

    await this.db
      .deleteFrom('email_verification_tokens')
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', userId)
      .execute();

    await this.db
      .insertInto('email_verification_tokens')
      .values({
        tenant_id: tenantId,
        user_id: userId,
        code_hash: this.hashSecret(otp),
        expires_at: expiresAt,
        attempt_count: 0,
        resend_count: resendCount,
        last_sent_at: new Date(),
      })
      .execute();

    return otp;
  }

  async resendEmailVerificationOtp(
    tenantId: number,
    email: string,
  ): Promise<void> {
    const mailConfig = buildMailConfig(this.configService);
    const normalizedEmail = email.toLowerCase().trim();

    const user = await this.db
      .selectFrom('users')
      .select(['id', 'first_name', 'email_verified_at'])
      .where('tenant_id', '=', tenantId)
      .where('email', '=', normalizedEmail)
      .executeTakeFirst();

    if (!user) {
      return;
    }

    if (user.email_verified_at) {
      throw new BadRequestException('Email is already verified.');
    }

    const existing = await this.db
      .selectFrom('email_verification_tokens')
      .select(['resend_count', 'last_sent_at'])
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', user.id)
      .executeTakeFirst();

    const nextResendCount = (existing?.resend_count ?? 0) + 1;
    if (existing) {
      const windowStart = new Date(
        Date.now() - mailConfig.otpResendWindowSeconds * 1000,
      );
      const withinWindow =
        existing.last_sent_at != null &&
        new Date(existing.last_sent_at) >= windowStart;

      if (withinWindow && nextResendCount > mailConfig.otpResendLimit) {
        throw new BadRequestException(
          'Too many verification emails sent. Please try again later.',
        );
      }
    }

    const otp = await this.persistEmailVerificationOtp(
      tenantId,
      user.id,
      nextResendCount,
    );
    this.logDevOtp(normalizedEmail, otp);

    const expiryMinutes = Math.ceil(mailConfig.otpExpirySeconds / 60);

    this.emitSafely(
      NOTIFICATION_EVENTS.EMAIL_VERIFICATION_REQUESTED,
      new EmailVerificationRequestedEvent(
        tenantId,
        user.id,
        normalizedEmail,
        user.first_name,
        otp,
        expiryMinutes,
      ),
    );
  }

  async verifyEmailOtp(
    tenantId: number,
    email: string,
    otp: string,
  ): Promise<void> {
    const mailConfig = buildMailConfig(this.configService);
    const normalizedEmail = email.toLowerCase().trim();

    const user = await this.db
      .selectFrom('users')
      .select(['id', 'email_verified_at'])
      .where('tenant_id', '=', tenantId)
      .where('email', '=', normalizedEmail)
      .executeTakeFirst();

    if (!user) {
      throw new BadRequestException('Invalid verification code.');
    }

    if (user.email_verified_at) {
      return;
    }

    const tokenRow = await this.db
      .selectFrom('email_verification_tokens')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', user.id)
      .executeTakeFirst();

    if (!tokenRow) {
      throw new BadRequestException('Invalid verification code.');
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      throw new BadRequestException('Verification code has expired.');
    }

    if ((tokenRow.attempt_count ?? 0) >= mailConfig.otpMaxAttempts) {
      throw new BadRequestException(
        'Too many failed attempts. Request a new verification code.',
      );
    }

    const matches = this.hashSecret(otp) === tokenRow.code_hash;
    if (!matches) {
      await this.db
        .updateTable('email_verification_tokens')
        .set({ attempt_count: (tokenRow.attempt_count ?? 0) + 1 })
        .where('id', '=', tokenRow.id)
        .execute();
      throw new BadRequestException('Invalid verification code.');
    }

    await this.db.transaction().execute(async (trx) => {
      await trx
        .updateTable('users')
        .set({ email_verified_at: new Date(), updated_at: new Date() })
        .where('id', '=', user.id)
        .where('tenant_id', '=', tenantId)
        .execute();

      await trx
        .deleteFrom('email_verification_tokens')
        .where('tenant_id', '=', tenantId)
        .where('user_id', '=', user.id)
        .execute();
    });
  }

  async requestPasswordReset(tenantId: number, email: string): Promise<void> {
    const mailConfig = buildMailConfig(this.configService);
    const normalizedEmail = email.toLowerCase().trim();

    const user = await this.db
      .selectFrom('users')
      .select(['id', 'first_name', 'email'])
      .where('tenant_id', '=', tenantId)
      .where('email', '=', normalizedEmail)
      .where('is_active', '=', true)
      .executeTakeFirst();

    if (!user) {
      return;
    }

    const resetToken = randomBytes(32).toString('hex');
    const expiresAt = new Date(
      Date.now() + mailConfig.passwordResetExpirySeconds * 1000,
    );

    await this.db
      .deleteFrom('password_reset_tokens')
      .where('tenant_id', '=', tenantId)
      .where('user_id', '=', user.id)
      .execute();

    await this.db
      .insertInto('password_reset_tokens')
      .values({
        tenant_id: tenantId,
        user_id: user.id,
        token_hash: this.hashSecret(resetToken),
        expires_at: expiresAt,
      })
      .execute();

    const expiryMinutes = Math.ceil(mailConfig.passwordResetExpirySeconds / 60);
    this.emitSafely(
      NOTIFICATION_EVENTS.PASSWORD_RESET_REQUESTED,
      new PasswordResetRequestedEvent(
        tenantId,
        user.id,
        user.email,
        user.first_name,
        resetToken,
        expiryMinutes,
      ),
    );
  }

  async resetPassword(
    tenantId: number,
    token: string,
    newPassword: string,
  ): Promise<void> {
    const tokenHash = this.hashSecret(token);

    const tokenRow = await this.db
      .selectFrom('password_reset_tokens')
      .selectAll()
      .where('tenant_id', '=', tenantId)
      .where('token_hash', '=', tokenHash)
      .executeTakeFirst();

    if (!tokenRow || tokenRow.used_at) {
      throw new BadRequestException('Invalid or expired reset link.');
    }

    if (new Date(tokenRow.expires_at) < new Date()) {
      throw new BadRequestException('Invalid or expired reset link.');
    }

    const user = await this.db
      .selectFrom('users')
      .select(['id', 'email', 'first_name'])
      .where('id', '=', tokenRow.user_id)
      .where('tenant_id', '=', tenantId)
      .executeTakeFirst();

    if (!user) {
      throw new NotFoundException('User not found.');
    }

    const passwordHash = await bcrypt.hash(newPassword, 10);

    await this.db.transaction().execute(async (trx) => {
      await trx
        .updateTable('users')
        .set({ password_hash: passwordHash, updated_at: new Date() })
        .where('id', '=', user.id)
        .where('tenant_id', '=', tenantId)
        .execute();

      await trx
        .updateTable('password_reset_tokens')
        .set({ used_at: new Date() })
        .where('id', '=', tokenRow.id)
        .execute();
    });

    this.emitSafely(
      NOTIFICATION_EVENTS.PASSWORD_CHANGED,
      new PasswordChangedEvent(
        tenantId,
        user.id,
        user.email,
        user.first_name,
      ),
    );
  }

  private hashSecret(value: string): string {
    const pepper = this.configService.get<string>('JWT_SECRET', '');
    return createHash('sha256').update(`${pepper}:${value}`).digest('hex');
  }

  private emitSafely(eventName: string, payload: unknown): void {
    try {
      this.eventEmitter.emit(eventName, payload);
    } catch {
      // Business flow must never fail because notification dispatch failed.
    }
  }

  /** Local dev fallback when SMTP/Redis hiccups — never log OTP in production. */
  private logDevOtp(email: string, otp: string): void {
    if (this.configService.get<string>('NODE_ENV') !== 'development') {
      return;
    }

    this.logger.warn(
      `[DEV] Email verification OTP for ${email}: ${otp} (also queued via mail if Redis is up)`,
    );
  }
}
