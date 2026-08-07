import { Module } from '@nestjs/common';
import { MailModule } from '@Modules/mail/mail.module';
import { AdminRecipientsService } from './services/admin-recipients.service';
import { AuthNotificationListener } from './listeners/auth-notification.listener';
import { OrderNotificationListener } from './listeners/order-notification.listener';
import { CustomerNotificationListener } from './listeners/customer-notification.listener';
import { CampaignNotificationListener } from './listeners/campaign-notification.listener';

@Module({
  imports: [MailModule],
  providers: [
    AdminRecipientsService,
    AuthNotificationListener,
    OrderNotificationListener,
    CustomerNotificationListener,
    CampaignNotificationListener,
  ],
  exports: [AdminRecipientsService],
})
export class NotificationsModule {}
