import { describe, expect, it, vi } from 'vitest';
import {
  detectClerkKeyMode,
  fetchAllClerkUsers,
  maskEmail,
  parseDatabaseHost,
  planClerkUserImport,
  type ExistingDbUserForImport,
} from '@/lib/clerk/import-users';
import type { ClerkUserPayload } from '@/lib/clerk/user-sync';

function makeClerkUser(overrides: Partial<ClerkUserPayload> & { id: string; email?: string; verified?: boolean }): ClerkUserPayload {
  const email = overrides.email;
  const verified = overrides.verified ?? true;
  return {
    id: overrides.id,
    first_name: overrides.first_name ?? 'Test',
    last_name: overrides.last_name ?? 'User',
    username: overrides.username ?? null,
    image_url: overrides.image_url ?? null,
    banned: overrides.banned ?? false,
    locked: overrides.locked ?? false,
    updated_at: overrides.updated_at ?? 1700000000000,
    created_at: overrides.created_at ?? 1700000000000,
    primary_email_address_id: email ? `em_${overrides.id}` : null,
    email_addresses: email
      ? [
          {
            id: `em_${overrides.id}`,
            email_address: email,
            verification: { status: verified ? 'verified' : 'unverified' },
          },
        ]
      : [],
    primary_phone_number_id: null,
    phone_numbers: [],
  };
}

describe('lib/clerk/import-users', () => {
  it('masks email addresses without exposing full local parts', () => {
    expect(maskEmail('alice.smith@example.com')).toBe('al***@example.com');
    expect(maskEmail('a@example.com')).toBe('a***@example.com');
    expect(maskEmail('')).toBe('(none)');
    expect(maskEmail(null)).toBe('(none)');
  });

  it('detects Clerk key mode without returning the secret key', () => {
    expect(detectClerkKeyMode('sk_test_abc')).toBe('test');
    expect(detectClerkKeyMode('sk_live_xyz')).toBe('live');
    expect(detectClerkKeyMode('invalid')).toBe('unknown');
    expect(detectClerkKeyMode(undefined)).toBe('unknown');
  });

  it('parses only host, port, and database name from DATABASE_URL', () => {
    const info = parseDatabaseHost('postgresql://secret_user:secret_pass@db.example.com:6543/appdb?sslmode=require');
    expect(info).toEqual({
      host: 'db.example.com',
      port: '6543',
      database: 'appdb',
    });
  });

  it('paginates through all pages of Clerk users', async () => {
    const page1 = [makeClerkUser({ id: 'u1', email: 'u1@example.com' }), makeClerkUser({ id: 'u2', email: 'u2@example.com' })];
    const page2 = [makeClerkUser({ id: 'u3', email: 'u3@example.com' })];
    const mockFetch = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(page1), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(page2), { status: 200 }));

    const result = await fetchAllClerkUsers('sk_test_dummy', {
      pageSize: 2,
      fetchFn: mockFetch as unknown as typeof fetch,
    });

    expect(result.map((u) => u.id)).toEqual(['u1', 'u2', 'u3']);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(mockFetch.mock.calls[0]?.[0]).toContain('limit=2&offset=0');
    expect(mockFetch.mock.calls[1]?.[0]).toContain('limit=2&offset=2');
  });

  it('plans missing user, student without institution, admin, complete student, unverified, and conflict accurately (and is idempotent)', () => {
    const clerkUsers: ClerkUserPayload[] = [
      makeClerkUser({ id: 'clerk_missing', email: 'missing.student@example.com', verified: true }),
      makeClerkUser({ id: 'clerk_no_inst', email: 'no.inst@example.com', verified: true }),
      makeClerkUser({ id: 'clerk_admin', email: 'admin.user@example.com', verified: true }),
      makeClerkUser({ id: 'clerk_complete', email: 'complete.student@example.com', verified: true }),
      makeClerkUser({ id: 'clerk_unverified', email: 'unverified@example.com', verified: false }),
      makeClerkUser({ id: 'clerk_conflict', email: 'admin.user@example.com', verified: true }),
      makeClerkUser({ id: 'clerk_no_email' }),
    ];

    const dbUsers: ExistingDbUserForImport[] = [
      {
        id: 'db_no_inst',
        clerkId: 'clerk_no_inst',
        email: 'no.inst@example.com',
        role: 'STUDENT',
        institutionId: null,
        onboarded: true,
      },
      {
        id: 'db_admin',
        clerkId: 'clerk_admin',
        email: 'admin.user@example.com',
        role: 'ADMIN',
        institutionId: 'inst_1',
        onboarded: true,
      },
      {
        id: 'db_complete',
        clerkId: 'clerk_complete',
        email: 'complete.student@example.com',
        role: 'STUDENT',
        institutionId: 'inst_1',
        onboarded: true,
      },
    ];

    const firstPlan = planClerkUserImport(clerkUsers, dbUsers);

    expect(firstPlan.toCreate).toHaveLength(1);
    expect(firstPlan.toCreate[0]).toMatchObject({
      clerkId: 'clerk_missing',
      role: 'STUDENT',
      institutionId: null,
      onboarded: false,
      emailVerified: true,
      maskedEmail: 'mi***@example.com',
    });

    expect(firstPlan.toResetOnboarding).toHaveLength(1);
    expect(firstPlan.toResetOnboarding[0]).toMatchObject({
      id: 'db_no_inst',
      clerkId: 'clerk_no_inst',
      role: 'STUDENT',
    });

    expect(firstPlan.skippedUnverified).toHaveLength(1);
    expect(firstPlan.skippedUnverified[0]).toMatchObject({
      clerkId: 'clerk_unverified',
      maskedEmail: 'un***@example.com',
      reason: 'unverified_email',
    });

    expect(firstPlan.skippedConflicts).toHaveLength(1);
    expect(firstPlan.skippedConflicts[0]).toMatchObject({
      clerkId: 'clerk_conflict',
      maskedEmail: 'ad***@example.com',
      existingClerkId: 'clerk_admin',
      existingRole: 'ADMIN',
    });

    expect(firstPlan.skippedNoEmail).toHaveLength(1);
    expect(firstPlan.unchangedCount).toBe(2); // admin + complete student untouched

    // Simulate second run after applying firstPlan
    const updatedDbUsers: ExistingDbUserForImport[] = [
      ...dbUsers.map((u) => (u.id === 'db_no_inst' ? { ...u, onboarded: false } : u)),
      {
        id: 'db_missing_new',
        clerkId: 'clerk_missing',
        email: 'missing.student@example.com',
        role: 'STUDENT',
        institutionId: null,
        onboarded: false,
      },
    ];

    const secondPlan = planClerkUserImport(clerkUsers, updatedDbUsers);
    expect(secondPlan.toCreate).toHaveLength(0);
    expect(secondPlan.toResetOnboarding).toHaveLength(0);
    expect(secondPlan.unchangedCount).toBe(4); // all 4 valid accounts untouched
  });
});
