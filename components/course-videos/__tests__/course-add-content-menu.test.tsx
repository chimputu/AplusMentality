import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CourseAddContentMenu } from '../course-add-content-menu';

const { refreshMock, toastSuccessMock, toastErrorMock } = vi.hoisted(() => ({
  refreshMock: vi.fn(),
  toastSuccessMock: vi.fn(),
  toastErrorMock: vi.fn(),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ refresh: refreshMock, push: vi.fn() }),
}));

vi.mock('sonner', () => ({
  toast: { success: toastSuccessMock, error: toastErrorMock },
}));

const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
  void init;
  const u = String(url);
  if (u === '/api/videos') {
    return { ok: true, json: async () => ({ id: 'video-1' }) };
  }
  if (u === '/api/lessons') {
    return { ok: true, json: async () => ({ id: 'lesson-1' }) };
  }
  return { ok: true, json: async () => ({}) };
});

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
});

describe('CourseAddContentMenu Upload / Add Video', () => {
  it('posts a YouTube video with parsed duration and attaches it to the chosen module', async () => {
    render(
      <CourseAddContentMenu
        courseId="course-1"
        programmeId="prog-1"
        institutionId="uni-1"
        year={1}
        period="1"
        modules={[{ id: 'mod-1', title: 'Module 1' }]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Add Content/i }));
    fireEvent.click(screen.getByRole('menuitem', { name: /Upload \/ Add Video/i }));

    expect(screen.getByLabelText(/Title/i)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Title/i), {
      target: { value: 'Lecture 1 — Intro' },
    });

    fireEvent.click(screen.getByRole('tab', { name: 'YouTube URL' }));
    fireEvent.change(screen.getByLabelText(/YouTube URL/i), {
      target: { value: 'https://www.youtube.com/watch?v=abc123' },
    });

    fireEvent.change(screen.getByLabelText(/Module/i), { target: { value: 'mod-1' } });
    fireEvent.change(screen.getByLabelText(/Duration/i), { target: { value: '12:34' } });

    fireEvent.click(screen.getByRole('button', { name: 'Add Video' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/videos', expect.anything()));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/lessons', expect.anything()));
    expect(toastSuccessMock).toHaveBeenCalled();

    const videosCall = fetchMock.mock.calls.find(([url]) => String(url) === '/api/videos');
    const formData = videosCall?.[1]?.body as FormData;
    expect(formData.get('title')).toBe('Lecture 1 — Intro');
    expect(formData.get('source')).toBe('youtube');
    expect(formData.get('youtubeUrl')).toBe('https://www.youtube.com/watch?v=abc123');
    expect(formData.get('courseId')).toBe('course-1');
    expect(formData.get('programmeId')).toBe('prog-1');
    expect(formData.get('duration')).toBe('754');

    const lessonsCall = fetchMock.mock.calls.find(([url]) => String(url) === '/api/lessons');
    expect(JSON.parse(lessonsCall?.[1]?.body as string)).toMatchObject({
      moduleId: 'mod-1',
      videoId: 'video-1',
    });
  });
});
