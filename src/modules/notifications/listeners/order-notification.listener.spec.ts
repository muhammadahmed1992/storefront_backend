import { Test, TestingModule } from '@nestjs/testing';
import { OrderNotificationListener } from '../listeners/order-notification.listener';
import { MailQueueService } from '@Modules/mail/queue/mail-queue.service';
import { TenantMailContextService } from '@Modules/mail/services/tenant-mail-context.service';
import { AdminRecipientsService } from '../services/admin-recipients.service';
import { OrderCreatedEvent } from '../events/order.events';
import { MAIL_EMAIL_TYPES } from '@Modules/mail/constants/mail.constants';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';

describe('OrderNotificationListener', () => {
  let listener: OrderNotificationListener;
  const mailQueue = { enqueue: jest.fn() };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        OrderNotificationListener,
        { provide: MailQueueService, useValue: mailQueue },
        {
          provide: TenantMailContextService,
          useValue: {
            resolve: jest.fn().mockResolvedValue({ storeUrl: 'https://shop.test' }),
            buildOrderUrl: jest.fn().mockReturnValue('https://shop.test/orders/1'),
            buildAdminOrderUrl: jest.fn().mockReturnValue('https://shop.test/admin/orders?orderId=1'),
          },
        },
        {
          provide: AdminRecipientsService,
          useValue: {
            resolveAdminEmails: jest.fn().mockResolvedValue(['admin@test.com']),
            isHighValueOrder: jest.fn().mockReturnValue(true),
          },
        },
        {
          provide: DATABASE_CONNECTION,
          useValue: {
            insertInto: jest.fn().mockReturnValue({
              values: jest.fn().mockReturnValue({ execute: jest.fn() }),
            }),
          },
        },
      ],
    }).compile();

    listener = module.get(OrderNotificationListener);
  });

  afterEach(() => jest.clearAllMocks());

  it('queues customer confirmation and admin alerts for new orders', async () => {
    await listener.onOrderCreated(
      new OrderCreatedEvent(
        1,
        99,
        'ORD-99',
        'customer@test.com',
        'Jane',
        15000,
        'PKR',
        '1x Product',
      ),
    );

    const emailTypes = mailQueue.enqueue.mock.calls.map((call) => call[0].emailType);
    expect(emailTypes).toContain(MAIL_EMAIL_TYPES.ORDER_CONFIRMATION);
    expect(emailTypes).toContain(MAIL_EMAIL_TYPES.ADMIN_NEW_ORDER);
    expect(emailTypes).toContain(MAIL_EMAIL_TYPES.ADMIN_HIGH_VALUE_ORDER);
  });
});
