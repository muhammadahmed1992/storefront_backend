import { ConfigService } from '@nestjs/config';

const DEFAULT_JWT_EXPIRES_IN = '7d';

const UNIT_TO_MS: Record<string, number> = {
  ms: 1,
  s: 1000,
  m: 60 * 1000,
  h: 60 * 60 * 1000,
  d: 24 * 60 * 60 * 1000,
  w: 7 * 24 * 60 * 60 * 1000,
  y: 365 * 24 * 60 * 60 * 1000,
};

/** JWT signOptions.expiresIn — passed through to @nestjs/jwt (e.g. "7d", "24h"). */
export function resolveJwtExpiresIn(configService: ConfigService): string {
  return configService.get<string>('JWT_EXPIRES_IN', DEFAULT_JWT_EXPIRES_IN);
}

/**
 * Parse JWT expiry strings for cookie maxAge (milliseconds).
 * Supports plain seconds ("3600") or suffixed durations ("7d", "24h", "15m").
 */
export function parseJwtExpiresInToMs(value: string): number {
  const trimmed = value.trim();
  if (!trimmed) {
    throw new Error('JWT expiry value cannot be empty.');
  }

  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed) * 1000;
  }

  const match = trimmed.match(/^(\d+(?:\.\d+)?)(ms|s|m|h|d|w|y)$/i);
  if (!match) {
    throw new Error(`Invalid JWT expiry format: "${value}"`);
  }

  const amount = Number(match[1]);
  const unit = match[2].toLowerCase();
  const multiplier = UNIT_TO_MS[unit];

  if (!multiplier) {
    throw new Error(`Unsupported JWT expiry unit in "${value}"`);
  }

  return Math.round(amount * multiplier);
}

export function resolveJwtCookieMaxAgeMs(configService: ConfigService): number {
  return parseJwtExpiresInToMs(resolveJwtExpiresIn(configService));
}
