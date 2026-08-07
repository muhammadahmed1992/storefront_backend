import { Test, TestingModule } from '@nestjs/testing';
import { MailQueueProcessor } from '../queue/mail-queue.processor';
import { MailService } from '../mail.service';
import { MAIL_EMAIL_TYPES } from '../constants/mail.constants';

describe('MailQueueProcessor', () => {
  let processor: MailQueueProcessor;
  const mailService = { sendFromJob: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MailQueueProcessor,
        { provide: MailService, useValue: mailService },
      ],
    }).compile();

    processor = module.get(MailQueueProcessor);
  });

  afterEach(() => jest.clearAllMocks());

  it('delegates queue jobs to MailService', async () => {
    const payload = {
      tenantId: 1,
      to: 'a@test.com',
      emailType: MAIL_EMAIL_TYPES.ORDER_CONFIRMATION,
      variables: { orderNumber: 'ORD-1' },
    };

    await processor.process({ id: 'job-1', data: payload, attemptsMade: 0 } as any);

    expect(mailService.sendFromJob).toHaveBeenCalledWith(payload);
  });
});
