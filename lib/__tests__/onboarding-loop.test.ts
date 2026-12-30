import { beforeEach, describe, expect, it, vi } from 'vitest';

const {
  mockAuth,
  mockClerkGetUser,
  mockRedirect,
  mockRevalidatePath,
  mockAddUserToClerkOrg,
  mockWriteSecurityAuditEvent,
  mockPrisma,
} = vi.hoisted(() => {
  const redirectFn = vi.fn((url: string) => {
    const err = new Error(`NEXT_REDIRECT:${url}`);
    (err as Error & { url?: string }).url = url;
    throw err;
  });

  const tx = {
    user: {
      update: vi.fn(),
    },
    course: {
      findMany: vi.fn().mockResolvedValue([]),
    },
    enrollment: {
      createMany: vi.fn().mockResolvedValue({ count: 0 }),
    },
  };

  return {
    mockAuth: vi.fn(),
    mockClerkGetUser: vi.fn(),
    mockRedirect: redirectFn,
    mockRevalidatePath: vi.fn(),
    mockAddUserToClerkOrg: vi.fn().mockResolvedValue({ success: true }),
    mockWriteSecurityAuditEvent: vi.fn().mockResolvedValue(undefined),
    mockPrisma: {
      user: {
        findUnique: vi.fn(),
        create: vi.fn(),
        update: vi.fn(),
      },
      university: {
        findUnique: vi.fn(),
      },
      legacyUniversity: {
        findUnique: vi.fn(),
      },
      $transaction: vi.fn(async (cb: (t: typeof tx) => Promise<unknown>) => cb(tx)),
      __tx: tx,
    },
  };
});

vi.mock('@clerk/nextjs/server', () => ({
  auth: mockAuth,
  clerkClient: vi.fn(async () => ({
    users: {
      getUser: mockClerkGetUser,
    },
  })),
}));

vi.mock('next/navigation', () => ({
  redirect: mockRedirect,
}));

vi.mock('next/cache', () => ({
  revalidatePath: mockRevalidatePath,
}));

vi.mock('next/headers', () => ({
  headers: vi.fn(async () => new Headers({ 'x-request-id': 'req-onboarding-test' })),
}));

vi.mock('@/lib/prisma', () => ({
  prisma: mockPrisma,
}));

vi.mock('@/lib/retry', () => ({
  withRetry: <T>(fn: () => Promise<T>) => fn(),
}));

vi.mock('@/lib/clerk-org', () => ({
  addUserToClerkOrg: mockAddUserToClerkOrg,
  APP_ROLE_TO_CLERK: {
    STUDENT: 'org:member',
    TUTOR: 'org:tutor',
    LECTURER: 'org:lecturer',
    ADMIN: 'org:admin',
    SUPER_ADMIN: 'org:admin',
  },
  updateUserClerkOrgRole: vi.fn(),
}));

vi.mock('@/lib/security/audit', () => ({
  writeSecurityAuditEvent: mockWriteSecurityAuditEvent,
}));

vi.mock('@/app/onboarding/_components/onboarding-form', () => ({
  default: (props: unknown) => ({ type: 'OnboardingFormMock', props }),
}));

import { GET as getUserRole } from '@/app/api/user/role/route';
import OnboardingPage from '@/app/onboarding/page';
import { completeOnboarding, joinUniversity } from '@/lib/actions/user-admin';
import { isPlaceholderEmail } from '@/lib/auth/email-utils';

