import { Test, TestingModule } from '@nestjs/testing';
import { TemplateRendererService } from './template-renderer.service';
import { MAIL_EMAIL_TYPES } from './constants/mail.constants';

describe('TemplateRendererService', () => {
  let service: TemplateRendererService;

  const branding = {
    storeName: 'Pharmaceris',
    logoUrl: 'https://example.com/logo.png',
    primaryColor: '#2563eb',
    footerText: 'Your trusted pharmacy',
    copyright: '© 2026 Pharmaceris',
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [TemplateRendererService],
    }).compile();

    service = module.get(TemplateRendererService);
  });

  it('renders OTP verification email with escaped content', () => {
    const rendered = service.render(
      MAIL_EMAIL_TYPES.OTP_VERIFICATION,
      {
        customerName: 'Jane<script>',
        otp: '123456',
        expiryMinutes: 10,
      },
      branding,
    );

    expect(rendered.subject).toContain('123456');
    expect(rendered.html).toContain('Jane&lt;script&gt;');
    expect(rendered.html).toContain('123456');
    expect(rendered.text).toContain('123456');
  });

  it('renders order confirmation with CTA', () => {
    const rendered = service.render(
      MAIL_EMAIL_TYPES.ORDER_CONFIRMATION,
      {
        customerName: 'Jane',
        orderNumber: 'ORD-1001',
        orderTotal: 'PKR 2500.00',
        orderSummary: '2x Vitamin C',
        orderUrl: 'https://shop.test/orders/1',
      },
      branding,
    );

    expect(rendered.subject).toContain('ORD-1001');
    expect(rendered.html).toContain('https://shop.test/orders/1');
  });
});
