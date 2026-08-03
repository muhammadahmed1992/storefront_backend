import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildMailConfig } from '@Config/mail.config';
import { Inject, Optional } from '@nestjs/common';
import { MAIL_PROVIDER, MailProvider } from './providers/mail-provider.interface';
import { TemplateRendererService } from './template-renderer.service';
import { MailJobPayload } from './dto/mail-job-payload.dto';
import { TenantMailContextService } from './services/tenant-mail-context.service';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);

  constructor(
    private readonly templateRenderer: TemplateRendererService,
    private readonly tenantMailContext: TenantMailContextService,
    private readonly configService: ConfigService,
    @Optional() @Inject(MAIL_PROVIDER) private readonly provider?: MailProvider,
  ) {}

  async sendFromJob(payload: MailJobPayload): Promise<void> {
    const mailConfig = buildMailConfig(this.configService);

    if (!mailConfig.enabled) {
      this.logger.debug(
        `Mail disabled — skipped send for ${payload.emailType} to=${payload.to}`,
      );
      return;
    }

    if (!this.provider) {
      this.logger.warn(
        `No mail provider configured — skipped send for ${payload.emailType}`,
      );
      return;
    }

    const branding = await this.tenantMailContext.resolve(payload.tenantId);
    const rendered = this.templateRenderer.render(
      payload.emailType,
      payload.variables,
      branding,
    );

    const from = branding.fromAddress || mailConfig.from;
    const replyTo = payload.replyTo || branding.replyTo || mailConfig.replyTo || from;

    this.logger.log(
      `Mail processing type=${payload.emailType} tenant=${payload.tenantId} to=${payload.to}`,
    );

    try {
      const result = await this.provider.send({
        to: payload.to,
        subject: rendered.subject,
        html: rendered.html,
        text: rendered.text,
        from,
        replyTo: replyTo || undefined,
      });

      this.logger.log(
        `Mail sent type=${payload.emailType} tenant=${payload.tenantId} to=${payload.to} messageId=${result.messageId ?? 'n/a'}`,
      );
    } catch (error) {
      this.logger.error(
        `Mail failed type=${payload.emailType} tenant=${payload.tenantId} to=${payload.to}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw error;
    }
  }
}
