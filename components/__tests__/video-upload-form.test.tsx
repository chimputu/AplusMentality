import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import VideoUploadForm from '@/components/VideoUploadForm';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));

const fetchMock = vi.fn(async (url: string) => {
  const u = String(url);
  const json = async (): Promise<unknown> => {
    if (u.startsWith('/api/users/me')) {
      return { user: { role: 'SUPER_ADMIN', institutionId: null } };
    }
    if (u.startsWith('/api/admin/universities')) {
      return {
        data: [
          {
            id: 'uni-mulungushi',
            name: 'Mulungushi University',
            code: 'MU',
            academicSystem: 'SEMESTERLY',
          },
        ],
      };
    }
    if (u.startsWith('/api/admin/programmes')) {
      return [{ id: 'prog-bcom', name: 'Bachelor of Commerce', shortName: 'BCom' }];
    }
    if (u.startsWith('/api/courses?')) {
      return { data: [{ id: 'course-bam101', code: 'BAM101', title: 'Intro to Business' }] };
    }
    return {};
  };
  return { ok: true, json };
});

function selectWithOption(text: string): HTMLSelectElement {
  const select = [...document.querySelectorAll('select')].find((s) =>
    [...s.options].some((o) => o.textContent?.includes(text)),
  );
  if (!select) throw new Error(`No select with option containing "${text}"`);
  return select as HTMLSelectElement;
}

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
});

describe('VideoUploadForm CourseSelect prerequisite wiring', () => {
  it('enables the course dropdown after university and programme are selected', async () => {
    render(<VideoUploadForm />);

    // Switch to "Attach to existing" course mode.
    fireEvent.click(screen.getByText('Attach to existing'));

    // Before any academic scope is chosen, CourseSelect shows its prerequisite state.
    expect(await screen.findByText('Select programme first')).toBeInTheDocument();

    // Select the university (options load via role check + universities fetch),
    // then the programme surfaced for it.
    await waitFor(() => {
      expect(selectWithOption('Mulungushi University')).toBeInTheDocument();
    });
    fireEvent.change(selectWithOption('Mulungushi University'), {
      target: { value: 'uni-mulungushi' },
    });
    await waitFor(() => {
      expect(selectWithOption('BCom')).toBeInTheDocument();
    });
    const programmeSelect = selectWithOption('BCom');
    await waitFor(() => expect(programmeSelect).not.toBeDisabled());
    fireEvent.change(programmeSelect, { target: { value: 'prog-bcom' } });

    // Regression: the course dropdown must now enable and list the course,
    // instead of staying permanently on "Select programme first".
    await waitFor(() => {
      expect(screen.queryByText('Select programme first')).not.toBeInTheDocument();
    });
    const courseSelect = selectWithOption('BAM101');
    expect(courseSelect).not.toBeDisabled();
    expect([...courseSelect.options].some((o) => o.value === 'course-bam101')).toBe(true);
  });
});
