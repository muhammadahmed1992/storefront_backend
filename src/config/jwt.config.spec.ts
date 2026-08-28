import { ConfigService } from '@nestjs/config';
import {
  parseJwtExpiresInToMs,
  resolveJwtCookieMaxAgeMs,
  resolveJwtExpiresIn,
} from './jwt.config';

describe('jwt.config', () => {
  it('parses day-based expiry strings', () => {
    expect(parseJwtExpiresInToMs('7d')).toBe(7 * 24 * 60 * 60 * 1000);
  });

  it('parses hour-based expiry strings', () => {
    expect(parseJwtExpiresInToMs('24h')).toBe(24 * 60 * 60 * 1000);
  });

  it('parses plain second values', () => {
    expect(parseJwtExpiresInToMs('3600')).toBe(3_600_000);
  });

  it('rejects unsupported formats', () => {
    expect(() => parseJwtExpiresInToMs('not-a-duration')).toThrow(
      /Invalid JWT expiry format/,
    );
  });

  it('reads JWT_EXPIRES_IN from config for signing and cookies', () => {
    const config = {
      get: jest.fn((key: string, defaultValue?: string) =>
        key === 'JWT_EXPIRES_IN' ? '2d' : defaultValue,
      ),
    } as unknown as ConfigService;

    expect(resolveJwtExpiresIn(config)).toBe('2d');
    expect(resolveJwtCookieMaxAgeMs(config)).toBe(2 * 24 * 60 * 60 * 1000);
  });
});
