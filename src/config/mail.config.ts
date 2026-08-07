import { ConfigService } from '@nestjs/config';

export const MAIL_PROVIDER_SMTP = 'smtp';

export interface MailConfig {
  enabled: boolean;
  provider: string;
  host: string;
  port: number;
  username: string;
  password: string;
  from: string;
  replyTo: string;
  queueName: string;
  otpExpirySeconds: number;
  otpMaxAttempts: number;
  otpResendLimit: number;
  otpResendWindowSeconds: number;
  passwordResetExpirySeconds: number;
  highValueOrderThreshold: number;
  redisUrl: string;
  secure: boolean;
}

export function buildMailConfig(config: ConfigService): MailConfig {
  const nodeEnv = config.get<string>('NODE_ENV', 'development');
  const enabledRaw = config.get<string>('MAIL_ENABLED');
  const enabled =
    enabledRaw != null
      ? enabledRaw === 'true' || enabledRaw === '1'
      : nodeEnv === 'production';

  const port = Number(config.get<number>('MAIL_PORT', 587));
  const secureRaw = config.get<string>('MAIL_SECURE');
  const secure =
    secureRaw != null
      ? secureRaw === 'true' || secureRaw === '1'
      : port === 465;

  const redisHost = config.get<string>('REDIS_HOST', '127.0.0.1');
  const redisPort = config.get<number>('REDIS_PORT', 6379);
  const redisUrl =
    config.get<string>('REDIS_URL') ?? `redis://${redisHost}:${redisPort}`;

  return {
    enabled,
    provider: config.get<string>('MAIL_PROVIDER', MAIL_PROVIDER_SMTP),
    host: config.get<string>('MAIL_HOST', 'localhost'),
    port,
    username: config.get<string>('MAIL_USERNAME', ''),
    password: config.get<string>('MAIL_PASSWORD', ''),
    from: config.get<string>('MAIL_FROM', 'noreply@localhost'),
    replyTo: config.get<string>('MAIL_REPLY_TO', ''),
    queueName: config.get<string>('MAIL_QUEUE_NAME', 'mail'),
    otpExpirySeconds: Number(config.get<number>('OTP_EXPIRY', 600)),
    otpMaxAttempts: Number(config.get<number>('OTP_MAX_ATTEMPTS', 5)),
    otpResendLimit: Number(config.get<number>('OTP_RESEND_LIMIT', 3)),
    otpResendWindowSeconds: Number(
      config.get<number>('OTP_RESEND_WINDOW', 3600),
    ),
    passwordResetExpirySeconds: Number(
      config.get<number>('PASSWORD_RESET_EXPIRY', 3600),
    ),
    highValueOrderThreshold: Number(
      config.get<number>('MAIL_HIGH_VALUE_ORDER_THRESHOLD', 10000),
    ),
    redisUrl,
    secure,
  };
}
