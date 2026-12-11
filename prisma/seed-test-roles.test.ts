import { describe, expect, it } from 'vitest';
import { assertSafeLocalSeedEnv } from './seed-test-roles';

describe('prisma/seed-test-roles safety guard', () => {
  it('refuses to run when NODE_ENV is production', () => {
    expect(() =>
      assertSafeLocalSeedEnv({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://postgres:pass@localhost:5432/test_db',
      })
    ).toThrow(/NODE_ENV/);
  });

  it('refuses to run when DATABASE_URL is not localhost', () => {
    expect(() =>
      assertSafeLocalSeedEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@ep-cool-host.us-east-1.aws.neon.tech/neondb',
      })
    ).toThrow(/localhost/);

    expect(() =>
      assertSafeLocalSeedEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://user:pass@db.prisma.io:5432/prod',
      })
    ).toThrow(/localhost/);
  });

  it('allows localhost and 127.0.0.1 outside production', () => {
    expect(
      assertSafeLocalSeedEnv({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://postgres:pass@localhost:5432/aplus_mentality_db',
      })
    ).toContain('localhost');

    expect(
      assertSafeLocalSeedEnv({
        NODE_ENV: 'test',
        DATABASE_URL: 'postgresql://postgres:pass@127.0.0.1:5432/aplus_mentality_db',
      })
    ).toContain('127.0.0.1');
  });
});
