import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import { Inject } from '@nestjs/common';
import { Kysely } from 'kysely';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';
import { DB } from '@DataAccess/database.types';
import { MAIL_EMAIL_TYPES } from '@Modules/mail/constants/mail.constants';
import { MailQueueService } from '@Modules/mail/queue/mail-queue.service';
import { TenantMailContextService } from '@Modules/mail/services/tenant-mail-context.service';
import { ORDER_STATUS_LABELS } from '@Common/utils/order-lifecycle';
import { NOTIFICATION_EVENTS } from '../events/event-names';
import {
  OrderCreatedEvent,
  OrderStatusChangedEvent,
  OrderPaymentFailedEvent,
  OrderPaymentSuccessEvent,
  OrderRefundedEvent,
} from '../events/order.events';
import { AdminRecipientsService } from '../services/admin-recipients.service';

@Injectable()
export class OrderNotificationListener {
  private readonly logger = new Logger(OrderNotificationListener.name);

  constructor(
    private readonly mailQueue: MailQueueService,
    private readonly tenantMailContext: TenantMailContextService,
    private readonly adminRecipients: AdminRecipientsService,
    @Inject(DATABASE_CONNECTION) private readonly db: Kysely<DB>,
  ) {}

  @OnEvent(NOTIFICATION_EVENTS.ORDER_CREATED, { async: true })
  async onOrderCreated(event: OrderCreatedEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      const branding = await this.tenantMailContext.resolve(event.tenantId);
      const orderUrl = this.tenantMailContext.buildOrderUrl(
        branding.storeUrl,
        event.orderId,
      );
      const adminOrderUrl = this.tenantMailContext.buildAdminOrderUrl(
        branding.storeUrl,
        event.orderId,
      );
      const formattedTotal = this.formatMoney(event.orderTotal, event.currencyCode);

      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.customerEmail,
        emailType: MAIL_EMAIL_TYPES.ORDER_CONFIRMATION,
        dedupeKey: `order-confirmation:${event.orderId}`,
        variables: {
          customerName: event.customerName,
          orderNumber: event.orderNumber,
          orderTotal: formattedTotal,
          orderSummary: event.orderSummary,
          orderUrl,
        },
      });

      const adminEmails = await this.adminRecipients.resolveAdminEmails(
        event.tenantId,
      );
      for (const adminEmail of adminEmails) {
        await this.mailQueue.enqueue({
          tenantId: event.tenantId,
          to: adminEmail,
          emailType: MAIL_EMAIL_TYPES.ADMIN_NEW_ORDER,
          dedupeKey: `admin-new-order:${event.orderId}:${adminEmail}`,
          variables: {
            orderNumber: event.orderNumber,
            customerName: event.customerName,
            customerEmail: event.customerEmail,
            orderTotal: formattedTotal,
            adminOrderUrl,
          },
        });
      }

      if (this.adminRecipients.isHighValueOrder(event.orderTotal)) {
        for (const adminEmail of adminEmails) {
          await this.mailQueue.enqueue({
            tenantId: event.tenantId,
            to: adminEmail,
            emailType: MAIL_EMAIL_TYPES.ADMIN_HIGH_VALUE_ORDER,
            dedupeKey: `admin-high-value:${event.orderId}:${adminEmail}`,
            variables: {
              orderNumber: event.orderNumber,
              customerName: event.customerName,
              customerEmail: event.customerEmail,
              orderTotal: formattedTotal,
              adminOrderUrl,
            },
          });
        }
      }

      await this.recordAdminNotification(event.tenantId, event.orderId, event.orderNumber);
    }, NOTIFICATION_EVENTS.ORDER_CREATED);
  }

  @OnEvent(NOTIFICATION_EVENTS.ORDER_STATUS_CHANGED, { async: true })
  async onOrderStatusChanged(event: OrderStatusChangedEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      const branding = await this.tenantMailContext.resolve(event.tenantId);
      const orderUrl = this.tenantMailContext.buildOrderUrl(
        branding.storeUrl,
        event.orderId,
      );
      const status = event.nextStatus.toLowerCase();
      const emailType = this.resolveStatusEmailType(status);
      if (!emailType) return;

      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.customerEmail,
        emailType,
        dedupeKey: `${status}:${event.orderId}`,
        variables: {
          customerName: event.customerName,
          orderNumber: event.orderNumber,
          trackingNumber: event.trackingNumber ?? '',
          orderUrl,
        },
      });
    }, NOTIFICATION_EVENTS.ORDER_STATUS_CHANGED);
  }

  @OnEvent(NOTIFICATION_EVENTS.ORDER_PAYMENT_FAILED, { async: true })
  async onPaymentFailed(event: OrderPaymentFailedEvent): Promise<void> {
    await this.enqueuePaymentEmail(event, MAIL_EMAIL_TYPES.PAYMENT_FAILED, true);
  }

  @OnEvent(NOTIFICATION_EVENTS.ORDER_PAYMENT_SUCCESS, { async: true })
  async onPaymentSuccess(event: OrderPaymentSuccessEvent): Promise<void> {
    await this.enqueuePaymentEmail(event, MAIL_EMAIL_TYPES.PAYMENT_SUCCESS, false);
  }

  @OnEvent(NOTIFICATION_EVENTS.ORDER_REFUNDED, { async: true })
  async onOrderRefunded(event: OrderRefundedEvent): Promise<void> {
    await this.safeEnqueue(async () => {
      const branding = await this.tenantMailContext.resolve(event.tenantId);
      const orderUrl = this.tenantMailContext.buildOrderUrl(
        branding.storeUrl,
        event.orderId,
      );

      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.customerEmail,
        emailType: MAIL_EMAIL_TYPES.ORDER_REFUNDED,
        dedupeKey: `refunded:${event.orderId}`,
        variables: {
          customerName: event.customerName,
          orderNumber: event.orderNumber,
          orderUrl,
        },
      });
    }, NOTIFICATION_EVENTS.ORDER_REFUNDED);
  }

  private async enqueuePaymentEmail(
    event: OrderPaymentFailedEvent | OrderPaymentSuccessEvent,
    emailType: typeof MAIL_EMAIL_TYPES.PAYMENT_FAILED | typeof MAIL_EMAIL_TYPES.PAYMENT_SUCCESS,
    notifyAdmin: boolean,
  ): Promise<void> {
    await this.safeEnqueue(async () => {
      const branding = await this.tenantMailContext.resolve(event.tenantId);
      const orderUrl = this.tenantMailContext.buildOrderUrl(
        branding.storeUrl,
        event.orderId,
      );
      const formattedTotal = this.formatMoney(event.orderTotal, event.currencyCode);

      await this.mailQueue.enqueue({
        tenantId: event.tenantId,
        to: event.customerEmail,
        emailType,
        dedupeKey: `${emailType}:${event.orderId}`,
        variables: {
          customerName: event.customerName,
          orderNumber: event.orderNumber,
          orderTotal: formattedTotal,
          orderUrl,
        },
      });

      if (notifyAdmin) {
        const adminEmails = await this.adminRecipients.resolveAdminEmails(
          event.tenantId,
        );
        const adminOrderUrl = this.tenantMailContext.buildAdminOrderUrl(
          branding.storeUrl,
          event.orderId,
        );
        for (const adminEmail of adminEmails) {
          await this.mailQueue.enqueue({
            tenantId: event.tenantId,
            to: adminEmail,
            emailType: MAIL_EMAIL_TYPES.ADMIN_FAILED_PAYMENT,
            dedupeKey: `admin-failed-payment:${event.orderId}:${adminEmail}`,
            variables: {
              orderNumber: event.orderNumber,
              customerName: event.customerName,
              customerEmail: event.customerEmail,
              orderTotal: formattedTotal,
              adminOrderUrl,
            },
          });
        }
      }
    }, emailType);
  }

  private resolveStatusEmailType(
    status: string,
  ): (typeof MAIL_EMAIL_TYPES)[keyof typeof MAIL_EMAIL_TYPES] | null {
    switch (status) {
      case ORDER_STATUS_LABELS.CANCELLED:
        return MAIL_EMAIL_TYPES.ORDER_CANCELLED;
      case ORDER_STATUS_LABELS.SHIPPED:
        return MAIL_EMAIL_TYPES.ORDER_SHIPPED;
      case ORDER_STATUS_LABELS.DELIVERED:
        return MAIL_EMAIL_TYPES.ORDER_DELIVERED;
      default:
        return null;
    }
  }

  private formatMoney(amount: number, currencyCode: string): string {
    return `${currencyCode} ${amount.toFixed(2)}`;
  }

  private async recordAdminNotification(
    tenantId: number,
    orderId: number,
    orderNumber: string,
  ): Promise<void> {
    try {
      await this.db
        .insertInto('admin_notifications')
        .values({
          tenant_id: tenantId,
          event_type: 'order_placed',
          reference_id: orderId,
          message: `New order #${orderNumber} received`,
          is_read: false,
        })
        .execute();
    } catch (error) {
      this.logger.warn(
        `Failed to persist admin notification for order ${orderId}`,
        error instanceof Error ? error.message : String(error),
      );
    }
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
