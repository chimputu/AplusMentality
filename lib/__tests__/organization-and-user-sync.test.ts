import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => {
  const tx = {
    university: {
      create: vi.fn(),
      update: vi.fn(),
    },
    organizationMembership: {
      updateMany: vi.fn(),
    },
    user: {
      create: vi.fn(),
      update: vi.fn(),
    },
    invitation: {
      update: vi.fn(),
      updateMany: vi.fn(),
    },
    auditLog: {
      create: vi.fn(),
    },
    securityAuditEvent: {
      createMany: vi.fn(),
    },
    academicLevel: {
      count: vi.fn(),
      createMany: vi.fn(),
    },
    academicPeriod: {
      count: vi.fn(),
      createMany: vi.fn(),
    },
  };

  return {
    createOrganization: vi.fn(),
    updateOrganization: vi.fn(),
    updateOrganizationLogo: vi.fn(),
    deleteOrganizationLogo: vi.fn(),
    updateUserMetadata: vi.fn(),
    prisma: {
      university: {
        findUnique: vi.fn(),
        update: vi.fn(),
        delete: vi.fn(),
      },
      organizationMembership: {
        updateMany: vi.fn(),
      },
      user: {
        findUnique: vi.fn(),
        update: vi.fn(),
      },
      invitation: {
        findFirst: vi.fn(),
      },
      academicLevel: {
        count: vi.fn(),
        createMany: vi.fn(),
      },
      academicPeriod: {
        count: vi.fn(),
        createMany: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
      __tx: tx,
    },
  };
});

vi.mock('@clerk/nextjs/server', () => ({
  clerkClient: vi.fn(async () => ({
    organizations: {
      createOrganization: mocks.createOrganization,
      updateOrganization: mocks.updateOrganization,
      updateOrganizationLogo: mocks.updateOrganizationLogo,
      deleteOrganizationLogo: mocks.deleteOrganizationLogo,
    },
    users: {
      updateUserMetadata: mocks.updateUserMetadata,
    },
  })),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: mocks.prisma,
}));

import {
  createUniversityWithClerkOrg,
  syncOrganizationCreatedFromWebhook,
  syncOrganizationDeletedFromWebhook,
  syncOrganizationUpdatedFromWebhook,
  updateUniversityWithClerkOrg,
} from '@/lib/clerk/organization-sync';
import { syncUserFromClerkWebhook } from '@/lib/clerk/user-sync';
import { parseBootstrapArgs } from '@/scripts/bootstrap-super-admin';

