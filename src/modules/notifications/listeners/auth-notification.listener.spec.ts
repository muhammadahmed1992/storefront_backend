import { Test, TestingModule } from '@nestjs/testing';
import { AuthNotificationListener } from '../listeners/auth-notification.listener';
import { MailQueueService } from '@Modules/mail/queue/mail-queue.service';
import { TenantMailContextService } from '@Modules/mail/services/tenant-mail-context.service';
import { CustomerRegisteredEvent } from '../events/auth.events';
import { MAIL_EMAIL_TYPES } from '@Modules/mail/constants/mail.constants';

describe('AuthNotificationListener', () => {
  let listener: AuthNotificationListener;
  const mailQueue = { enqueue: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthNotificationListener,
        { provide: MailQueueService, useValue: mailQueue },
        {
          provide: TenantMailContextService,
          useValue: { resolve: jest.fn().mockResolvedValue({ storeUrl: 'https://shop.test' }) },
        },
      ],
    }).compile();

    listener = module.get(AuthNotificationListener);
  });

  afterEach(() => jest.clearAllMocks());

  it('queues OTP and welcome emails on registration', async () => {
    await listener.onCustomerRegistered(
      new CustomerRegisteredEvent(1, 10, 'jane@test.com', 'Jane', '123456', 10),
    );

    expect(mailQueue.enqueue).toHaveBeenCalledTimes(2);
    expect(mailQueue.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        emailType: MAIL_EMAIL_TYPES.OTP_VERIFICATION,
        to: 'jane@test.com',
      }),
    );
    expect(mailQueue.enqueue).toHaveBeenCalledWith(
      expect.objectContaining({
        emailType: MAIL_EMAIL_TYPES.WELCOME,
      }),
    );
  });
});
