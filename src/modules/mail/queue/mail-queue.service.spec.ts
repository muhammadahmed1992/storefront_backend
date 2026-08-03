import { buildMailJobId } from './mail-queue.service';

describe('buildMailJobId', () => {
  it('replaces colons for BullMQ compatibility', () => {
    expect(
      buildMailJobId(18, 'auth.otp_verification', 'otp:44'),
    ).toBe('18-auth.otp_verification-otp-44');
  });
});
