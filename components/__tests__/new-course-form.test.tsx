import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import NewCourseForm from '@/app/(dashboard)/admin/courses/new/_components/new-course-form';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock('@/lib/actions/programme-tree', () => ({
  addCourseToProgramme: vi.fn(async () => undefined),
}));

const fetchMock = vi.fn(async (url: string) => {
  const u = String(url);
  const json = async (): Promise<unknown> => {
    if (u.startsWith('/api/institutions/picker')) {
      return {
        data: [{ id: 'uni-mulungushi', name: 'Mulungushi University', shortName: 'MU' }],
      };
    }
    if (u.startsWith('/api/institutions/uni-mulungushi/programmes')) {
      return { data: [{ id: 'prog-bcom', name: 'Bachelor of Commerce', code: 'BCom' }] };
    }
    return {};
  };
  return { ok: true, status: 200, statusText: 'OK', json, text: async () => '' };
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
});

function selectWithOption(text: string): HTMLSelectElement {
  const select = [...document.querySelectorAll('select')].find((s) =>
    [...s.options].some((o) => o.textContent?.includes(text)),
  );
  if (!select) throw new Error(`No select with option containing "${text}"`);
  return select as HTMLSelectElement;
}

describe('NewCourseForm institution prerequisite', () => {
  it('SUPER_ADMIN picks a university first, which enables the programme select', async () => {
    render(<NewCourseForm isSuperAdmin />);

    // Initially the programme select is gated on institution selection.
    expect(await screen.findByText('Select institution first')).toBeInTheDocument();

    await waitFor(() => {
      expect(selectWithOption('Mulungushi University')).toBeInTheDocument();
    });
    fireEvent.change(selectWithOption('Mulungushi University'), {
      target: { value: 'uni-mulungushi' },
    });

    // Regression: programme select must enable and load programmes.
    await waitFor(() => {
      expect(screen.queryByText('Select institution first')).not.toBeInTheDocument();
    });
    await waitFor(() => {
      expect(selectWithOption('Bachelor of Commerce')).toBeInTheDocument();
    });
    const programmeSelect = selectWithOption('Bachelor of Commerce');
    expect(programmeSelect).not.toBeDisabled();
  });

  it('ADMIN stays locked: no institution picker, programme enabled immediately', async () => {
    render(
      <NewCourseForm
        isSuperAdmin={false}
        lockedInstitutionId="uni-mulungushi"
        lockedInstitutionName="MU"
      />,
    );

    expect(screen.queryByText('Select institution first')).not.toBeInTheDocument();
    await waitFor(() => {
      expect(selectWithOption('Bachelor of Commerce')).toBeInTheDocument();
    });
  });
});
