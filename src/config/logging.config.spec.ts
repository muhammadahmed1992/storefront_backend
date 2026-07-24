import {
  resolveLogDirectory,
  resolveLogLevel,
} from './logging.config';

describe('logging.config', () => {
  it('defaults to debug in development', () => {
    expect(resolveLogLevel('development')).toBe('debug');
  });

  it('defaults to info in production', () => {
    expect(resolveLogLevel('production')).toBe('info');
  });

  it('ignores invalid LOG_LEVEL values', () => {
    const previous = process.env.LOG_LEVEL;
    process.env.LOG_LEVEL = 'trace';
    expect(resolveLogLevel('development')).toBe('debug');
    if (previous === undefined) {
      delete process.env.LOG_LEVEL;
    } else {
      process.env.LOG_LEVEL = previous;
    }
  });

  it('uses LOG_DIR when set', () => {
    const previous = process.env.LOG_DIR;
    process.env.LOG_DIR = './custom-logs';
    expect(resolveLogDirectory()).toBe('./custom-logs');
    if (previous === undefined) {
      delete process.env.LOG_DIR;
    } else {
      process.env.LOG_DIR = previous;
    }
  });
});