describe('Stage 1: /onboarding redirect loop prevention & placeholder email healing', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('detects @account.invalid and missing placeholder emails case-insensitively', () => {
    expect(isPlaceholderEmail('user_3GP18NLcAQ3lM8t6PE3xm1s8XKr@account.invalid')).toBe(true);
    expect(isPlaceholderEmail('USER@ACCOUNT.INVALID')).toBe(true);
    expect(isPlaceholderEmail('kafiswegchimputu@gmail.com')).toBe(false);
    expect(isPlaceholderEmail(null)).toBe(true);
    expect(isPlaceholderEmail('')).toBe(true);
  });

  it('GET /api/user/role returns JSON status without redirecting when user row is missing or unonboarded', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr' });
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    const missingRes = await getUserRole();
    expect(missingRes.status).toBe(200);
    await expect(missingRes.json()).resolves.toEqual({
      exists: false,
      role: null,
      hasInstitution: false,
      onboarded: false,
    });
    expect(mockRedirect).not.toHaveBeenCalled();

    mockPrisma.user.findUnique.mockResolvedValueOnce({
      role: 'STUDENT',
      institutionId: null,
      onboarded: false,
    });
    const unonboardedRes = await getUserRole();
    expect(unonboardedRes.status).toBe(200);
    await expect(unonboardedRes.json()).resolves.toEqual({
      exists: true,
      role: 'STUDENT',
      hasInstitution: false,
      onboarded: false,
    });
  });

  it('OnboardingPage renders form without redirecting for placeholder-email unonboarded user', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr' });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'db-user-1',
      clerkId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr',
      email: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr@account.invalid',
      role: 'STUDENT',
      institutionId: null,
      onboarded: false,
    });

    const element = await OnboardingPage({ searchParams: Promise.resolve({}) });

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(element).toBeTruthy();
  });

  it('OnboardingPage does NOT redirect signed-in users to /sign-in when DB row is missing or DB errors', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_new_clerk_session' });
    mockPrisma.user.findUnique.mockResolvedValueOnce(null);

    const provisionalEl = await OnboardingPage({ searchParams: Promise.resolve({}) });
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(provisionalEl).toBeTruthy();

    mockPrisma.user.findUnique.mockRejectedValueOnce(new Error('Connection refused'));
    const errorEl = await OnboardingPage({ searchParams: Promise.resolve({}) });
    expect(mockRedirect).not.toHaveBeenCalled();
    expect(JSON.stringify(errorEl)).toContain('Unable to load your profile');
  });

  it('completeOnboarding heals @account.invalid placeholder email using verified Clerk primary email', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr' });
    mockPrisma.university.findUnique.mockResolvedValue({
      id: 'c000000000000000000000001',
      name: 'University of Zambia',
      clerkOrgId: 'org_dev_unza',
    });
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'db-user-1',
      clerkId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr',
      email: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr@account.invalid',
      firstName: null,
      lastName: null,
      name: null,
      imageUrl: null,
      role: 'STUDENT',
      onboarded: false,
      institutionId: null,
    });
    mockClerkGetUser.mockResolvedValue({
      primaryEmailAddressId: 'idn_1',
      emailAddresses: [
        {
          id: 'idn_1',
          emailAddress: 'kafiswegchimputu@gmail.com',
          verification: { status: 'verified' },
        },
      ],
      firstName: 'Kafiswe',
      lastName: 'Chimputu',
      fullName: 'Kafiswe Chimputu',
      imageUrl: 'https://img.clerk.com/avatar.png',
    });

    const result = await completeOnboarding({
      institutionId: 'c000000000000000000000001',
    });

    expect(result).toEqual({
      success: true,
      institutionName: 'University of Zambia',
      clerkOrgId: 'org_dev_unza',
      enrolledCount: 0,
    });
    expect(mockClerkGetUser).toHaveBeenCalledWith('user_3GP18NLcAQ3lM8t6PE3xm1s8XKr');
    expect(mockPrisma.__tx.user.update).toHaveBeenCalledWith({
      where: { id: 'db-user-1' },
      data: expect.objectContaining({
        email: 'kafiswegchimputu@gmail.com',
        firstName: 'Kafiswe',
        lastName: 'Chimputu',
        onboarded: true,
        institutionId: 'c000000000000000000000001',
      }),
    });
  });

  it('joinUniversity heals @account.invalid placeholder email or returns inline error if unverified', async () => {
    mockAuth.mockResolvedValue({ userId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr' });
    mockPrisma.university.findUnique.mockResolvedValue({
      id: 'c000000000000000000000001',
      name: 'University of Zambia',
      clerkOrgId: 'org_dev_unza',
    });
    mockPrisma.legacyUniversity.findUnique.mockResolvedValue(null);
    mockPrisma.user.findUnique.mockResolvedValue({
      id: 'db-user-1',
      clerkId: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr',
      email: 'user_3GP18NLcAQ3lM8t6PE3xm1s8XKr@account.invalid',
      firstName: 'Kafiswe',
      lastName: null,
      name: 'Kafiswe',
      imageUrl: null,
      role: 'STUDENT',
      onboarded: false,
      institutionId: null,
    });

    // Case 1: unverified email in Clerk -> returns inline error without redirecting
    mockClerkGetUser.mockResolvedValueOnce({
      primaryEmailAddressId: 'idn_1',
      emailAddresses: [
        {
          id: 'idn_1',
          emailAddress: 'kafiswegchimputu@gmail.com',
          verification: { status: 'unverified' },
        },
      ],
    });

    const unverifiedRes = await joinUniversity({ slug: 'unza' });
    expect(unverifiedRes).toEqual({
      error: 'Please verify your email address before joining an institution.',
    });
    expect(mockPrisma.__tx.user.update).not.toHaveBeenCalled();

    // Case 2: verified email in Clerk -> heals placeholder email & completes join
    mockClerkGetUser.mockResolvedValueOnce({
      primaryEmailAddressId: 'idn_1',
      emailAddresses: [
        {
          id: 'idn_1',
          emailAddress: 'kafiswegchimputu@gmail.com',
          verification: { status: 'verified' },
        },
      ],
      firstName: 'Kafiswe',
      lastName: 'Chimputu',
      fullName: 'Kafiswe Chimputu',
      imageUrl: null,
    });

    const verifiedRes = await joinUniversity({ slug: 'unza' });
    expect(verifiedRes).toEqual({
      success: true,
      orgType: 'institution',
      orgName: 'University of Zambia',
    });
    expect(mockPrisma.__tx.user.update).toHaveBeenCalledWith({
      where: { id: 'db-user-1' },
      data: expect.objectContaining({
        email: 'kafiswegchimputu@gmail.com',
        lastName: 'Chimputu',
        onboarded: true,
        institutionId: 'c000000000000000000000001',
      }),
    });
  });
});
