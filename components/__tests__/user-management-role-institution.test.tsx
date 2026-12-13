import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import UserManagement from '@/components/UserManagement';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  void init;
  void url;
  return { ok: true, json: async () => ({}) };
});

const institutions = [
  { id: 'uni-mu', name: 'Mulungushi University', shortName: 'MU' },
  { id: 'uni-unza', name: 'University of Zambia', shortName: 'UNZA' },
];

function makeUser(institutionId: string | null) {
  return {
    id: 'db-1',
    clerkId: 'user_test_1',
    email: 'jane@example.com',
    username: null,
    firstName: 'Jane',
    lastName: 'Student',
    name: 'Jane Student',
    imageUrl: null,
    role: 'STUDENT' as const,
    institutionId,
    facultyId: null,
    programmeId: null,
    branchId: null,
    year: 1,
    period: null,
    onboarded: true,
    institution: institutionId
      ? { id: institutionId, name: 'Mulungushi University', shortName: 'MU' }
      : null,
    programme: null,
    createdAt: '2026-01-01T00:00:00.000Z',
    enrollments: [],
    courses: [],
    _count: { enrollments: 0, courses: 0, announcements: 0, videos: 0, quizzes: 0, tests: 0, assignments: 0 },
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
});

describe('UserManagement role grant with institution assignment', () => {
  it('promoting a user with no institution shows the picker and sends role + institution together', async () => {
    render(
      <UserManagement
        users={[makeUser(null)]}
        institutions={institutions}
        invitations={[]}
        adminRole="SUPER_ADMIN"
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: /Promote/i })[0]);

    expect(await screen.findByText('Change Role?')).toBeInTheDocument();
    expect(screen.getByText(/must be assigned to an institution/i)).toBeInTheDocument();

    const picker = document.getElementById('role-change-institution') as HTMLSelectElement;
    expect(picker).not.toBeNull();
    fireEvent.change(picker, { target: { value: 'uni-unza' } });

    fireEvent.click(screen.getByRole('button', { name: 'Change Role' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/users/user_test_1');
    expect(JSON.parse(init.body as string)).toEqual({ role: 'ADMIN', institutionId: 'uni-unza' });
  });

  it('keeps the existing institution preselected for users who already have one', async () => {
    render(
      <UserManagement
        users={[makeUser('uni-mu')]}
        institutions={institutions}
        invitations={[]}
        adminRole="SUPER_ADMIN"
      />,
    );

    fireEvent.click(screen.getAllByRole('button', { name: /Promote/i })[0]);

    await waitFor(() => {
      expect(document.getElementById('role-change-institution')).not.toBeNull();
    });
    const picker = document.getElementById('role-change-institution') as HTMLSelectElement;
    expect(picker.value).toBe('uni-mu');
  });
});
