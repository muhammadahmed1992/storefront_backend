import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import { buildMailConfig } from '@Config/mail.config';
import {
  MailProvider,
  SendMailRequest,
  SendMailResult,
} from './mail-provider.interface';

@Injectable()
export class SmtpMailProvider implements MailProvider {
  private readonly logger = new Logger(SmtpMailProvider.name);
  private transporter: Transporter | null = null;

  constructor(private readonly configService: ConfigService) {}

  async send(request: SendMailRequest): Promise<SendMailResult> {
    const transporter = this.getTransporter();
    const info = await transporter.sendMail({
      from: request.from,
      to: request.to,
      replyTo: request.replyTo,
      subject: request.subject,
      html: request.html,
      text: request.text,
    });

    this.logger.debug(
      `SMTP response messageId=${info.messageId ?? 'n/a'} accepted=${(info.accepted ?? []).length}`,
    );

    return {
      messageId: info.messageId,
      accepted: info.accepted as string[] | undefined,
      rejected: info.rejected as string[] | undefined,
      response: info.response,
    };
  }

  private getTransporter(): Transporter {
    if (this.transporter) {
      return this.transporter;
    }

    const mailConfig = buildMailConfig(this.configService);
    this.transporter = nodemailer.createTransport({
      host: mailConfig.host,
      port: mailConfig.port,
      secure: mailConfig.secure,
      auth: mailConfig.username
        ? {
            user: mailConfig.username,
            pass: mailConfig.password,
          }
        : undefined,
    });

    return this.transporter;
  }
}
