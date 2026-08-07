import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MAIL_EMAIL_TYPES } from '@Modules/mail/constants/mail.constants';
import { MailQueueService } from '@Modules/mail/queue/mail-queue.service';
import { TenantMailContextService } from '@Modules/mail/services/tenant-mail-context.service';
import { NOTIFICATION_EVENTS } from '../events/event-names';
import {
  CustomerRegisteredEvent,
  EmailVerificationRequestedEvent,
  PasswordResetRequestedEvent,
  PasswordChangedEvent,
  EmailChangedEvent,
} from '../events/auth.events';

@Injectable()
export class AuthNotificationListener {
  private readonly logger = new Logger(AuthNotificationListener.name);

  constructor(
    private readonly mailQueue: MailQueueService,
    private readonly tenantMailContext: TenantMailContextService,
  ) {}

  @OnEvent(NOTIFICATION_EVENTS.CUSTOMER_REGISTERED, { async: true })
  async onCustomerRegistered(event: CustomerRegisteredEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      const branding = await this.tenantMailContext.resolve(event.tenantId);
      const customerName = event.firstName || 'there';

      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.email,
        emailType: MAIL_EMAIL_TYPES.OTP_VERIFICATION,
        dedupeKey: `otp:${event.userId}`,
        variables: {
          customerName,
          otp: event.otp,
          expiryMinutes: event.expiryMinutes,
        },
      });

      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.email,
        emailType: MAIL_EMAIL_TYPES.WELCOME,
        dedupeKey: `welcome:${event.userId}`,
        variables: {
          customerName,
          storeUrl: branding.storeUrl,
        },
      });
    }, NOTIFICATION_EVENTS.CUSTOMER_REGISTERED);
  }

  @OnEvent(NOTIFICATION_EVENTS.EMAIL_VERIFICATION_REQUESTED, { async: true })
  async onEmailVerificationRequested(
    event: EmailVerificationRequestedEvent,
  ): Promise<void> {
    await this.safeEnqueue(async () => {
      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.email,
        emailType: MAIL_EMAIL_TYPES.OTP_VERIFICATION,
        dedupeKey: `otp-resend:${event.userId}:${Date.now()}`,
        variables: {
          customerName: event.firstName || 'there',
          otp: event.otp,
          expiryMinutes: event.expiryMinutes,
        },
      });
    }, NOTIFICATION_EVENTS.EMAIL_VERIFICATION_REQUESTED);
  }

  @OnEvent(NOTIFICATION_EVENTS.PASSWORD_RESET_REQUESTED, { async: true })
  async onPasswordResetRequested(event: PasswordResetRequestedEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      const branding = await this.tenantMailContext.resolve(event.tenantId);
      const resetLink = this.tenantMailContext.buildPasswordResetUrl(
        branding.storeUrl,
        event.resetToken,
      );

      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.email,
        emailType: MAIL_EMAIL_TYPES.PASSWORD_RESET,
        dedupeKey: `reset:${event.userId}:${Date.now()}`,
        variables: {
          customerName: event.firstName || 'there',
          resetLink,
          expiryMinutes: event.expiryMinutes,
        },
      });
    }, NOTIFICATION_EVENTS.PASSWORD_RESET_REQUESTED);
  }

  @OnEvent(NOTIFICATION_EVENTS.PASSWORD_CHANGED, { async: true })
  async onPasswordChanged(event: PasswordChangedEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.email,
        emailType: MAIL_EMAIL_TYPES.PASSWORD_CHANGED,
        dedupeKey: `password-changed:${event.userId}:${Date.now()}`,
        variables: {
          customerName: event.firstName || 'there',
        },
      });
    }, NOTIFICATION_EVENTS.PASSWORD_CHANGED);
  }

  @OnEvent(NOTIFICATION_EVENTS.EMAIL_CHANGED, { async: true })
  async onEmailChanged(event: EmailChangedEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.email,
        emailType: MAIL_EMAIL_TYPES.EMAIL_CHANGED,
        dedupeKey: `email-changed:${event.userId}:${Date.now()}`,
        variables: {
          customerName: event.firstName || 'there',
          newEmail: event.newEmail,
        },
      });
    }, NOTIFICATION_EVENTS.EMAIL_CHANGED);
  }

  private async safeEnqueue(
    fn: () => Promise<void>,
    eventName: string,
  ): Promise<void> {
    try {
      await fn();
    } catch (error) {
      this.logger.error(
        `Notification listener failed for ${eventName}`,
        error instanceof Error ? error.stack : String(error),
      );
    }
  }
}
