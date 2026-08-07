import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { buildMailConfig } from '@Config/mail.config';
import { MAIL_QUEUE } from './constants/mail.constants';
import { MAIL_PROVIDER } from './providers/mail-provider.interface';
import { SmtpMailProvider } from './providers/smtp-mail.provider';
import { TemplateRendererService } from './template-renderer.service';
import { MailService } from './mail.service';
import { MailQueueService } from './queue/mail-queue.service';
import { MailQueueProcessor } from './queue/mail-queue.processor';
import { TenantMailContextService } from './services/tenant-mail-context.service';

@Module({
  imports: [
    BullModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const mailConfig = buildMailConfig(config);
        return {
          connection: { url: mailConfig.redisUrl, lazyConnect: true },
        };
      },
    }),
    BullModule.registerQueue({ name: MAIL_QUEUE }),
  ],
  providers: [
    TemplateRendererService,
    TenantMailContextService,
    MailService,
    MailQueueService,
    MailQueueProcessor,
    {
      provide: MAIL_PROVIDER,
      useClass: SmtpMailProvider,
    },
  ],
  exports: [MailQueueService, MailService, TenantMailContextService, TemplateRendererService],
})
export class MailModule {}
