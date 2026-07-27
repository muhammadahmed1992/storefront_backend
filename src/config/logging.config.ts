import { existsSync, mkdirSync } from 'fs';
import { join } from 'path';
import pino, { Level } from 'pino';
import pretty from 'pino-pretty';
import { Params } from 'nestjs-pino';
import { IncomingMessage, ServerResponse } from 'http';

/** Supported LOG_LEVEL values (least to most verbose). */
export const APP_LOG_LEVELS = ['error', 'warn', 'info', 'debug'] as const;
export type AppLogLevel = (typeof APP_LOG_LEVELS)[number];

export function resolveLogLevel(nodeEnv?: string): AppLogLevel {
  const envLevel = process.env.LOG_LEVEL?.toLowerCase();
  if (envLevel && APP_LOG_LEVELS.includes(envLevel as AppLogLevel)) {
    return envLevel as AppLogLevel;
  }
  return nodeEnv === 'production' ? 'info' : 'debug';
}

export function resolveLogDirectory(): string {
  return process.env.LOG_DIR?.trim() || join(process.cwd(), 'logs');
}

export function ensureLogDirectory(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

type RequestWithContext = IncomingMessage & {
  tenant?: { id?: number };
  user?: { id?: number };
  originalUrl?: string;
};

export function buildLoggerParams(nodeEnv = 'development'): Params {
  if (nodeEnv === 'test') {
    return {
      pinoHttp: {
        level: 'error' satisfies AppLogLevel,
        autoLogging: false,
      },
    };
  }

  const logDir = resolveLogDirectory();
  ensureLogDirectory(logDir);
  const level = resolveLogLevel(nodeEnv) as Level;
  const logFile = join(logDir, 'app.log');

  const streams: pino.StreamEntry[] = [
    {
      stream: pino.destination({ dest: logFile, sync: false, mkdir: true }),
      level,
    },
  ];

  if (nodeEnv === 'production') {
    streams.push({ stream: process.stdout, level });
  } else {
    streams.push({
      stream: pretty({
        colorize: true,
        singleLine: true,
        ignore: 'pid,hostname',
        translateTime: 'SYS:standard',
      }),
      level,
    });
  }

  return {
    pinoHttp: {
      level,
      stream: pino.multistream(streams),
      customProps: (req: RequestWithContext) => ({
        tenantId: req.tenant?.id ?? null,
        userId: req.user?.id ?? null,
      }),
      autoLogging: {
        ignore: (req: RequestWithContext) => {
          const url = req.url || req.originalUrl || '';
          return url === '/health' || url.startsWith('/docs');
        },
      },
      customLogLevel: (
        _req: IncomingMessage,
        res: ServerResponse,
        err?: Error,
      ): AppLogLevel => {
        if (err || res.statusCode >= 500) return 'error';
        if (res.statusCode >= 400) return 'warn';
        return 'info';
      },
    },
  };
}
