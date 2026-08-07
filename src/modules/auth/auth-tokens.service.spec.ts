import { Test, TestingModule } from '@nestjs/testing';
import { BadRequestException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { createHash } from 'crypto';
import { AuthTokensService } from './auth-tokens.service';
import { DATABASE_CONNECTION } from '@DataAccess/database.constants';

function buildSelectChain(result: unknown) {
  const chain: Record<string, jest.Mock> = {};
  chain.select = jest.fn().mockReturnValue(chain);
  chain.selectAll = jest.fn().mockReturnValue(chain);
  chain.where = jest.fn().mockReturnValue(chain);
  chain.executeTakeFirst = jest.fn().mockResolvedValue(result);
  chain.execute = jest.fn().mockResolvedValue(undefined);
  return chain;
}

function buildUpdateChain() {
  const chain: Record<string, jest.Mock> = {};
  chain.set = jest.fn().mockReturnValue(chain);
  chain.where = jest.fn().mockReturnValue(chain);
  chain.execute = jest.fn().mockResolvedValue(undefined);
  return chain;
}

describe('AuthTokensService', () => {
  let service: AuthTokensService;
  const dbMock = {
    selectFrom: jest.fn(),
    updateTable: jest.fn(),
    deleteFrom: jest.fn(),
    transaction: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    dbMock.transaction.mockReturnValue({
      execute: jest.fn(async (fn: (trx: typeof dbMock) => Promise<void>) => fn(dbMock)),
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthTokensService,
        { provide: DATABASE_CONNECTION, useValue: dbMock },
        {
          provide: ConfigService,
          useValue: {
            get: jest.fn((key: string, fallback?: unknown) => {
              if (key === 'JWT_SECRET') return 'test-secret';
              return fallback;
            }),
          },
        },
        { provide: EventEmitter2, useValue: { emit: jest.fn() } },
      ],
    }).compile();

    service = module.get(AuthTokensService);
  });

  it('rejects expired OTP codes', async () => {
    dbMock.selectFrom
      .mockReturnValueOnce(
        buildSelectChain({ id: 10, email_verified_at: null }),
      )
      .mockReturnValueOnce(
        buildSelectChain({
          id: 1,
          code_hash: 'hash',
          expires_at: new Date(Date.now() - 1000),
          attempt_count: 0,
        }),
      );

    await expect(
      service.verifyEmailOtp(1, 'jane@test.com', '123456'),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it('marks email verified for valid OTP', async () => {
    const otp = '123456';
    const hash = createHash('sha256').update(`test-secret:${otp}`).digest('hex');

    dbMock.selectFrom
      .mockReturnValueOnce(
        buildSelectChain({ id: 10, email_verified_at: null }),
      )
      .mockReturnValueOnce(
        buildSelectChain({
          id: 1,
          code_hash: hash,
          expires_at: new Date(Date.now() + 60_000),
          attempt_count: 0,
        }),
      );

    dbMock.updateTable.mockReturnValue(buildUpdateChain());
    dbMock.deleteFrom.mockReturnValue(buildSelectChain(undefined));

    await expect(
      service.verifyEmailOtp(1, 'jane@test.com', otp),
    ).resolves.toBeUndefined();
  });
});
