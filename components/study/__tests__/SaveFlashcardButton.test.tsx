import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SaveFlashcardButton } from '@/components/study/SaveFlashcardButton';

vi.mock('next/link', () => ({
  default: ({ children, href, ...props }: { children: React.ReactNode; href: string }) => (
    <a href={href} {...props}>{children}</a>
  ),
}));

describe('SaveFlashcardButton', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('posts flashcard payload to /api/flashcards and shows Saved state with review link', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ card: { id: 'fc1' } }), { status: 201 }),
    );

    render(
      <SaveFlashcardButton
        topic="Thermodynamics"
        front="State the first law of thermodynamics."
        back="Energy cannot be created or destroyed."
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: /Save as flashcard/i }));

    await waitFor(() => {
      expect(screen.getByText('Saved to Flashcards')).toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: /Review deck/i })).toHaveAttribute('href', '/student/flashcards');
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/flashcards',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          topic: 'Thermodynamics',
          front: 'State the first law of thermodynamics.',
          back: 'Energy cannot be created or destroyed.',
        }),
      }),
    );
  });

  it('shows inline error message when the API returns an error', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401 }),
    );

    render(<SaveFlashcardButton topic="Physics" front="F = ?" back="ma" />);
    fireEvent.click(screen.getByRole('button', { name: /Save as flashcard/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Unauthorized');
  });
});
