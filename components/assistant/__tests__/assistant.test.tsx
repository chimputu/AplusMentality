import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssistantProvider } from '../assistant-context';
import { AssistantShell } from '../assistant-shell';

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/assistant',
}));

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({
    user: { id: 'user_test', firstName: 'Test' },
    isSignedIn: true,
    isLoaded: true,
  }),
}));

vi.mock('@/lib/actions/chat', () => ({
  createConversation: vi.fn(async () => ({ id: 'c1234567890123456789ab' })),
  getConversation: vi.fn(async () => null),
  listConversations: vi.fn(async () => []),
  deleteConversation: vi.fn(async () => ({ success: true })),
}));

const fetchMock = vi.fn();

function renderShell(variant: 'page' | 'widget') {
  return render(
    <AssistantProvider userFirstName="Test" userRole="STUDENT">
      <AssistantShell variant={variant} userRole="STUDENT" />
    </AssistantProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ content: 'Here are your courses.' }),
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('Assistant dual-mode shell', () => {
  it('shows welcome bubble and the 4 quick actions in page mode', async () => {
    renderShell('page');

    expect(await screen.findByText(/New conversation started/)).toBeInTheDocument();
    expect(screen.getByText(/quick actions/i)).toBeInTheDocument();
    for (const title of [
      'Show my courses',
      "What's due soon?",
      'Explore other universities',
      'Take an assessment',
    ]) {
      expect(screen.getByText(title)).toBeInTheDocument();
    }
    // No header banner in the full-page view: no title/subtitle, no
    // Full-Page/Docked mode toggle, no mail or refresh buttons.
    expect(screen.queryByText('A+ Mentality Assistant')).not.toBeInTheDocument();
    expect(screen.queryByText(/Logged in/)).not.toBeInTheDocument();
    expect(screen.queryByText(/Full-Page View/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Docked Widget View' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Contact support' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Start a new conversation' }),
    ).not.toBeInTheDocument();
    // Sidebar keeps its focus: Back, New Chat, Recent Chats (no org scope).
    expect(screen.getAllByRole('button', { name: /^Back$/i }).length).toBeGreaterThan(0);
    expect(screen.getByRole('button', { name: /New Chat/i })).toBeInTheDocument();
    expect(screen.getByText(/Recent Chats/i)).toBeInTheDocument();
    expect(screen.queryByText(/All Universities/)).not.toBeInTheDocument();
  });

  it('Back returns to the role home workspace', async () => {
    renderShell('page');
    await screen.findByText(/New conversation started/);

    fireEvent.click(screen.getAllByRole('button', { name: /^Back$/i })[0]);
    expect(pushMock).toHaveBeenCalledWith('/student');
  });

  it('quick action sends its prompt to /api/ai/chat', async () => {
    renderShell('page');
    await screen.findByText(/New conversation started/);

    fireEvent.click(screen.getByText('Show my courses'));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const body = JSON.parse(init.body as string) as { messages: Array<{ content: string }> };
    expect(body.messages.at(-1)?.content).toBe('Show my courses');
    expect(await screen.findByText('Here are your courses.')).toBeInTheDocument();
  });

  it('Enter sends, Shift+Enter does not', async () => {
    renderShell('page');
    await screen.findByText(/New conversation started/);

    const textarea = screen.getByPlaceholderText(/Ask about your courses/);
    fireEvent.change(textarea, { target: { value: 'Hello there' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
  });

  it('widget mode shows expand button instead of mode switcher', async () => {
    renderShell('widget');
    await screen.findByText(/New conversation started/);
    expect(screen.getByRole('button', { name: 'Open full-page assistant' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Docked Widget View' })).not.toBeInTheDocument();
    // Slim widget header: no mail/refresh/subtitle controls either.
    expect(screen.queryByRole('button', { name: 'Contact support' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Start a new conversation' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Logged in/)).not.toBeInTheDocument();
  });
});
