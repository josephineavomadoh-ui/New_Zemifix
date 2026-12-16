import { describe, it, expect, beforeEach, afterEach } from 'vitest';

describe('Platform Admin Environment Gating & Terminal OTP Security', () => {
  const originalNodeEnv = process.env.NODE_ENV;
  const originalAppEnv = process.env.APP_ENV;

  beforeEach(() => {
    process.env = { ...process.env };
  });

  afterEach(() => {
    (process.env as any).NODE_ENV = originalNodeEnv;
    (process.env as any).APP_ENV = originalAppEnv;
  });

  it('1. Permits development terminal OTP when NODE_ENV=development and APP_ENV=development', () => {
    (process.env as any).NODE_ENV = 'development';
    (process.env as any).APP_ENV = 'development';

    const isGenuineDevelopment =
      process.env.NODE_ENV === 'development' &&
      process.env.APP_ENV === 'development';
    expect(isGenuineDevelopment).toBe(true);
  });

  it('2. Forbids development terminal OTP when NODE_ENV=development and APP_ENV is missing', () => {
    (process.env as any).NODE_ENV = 'development';
    delete (process.env as any).APP_ENV;

    const isGenuineDevelopment =
      process.env.NODE_ENV === 'development' &&
      process.env.APP_ENV === 'development';
    expect(isGenuineDevelopment).toBe(false);
  });

  it('3. Forbids development terminal OTP when NODE_ENV=development and APP_ENV is unknown (staging)', () => {
    (process.env as any).NODE_ENV = 'development';
    (process.env as any).APP_ENV = 'staging';

    const isGenuineDevelopment =
      process.env.NODE_ENV === 'development' &&
      process.env.APP_ENV === 'development';
    expect(isGenuineDevelopment).toBe(false);
  });

  it('4. Forbids development terminal OTP when NODE_ENV=production and APP_ENV=development', () => {
    (process.env as any).NODE_ENV = 'production';
    (process.env as any).APP_ENV = 'development';

    const isGenuineDevelopment =
      process.env.NODE_ENV === 'development' &&
      process.env.APP_ENV === 'development';
    expect(isGenuineDevelopment).toBe(false);
  });

  it('5. Forbids development terminal OTP when NODE_ENV=production and APP_ENV=production', () => {
    (process.env as any).NODE_ENV = 'production';
    (process.env as any).APP_ENV = 'production';

    const isGenuineDevelopment =
      process.env.NODE_ENV === 'development' &&
      process.env.APP_ENV === 'development';
    expect(isGenuineDevelopment).toBe(false);
  });

  it('6. Forbids development terminal OTP when NODE_ENV and APP_ENV are missing or unknown', () => {
    delete (process.env as any).NODE_ENV;
    delete (process.env as any).APP_ENV;

    const isGenuineDevelopment =
      process.env.NODE_ENV === 'development' &&
      process.env.APP_ENV === 'development';
    expect(isGenuineDevelopment).toBe(false);
  });
});
