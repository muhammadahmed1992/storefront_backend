import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { MAIL_QUEUE } from '../constants/mail.constants';
import { MailJobPayload } from '../dto/mail-job-payload.dto';
import { MailService } from '../mail.service';

@Processor(MAIL_QUEUE)
export class MailQueueProcessor extends WorkerHost {
  private readonly logger = new Logger(MailQueueProcessor.name);

  constructor(private readonly mailService: MailService) {
    super();
  }

  async process(job: Job<MailJobPayload>): Promise<void> {
    this.logger.debug(
      `Mail job started id=${job.id} attempt=${job.attemptsMade + 1} type=${job.data.emailType}`,
    );
    await this.mailService.sendFromJob(job.data);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job<MailJobPayload> | undefined, error: Error): void {
    if (!job) {
      this.logger.error(`Mail job failed without job context: ${error.message}`);
      return;
    }

    const isDeadLetter = job.attemptsMade >= (job.opts.attempts ?? 1);
    this.logger.error(
      `Mail job failed id=${job.id} type=${job.data.emailType} attempt=${job.attemptsMade} deadLetter=${isDeadLetter}: ${error.message}`,
    );
  }
}
