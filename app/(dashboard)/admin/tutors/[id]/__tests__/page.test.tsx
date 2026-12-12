import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

vi.mock('@/lib/prisma', () => ({
  prisma: {
    tutor: {
      findUnique: vi.fn(async () => ({
        id: 'cmxk2kwav000008ley23ibqn5',
        userId: null,
        fullName: 'Chimputu',
        email: 'kafiswegchimputu@gmail.com',
        phone: '+260772231300',
        bio: null,
        avatarUrl: null,
        profileImagePublicId: null,
        institutionId: null,
        institution: null,
        programmeId: 'cmw0m4dl6000anw0tpjp3okyk',
        programme: {
          id: 'cmw0m4dl6000anw0tpjp3okyk',
          name: 'BSc Natural Sciences',
          shortName: 'BSc NS',
          code: 'BSC-NS',
          institutionId: 'cmw0m45jr0000nw0tfp6ew1w7',
          facultyId: null,
          createdAt: new Date('2026-11-03T11:36:40.650Z'),
          updatedAt: new Date('2026-11-03T11:36:40.650Z'),
        },
        branchId: null,
        branch: null,
        yearsExperience: 2,
        availability: null,
        mode: 'online',
        contactVia: 'email',
        isVerified: false,
        isActive: true,
        createdAt: new Date('2026-12-12T07:04:44.936Z'),
        updatedAt: new Date('2026-12-12T07:04:44.936Z'),
        specialties: [],
        _count: { requests: 0 },
      })),
    },
  },
}));

vi.mock('@/lib/auth', () => ({
  requireAuth: vi.fn(async () => ({
    userId: 'user_super',
    role: 'SUPER_ADMIN',
    user: { id: 'u1', role: 'SUPER_ADMIN', institutionId: null },
  })),
}));

// NOTE: tutor-crud intentionally NOT mocked — we want the real module import
// graph (audit, clerk server, zod) exercised like in production.

vi.mock('next/navigation', () => ({
  notFound: () => {
    throw new Error('NEXT_NOT_FOUND_SENTINEL');
  },
}));

import AdminTutorDetailPage from '../page';

describe('diagnose tutor detail render', () => {
  it('renders with the live DB row shape', async () => {
    const ui = await AdminTutorDetailPage({ params: Promise.resolve({ id: 'cmxk2kwav000008ley23ibqn5' }) });
    render(ui);
    expect(screen.getAllByText('Chimputu').length).toBeGreaterThan(0);
    expect(screen.getByText('BSc Natural Sciences')).toBeInTheDocument();
  });
});