describe('Stage 2.4 & 2.5: University <-> Clerk Organization sync and User identity sync', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.CLERK_SECRET_KEY = 'sk_test_mock_dev_key';
    process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY =
      'pk_test_dG91Y2hlZC1oZWRnZWhvZy00My5jbGVyay5hY2NvdW50cy5kZXYk';
    delete process.env.CLERK_INSTANCE_ID;

    // Default academic structure backfill: counts default to 0 (missing)
    mocks.prisma.academicLevel.count.mockResolvedValue(0);
    mocks.prisma.academicPeriod.count.mockResolvedValue(0);
    mocks.prisma.academicLevel.createMany.mockResolvedValue({ count: 4 });
    mocks.prisma.academicPeriod.createMany.mockResolvedValue({ count: 2 });
    mocks.prisma.__tx.academicLevel.count.mockResolvedValue(0);
    mocks.prisma.__tx.academicPeriod.count.mockResolvedValue(0);
    mocks.prisma.__tx.academicLevel.createMany.mockResolvedValue({ count: 4 });
    mocks.prisma.__tx.academicPeriod.createMany.mockResolvedValue({ count: 2 });

    mocks.prisma.__tx.university.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      // Mirror schema defaults the real DB applies on create
      levelType: 'YEAR',
      numLevels: 4,
      periodType: 'SEMESTER',
      numPeriods: 2,
      id: 'uni-new-1',
      ...data,
    }));
    mocks.prisma.__tx.university.update.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'uni-1',
      ...data,
    }));
    mocks.prisma.__tx.user.create.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'user-new-1',
      ...data,
    }));
    mocks.prisma.__tx.user.update.mockImplementation(async ({ data }: { data: Record<string, unknown> }) => ({
      id: 'user-1',
      ...data,
    }));
  });

  describe('Organization sync: bidirectional without loops, soft-archive, order-tolerance', () => {
    it('organization.created from Clerk Dashboard creates an unverified University', async () => {
      mocks.prisma.university.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);

      const res = await syncOrganizationCreatedFromWebhook(
        {
          id: 'org_clerk_dash_1',
          name: 'Copperbelt University',
          slug: 'cbu',
          image_url: 'https://img.clerk.com/cbu.png',
        },
        new Date('2026-12-11T10:00:00Z'),
      );

      expect(res.action).toBe('created');
      expect(mocks.prisma.__tx.university.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          name: 'Copperbelt University',
          slug: 'cbu',
          clerkOrgId: 'org_clerk_dash_1',
          logoUrl: 'https://img.clerk.com/cbu.png',
          isVerified: false,
          archivedAt: null,
        }),
      });
      // Default levels/periods are backfilled so onboarding works for
      // dashboard-created universities.
      expect(mocks.prisma.__tx.academicLevel.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({ institutionId: 'uni-new-1', name: 'Year 1', order: 1 }),
        ]),
      });
      expect(mocks.prisma.__tx.academicPeriod.createMany).toHaveBeenCalledWith({
        data: expect.arrayContaining([
          expect.objectContaining({ institutionId: 'uni-new-1', name: 'Semester 1', order: 1 }),
        ]),
      });
    });

    it('organization.updated writes only when values differ and skips repeated identical events (no sync loop)', async () => {
      mocks.prisma.university.findUnique.mockResolvedValueOnce({
        id: 'uni-1',
        name: 'University of Zambia',
        slug: 'unza',
        clerkOrgSlug: 'unza',
        logoUrl: 'https://img.clerk.com/unza.png',
        lastSyncedAt: new Date('2026-12-11T10:00:00Z'),
      });

      const unchangedRes = await syncOrganizationUpdatedFromWebhook(
        {
          id: 'org_unza',
          name: 'University of Zambia',
          slug: 'unza',
          image_url: 'https://img.clerk.com/unza.png',
        },
        new Date('2026-12-11T10:05:00Z'),
      );
      expect(unchangedRes.action).toBe('skipped');
      expect(mocks.prisma.__tx.university.update).not.toHaveBeenCalled();

      // Now rename in Clerk -> updates DB
      mocks.prisma.university.findUnique.mockResolvedValueOnce({
        id: 'uni-1',
        name: 'University of Zambia',
        slug: 'unza',
        clerkOrgSlug: 'unza',
        logoUrl: 'https://img.clerk.com/unza.png',
        lastSyncedAt: new Date('2026-12-11T10:00:00Z'),
      });

      const renamedRes = await syncOrganizationUpdatedFromWebhook(
        {
          id: 'org_unza',
          name: 'The University of Zambia',
          slug: 'unza',
          image_url: 'https://img.clerk.com/unza.png',
        },
        new Date('2026-12-11T10:06:00Z'),
      );
      expect(renamedRes.action).toBe('updated');
      expect(mocks.prisma.__tx.university.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'uni-1' },
          data: expect.objectContaining({ name: 'The University of Zambia' }),
        }),
      );
    });

    it('ignores out-of-order organization events older than lastSyncedAt', async () => {
      mocks.prisma.university.findUnique.mockResolvedValueOnce({
        id: 'uni-1',
        name: 'Current Name',
        slug: 'current-slug',
        clerkOrgSlug: 'current-slug',
        logoUrl: null,
        lastSyncedAt: new Date('2026-12-11T12:00:00Z'),
      });

      const staleRes = await syncOrganizationUpdatedFromWebhook(
        {
          id: 'org_1',
          name: 'Stale Older Name',
          slug: 'stale-slug',
        },
        new Date('2026-12-11T11:00:00Z'),
      );

      expect(staleRes.action).toBe('skipped');
      expect(mocks.prisma.__tx.university.update).not.toHaveBeenCalled();
    });

    it('organization.deleted soft-archives (sets archivedAt, isActive=false) and NEVER hard-deletes', async () => {
      mocks.prisma.university.findUnique.mockResolvedValueOnce({
        id: 'uni-1',
        archivedAt: null,
        lastSyncedAt: new Date('2026-12-11T10:00:00Z'),
      });

      const res = await syncOrganizationDeletedFromWebhook(
        'org_1',
        new Date('2026-12-11T11:00:00Z'),
      );

      expect(res.action).toBe('archived');
      expect(mocks.prisma.university.delete).not.toHaveBeenCalled();
      expect(mocks.prisma.__tx.university.update).toHaveBeenCalledWith({
        where: { id: 'uni-1' },
        data: expect.objectContaining({
          archivedAt: new Date('2026-12-11T11:00:00Z'),
          isActive: false,
        }),
      });
    });

    it('createUniversityWithClerkOrg creates Clerk org FIRST; if Clerk fails, saves nothing locally', async () => {
      mocks.prisma.university.findUnique.mockResolvedValueOnce(null);
      mocks.createOrganization.mockRejectedValueOnce(new Error('Clerk 503'));

      await expect(
        createUniversityWithClerkOrg(
          { name: 'Mulungushi University', slug: 'mulungushi' },
          { id: 'sa-1', role: 'SUPER_ADMIN' },
        ),
      ).rejects.toThrow('Clerk 503');

      expect(mocks.prisma.__tx.university.create).not.toHaveBeenCalled();
    });

    it('updateUniversityWithClerkOrg writes name/slug to Clerk FIRST and does not write them locally (webhook updates DB)', async () => {
      mocks.prisma.university.findUnique.mockResolvedValueOnce({
        id: 'uni-1',
        name: 'Old Name',
        slug: 'old-slug',
        logoUrl: null,
        clerkOrgId: 'org_1',
      });
      mocks.updateOrganization.mockResolvedValueOnce({ id: 'org_1', name: 'New Name', slug: 'new-slug' });

      const res = await updateUniversityWithClerkOrg(
        'uni-1',
        { name: 'New Name', slug: 'new-slug', city: 'Lusaka' },
        { id: 'sa-1', role: 'SUPER_ADMIN', institutionId: null },
      );

      expect(res.clerkUpdated).toBe(true);
      expect(mocks.updateOrganization).toHaveBeenCalledWith('org_1', {
        name: 'New Name',
        slug: 'new-slug',
      });
      // DB update writes ONLY DB-owned field (`city`), letting webhook sync name/slug
      expect(mocks.prisma.__tx.university.update).toHaveBeenCalledWith({
        where: { id: 'uni-1' },
        data: { city: 'Lusaka' },
      });

      // If Clerk fails, NOTHING is written locally
      vi.clearAllMocks();
      mocks.prisma.university.findUnique.mockResolvedValueOnce({
        id: 'uni-1',
        name: 'Old Name',
        slug: 'old-slug',
        logoUrl: null,
        clerkOrgId: 'org_1',
      });
      mocks.updateOrganization.mockRejectedValueOnce(new Error('Clerk update failed'));

      await expect(
        updateUniversityWithClerkOrg(
          'uni-1',
          { name: 'Broken Rename', city: 'Kitwe' },
          { id: 'sa-1', role: 'SUPER_ADMIN', institutionId: null },
        ),
      ).rejects.toThrow('Clerk update failed');
      expect(mocks.prisma.__tx.university.update).not.toHaveBeenCalled();
    });
  });

  describe('User webhook sync: full identity fields, idempotency, out-of-order, and invitation-only role grant', () => {
    it('syncs all Clerk identity fields (names, username, email+verified, phone, image, banned, locked) and skips stale/duplicate events', async () => {
      mocks.prisma.user.findUnique.mockResolvedValueOnce({
        id: 'u-1',
        clerkId: 'user_1',
        email: 'old@example.com',
        emailVerified: false,
        phone: null,
        username: 'old',
        firstName: 'Old',
        lastName: 'Name',
        name: 'Old Name',
        imageUrl: null,
        banned: false,
        locked: false,
        role: 'STUDENT',
        institutionId: 'inst-a',
        onboarded: true,
        lastSyncedAt: new Date('2026-12-11T10:00:00Z'),
      });
      // Out-of-order older event -> ignored (returns before invitation.findFirst)
      const stale = await syncUserFromClerkWebhook(
        {
          id: 'user_1',
          primary_email_address_id: 'e1',
          email_addresses: [{ id: 'e1', email_address: 'stale@example.com', verification: { status: 'verified' } }],
          updated_at: new Date('2026-12-11T09:00:00Z').getTime(),
        },
      );
      expect(stale.status).toBe('skipped_stale');
      expect(mocks.prisma.__tx.user.update).not.toHaveBeenCalled();

      // Newer event -> syncs every identity field
      mocks.prisma.user.findUnique.mockResolvedValueOnce({
        id: 'u-1',
        clerkId: 'user_1',
        email: 'old@example.com',
        emailVerified: false,
        phone: null,
        username: 'old',
        firstName: 'Old',
        lastName: 'Name',
        name: 'Old Name',
        imageUrl: null,
        banned: false,
        locked: false,
        role: 'STUDENT',
        institutionId: 'inst-a',
        onboarded: true,
        lastSyncedAt: new Date('2026-12-11T10:00:00Z'),
      });
      mocks.prisma.invitation.findFirst.mockResolvedValueOnce(null);

      const synced = await syncUserFromClerkWebhook({
        id: 'user_1',
        primary_email_address_id: 'e1',
        email_addresses: [{ id: 'e1', email_address: 'real@example.com', verification: { status: 'verified' } }],
        primary_phone_number_id: 'p1',
        phone_numbers: [{ id: 'p1', phone_number: '+260977000111' }],
        username: 'RealUser',
        first_name: 'Jane',
        last_name: 'Doe',
        image_url: 'https://img.clerk.com/jane.png',
        banned: true,
        locked: true,
        updated_at: new Date('2026-12-11T11:00:00Z').getTime(),
      });
      expect(synced.status).toBe('updated');
      expect(mocks.prisma.__tx.user.update).toHaveBeenCalledWith({
        where: { id: 'u-1' },
        data: expect.objectContaining({
          email: 'real@example.com',
          emailVerified: true,
          phone: '+260977000111',
          username: 'realuser',
          firstName: 'Jane',
          lastName: 'Doe',
          name: 'Jane Doe',
          imageUrl: 'https://img.clerk.com/jane.png',
          banned: true,
          locked: true,
        }),
      });

      // Exact duplicate replay -> skipped_unchanged (idempotent)
      mocks.prisma.__tx.user.update.mockClear();
      mocks.prisma.user.findUnique.mockResolvedValueOnce({
        id: 'u-1',
        clerkId: 'user_1',
        email: 'real@example.com',
        emailVerified: true,
        phone: '+260977000111',
        username: 'realuser',
        firstName: 'Jane',
        lastName: 'Doe',
        name: 'Jane Doe',
        imageUrl: 'https://img.clerk.com/jane.png',
        banned: true,
        locked: true,
        role: 'STUDENT',
        institutionId: 'inst-a',
        onboarded: true,
        lastSyncedAt: new Date('2026-12-11T11:00:00Z'),
      });
      mocks.prisma.invitation.findFirst.mockResolvedValueOnce(null);

      const dup = await syncUserFromClerkWebhook({
        id: 'user_1',
        primary_email_address_id: 'e1',
        email_addresses: [{ id: 'e1', email_address: 'real@example.com', verification: { status: 'verified' } }],
        primary_phone_number_id: 'p1',
        phone_numbers: [{ id: 'p1', phone_number: '+260977000111' }],
        username: 'RealUser',
        first_name: 'Jane',
        last_name: 'Doe',
        image_url: 'https://img.clerk.com/jane.png',
        banned: true,
        locked: true,
        updated_at: new Date('2026-12-11T11:00:00Z').getTime(),
      });
      expect(dup.status).toBe('skipped_unchanged');
      expect(mocks.prisma.__tx.user.update).not.toHaveBeenCalled();
    });

    it('without a PENDING unexpired invitation, new verified user only gets STUDENT role', async () => {
      mocks.prisma.user.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
      mocks.prisma.invitation.findFirst.mockResolvedValueOnce(null);

      const res = await syncUserFromClerkWebhook({
        id: 'user_self_signup',
        primary_email_address_id: 'e1',
        email_addresses: [{ id: 'e1', email_address: 'student@uni.edu', verification: { status: 'verified' } }],
      });

      expect(res.status).toBe('created');
      expect(res.role).toBe('STUDENT');
      expect(mocks.prisma.__tx.user.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          role: 'STUDENT',
          institutionId: null,
          onboarded: false,
        }),
      });
    });

    it('duplicate Svix delivery cannot grant an invitation role twice (atomic PENDING check in same transaction)', async () => {
      const pendingInv = {
        id: 'inv-race-1',
        email: 'admin.race@uni-a.edu',
        role: 'ADMIN' as const,
        institutionId: 'inst-a',
        status: 'PENDING' as const,
        expiresAt: new Date(Date.now() + 86_400_000),
      };
      const existingUser = {
        id: 'u-race-1',
        clerkId: 'user_race_1',
        email: 'admin.race@uni-a.edu',
        emailVerified: true,
        phone: null,
        username: 'adminrace',
        firstName: 'Race',
        lastName: 'Admin',
        name: 'Race Admin',
        imageUrl: null,
        banned: false,
        locked: false,
        role: 'STUDENT' as const,
        institutionId: 'inst-a',
        onboarded: true,
        lastSyncedAt: new Date('2026-12-11T10:00:00Z'),
      };
      const payload = {
        id: 'user_race_1',
        primary_email_address_id: 'e1',
        email_addresses: [{ id: 'e1', email_address: 'admin.race@uni-a.edu', verification: { status: 'verified' } }],
        username: 'adminrace',
        first_name: 'Race',
        last_name: 'Admin',
        updated_at: new Date('2026-12-11T11:00:00Z').getTime(),
      };

      // Delivery 1: atomic updateMany where status='PENDING' succeeds (count: 1) -> grants ADMIN
      mocks.prisma.user.findUnique.mockResolvedValueOnce(existingUser);
      mocks.prisma.invitation.findFirst.mockResolvedValueOnce(pendingInv);
      mocks.prisma.__tx.invitation.updateMany.mockResolvedValueOnce({ count: 1 });
      mocks.prisma.__tx.user.update.mockResolvedValueOnce({ ...existingUser, role: 'ADMIN' });

      const first = await syncUserFromClerkWebhook(payload);
      expect(first.role).toBe('ADMIN');
      expect(first.invitationAcceptedId).toBe('inv-race-1');
      expect(mocks.prisma.__tx.invitation.updateMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: expect.objectContaining({
            id: 'inv-race-1',
            status: 'PENDING',
          }),
          data: expect.objectContaining({ status: 'ACCEPTED' }),
        }),
      );

      // Delivery 2 (concurrent duplicate Svix delivery seeing same pre-read PENDING row):
      // atomic updateMany returns count: 0 -> does NOT grant role or log invitation.accepted again!
      vi.clearAllMocks();
      mocks.prisma.user.findUnique.mockResolvedValueOnce(existingUser);
      mocks.prisma.invitation.findFirst.mockResolvedValueOnce(pendingInv);
      mocks.prisma.__tx.invitation.updateMany.mockResolvedValueOnce({ count: 0 });
      mocks.prisma.__tx.user.update.mockResolvedValueOnce(existingUser);

      const second = await syncUserFromClerkWebhook(payload);
      expect(second.invitationAcceptedId).toBeUndefined();
      expect(mocks.prisma.__tx.user.update).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'u-race-1' },
          data: expect.not.objectContaining({ role: 'ADMIN' }),
        }),
      );
      expect(mocks.prisma.__tx.auditLog.create).not.toHaveBeenCalled();
    });
  });

  describe('bootstrap-super-admin CLI argument safety', () => {
    it('requires an explicit Clerk user ID argument and defaults to dry-run', () => {
      expect(() => parseBootstrapArgs([])).toThrow('valid Clerk user ID');
      expect(() => parseBootstrapArgs(['admin@example.com'])).toThrow('valid Clerk user ID');
      expect(parseBootstrapArgs(['user_3GP18NLcAQ3lM8t6PE3xm1s8XKr'])).toEqual({
        clerkUserId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr',
        confirm: false,
        allowProduction: false,
      });
      expect(
        parseBootstrapArgs(['--clerk-user-id=user_3GP18NLcAQ3lM8t6PE3xm1s8XKr', '--confirm', '--allow-production']),
      ).toEqual({
        clerkUserId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr',
        confirm: true,
        allowProduction: true,
      });
    });
  });
});
