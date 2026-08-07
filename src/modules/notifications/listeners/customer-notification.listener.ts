import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { MAIL_EMAIL_TYPES } from '@Modules/mail/constants/mail.constants';
import { MailQueueService } from '@Modules/mail/queue/mail-queue.service';
import { NOTIFICATION_EVENTS } from '../events/event-names';
import {
  ContactFormSubmittedEvent,
  ContactFormReplyEvent,
} from '../events/customer.events';

@Injectable()
export class CustomerNotificationListener {
  private readonly logger = new Logger(CustomerNotificationListener.name);

  constructor(private readonly mailQueue: MailQueueService) {}

  @OnEvent(NOTIFICATION_EVENTS.CONTACT_FORM_SUBMITTED, { async: true })
  async onContactFormSubmitted(event: ContactFormSubmittedEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.email,
        emailType: MAIL_EMAIL_TYPES.CONTACT_FORM_RECEIVED,
        dedupeKey: `contact:${event.email}:${Date.now()}`,
        variables: {
          customerName: event.name,
          subject: event.subject,
          messageBody: event.message,
        },
      });
    }, NOTIFICATION_EVENTS.CONTACT_FORM_SUBMITTED);
  }

  @OnEvent(NOTIFICATION_EVENTS.CONTACT_FORM_REPLY, { async: true })
  async onContactFormReply(event: ContactFormReplyEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.email,
        emailType: MAIL_EMAIL_TYPES.CONTACT_FORM_REPLY,
        dedupeKey: `contact-reply:${event.email}:${Date.now()}`,
        variables: {
          customerName: event.name,
          subject: event.subject,
          messageBody: event.messageBody,
        },
      });
    }, NOTIFICATION_EVENTS.CONTACT_FORM_REPLY);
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
