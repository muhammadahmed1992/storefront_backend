import { Injectable, Logger } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { ConfigService } from '@nestjs/config';
import { buildMailConfig } from '@Config/mail.config';
import {
  MAIL_JOB_DEFAULTS,
  MAIL_QUEUE,
} from '../constants/mail.constants';
import { MailJobPayload } from '../dto/mail-job-payload.dto';

/** BullMQ custom job ids must not contain `:`. */
export function buildMailJobId(
  tenantId: number,
  emailType: string,
  dedupeKey: string,
): string {
  return `${tenantId}-${emailType}-${dedupeKey}`.replace(/:/g, '-');
}

@Injectable()
export class MailQueueService {
  private readonly logger = new Logger(MailQueueService.name);

  constructor(
    @InjectQueue(MAIL_QUEUE) private readonly mailQueue: Queue<MailJobPayload>,
    private readonly configService: ConfigService,
  ) {}

  async enqueue(payload: MailJobPayload): Promise<string | undefined> {
    const mailConfig = buildMailConfig(this.configService);

    if (!mailConfig.enabled) {
      this.logger.debug(
        `Mail disabled — skipped queue for ${payload.emailType} to=${payload.to}`,
      );
      return undefined;
    }

    const jobId = payload.dedupeKey
      ? buildMailJobId(payload.tenantId, payload.emailType, payload.dedupeKey)
      : undefined;

    const job = await this.mailQueue.add('send-mail', payload, {
      jobId,
      attempts: MAIL_JOB_DEFAULTS.attempts,
      backoff: {
        type: MAIL_JOB_DEFAULTS.backoffType,
        delay: MAIL_JOB_DEFAULTS.backoffDelayMs,
      },
      removeOnComplete: MAIL_JOB_DEFAULTS.removeOnComplete,
      removeOnFail: MAIL_JOB_DEFAULTS.removeOnFail,
    });

    this.logger.log(
      `Mail queued jobId=${job.id ?? 'n/a'} type=${payload.emailType} tenant=${payload.tenantId} to=${payload.to}`,
    );

    return job.id;
  }
}
