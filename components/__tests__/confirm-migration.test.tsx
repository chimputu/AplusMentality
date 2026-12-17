import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import DeleteButton from '@/components/DeleteButton';
import QuizSubmitButton from '@/components/QuizSubmitButton';
import DeleteBannerButton from '@/app/(dashboard)/admin/banners/DeleteBannerButton';
import DeleteQuestionButton from '@/app/(dashboard)/admin/questions/DeleteQuestionButton';
import { deleteBanner } from '@/lib/actions/banner';
import { deleteQuestion } from '@/lib/actions/questions';

// UI-008 regression coverage: migrated components must open the shared
// ConfirmModal and only run their action after an explicit confirm —
// never on the trigger click, and never via a native confirm().

const refreshMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: refreshMock }),
}));

vi.mock('sonner', () => ({
  toast: { error: vi.fn(), success: vi.fn() },
}));

vi.mock('@/lib/actions/banner', () => ({
  deleteBanner: vi.fn(),
}));

vi.mock('@/lib/actions/questions', () => ({
  deleteQuestion: vi.fn(),
}));

const fetchMock = vi.fn(async () => ({ ok: true, json: async () => ({}) }));

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubGlobal('fetch', fetchMock);
});

describe('DeleteButton (UI-008)', () => {
  it('opens ConfirmModal without deleting; confirm calls the DELETE', async () => {
    render(<DeleteButton apiUrl="/api/things/1" itemName="Thing" />);

    fireEvent.click(screen.getByTitle('Delete'));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/delete "Thing"/i)).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith('/api/things/1', { method: 'DELETE' }),
    );
    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
  });

  it('cancel closes the modal without deleting', async () => {
    render(<DeleteButton apiUrl="/api/things/1" itemName="Thing" />);

    fireEvent.click(screen.getByTitle('Delete'));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(fetchMock).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});

describe('QuizSubmitButton (UI-008)', () => {
  it('confirms before submitting', async () => {
    render(<QuizSubmitButton quizId="q1" formUrl="" isGoogleForm />);

    fireEvent.click(screen.getByRole('button', { name: /i have completed the quiz/i }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Submit' }));

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        '/api/quizzes/q1/submit',
        expect.objectContaining({ method: 'POST' }),
      ),
    );
  });
});

describe('DeleteQuestionButton (UI-008)', () => {
  it('calls the deleteQuestion server action only after confirm', async () => {
    vi.mocked(deleteQuestion).mockResolvedValue({ success: true });
    render(<DeleteQuestionButton questionId="qq1" />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete question' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(deleteQuestion).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(deleteQuestion).toHaveBeenCalledWith('qq1'));
    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
  });
});

describe('DeleteBannerButton (UI-008)', () => {
  it('calls the deleteBanner server action only after confirm', async () => {
    vi.mocked(deleteBanner).mockResolvedValue({ success: true });
    render(<DeleteBannerButton bannerId="b1" />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete banner' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(deleteBanner).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Delete' }));

    await waitFor(() => expect(deleteBanner).toHaveBeenCalledWith('b1'));
    await waitFor(() => expect(refreshMock).toHaveBeenCalled());
  });

  it('cancel does not call the server action', async () => {
    render(<DeleteBannerButton bannerId="b1" />);

    fireEvent.click(screen.getByRole('button', { name: 'Delete banner' }));
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Cancel' }));

    expect(deleteBanner).not.toHaveBeenCalled();
  });
});
