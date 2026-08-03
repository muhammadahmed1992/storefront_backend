import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';
import { TemplateRendererService } from './template-renderer.service';
import { TenantMailContextService } from './services/tenant-mail-context.service';
import { MAIL_PROVIDER, MailProvider } from './providers/mail-provider.interface';
import { MAIL_EMAIL_TYPES } from './constants/mail.constants';

describe('MailService', () => {
  let service: MailService;
  const provider: jest.Mocked<MailProvider> = {
    send: jest.fn().mockResolvedValue({ messageId: 'mock-id' }),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MailService,
        TemplateRendererService,
        {
          provide: TenantMailContextService,
          useValue: {
            resolve: jest.fn().mockResolvedValue({
              storeName: 'Pharmaceris',
              fromAddress: 'noreply@test.com',
              replyTo: 'support@test.com',
            }),
          },
        },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, fallback?: unknown) => {
              if (key === 'NODE_ENV') return 'test';
              if (key === 'MAIL_ENABLED') return 'true';
              return fallback;
            }),
          },
        },
        { provide: MAIL_PROVIDER, useValue: provider },
      ],
    }).compile();

    service = module.get(MailService);
  });

  afterEach(() => jest.clearAllMocks());

  it('renders template and sends via provider', async () => {
    await service.sendFromJob({
      tenantId: 1,
      to: 'customer@test.com',
      emailType: MAIL_EMAIL_TYPES.WELCOME,
      variables: { customerName: 'Jane', storeUrl: 'https://shop.test' },
    });

    expect(provider.send).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'customer@test.com',
        from: 'noreply@test.com',
        subject: expect.stringContaining('Welcome'),
      }),
    );
  });
});
