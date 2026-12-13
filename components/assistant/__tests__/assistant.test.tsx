import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AssistantProvider } from '../assistant-context';
import { AssistantShell } from '../assistant-shell';
import { AssistantSidebarContent } from '../assistant-sidebar-content';
import { AssistantWidget } from '../assistant-widget';

const {
  pushMock,
  pathnameRef,
  createConversationMock,
  listConversationsMock,
  getConversationMock,
  deleteConversationMock,
} = vi.hoisted(() => ({
  pushMock: vi.fn(),
  pathnameRef: { current: '/assistant' },
  createConversationMock: vi.fn(async () => ({ id: 'c1234567890123456789ab' })),
  listConversationsMock: vi.fn(
    async (): Promise<Array<{ id: string; title: string; lastMessageAt: Date }>> => [],
  ),
  getConversationMock: vi.fn(async () => null),
  deleteConversationMock: vi.fn(async () => ({ success: true })),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, replace: vi.fn(), back: vi.fn(), refresh: vi.fn() }),
  usePathname: () => pathnameRef.current,
}));

vi.mock('@clerk/nextjs', () => ({
  useUser: () => ({
    user: { id: 'user_test', firstName: 'Test' },
    isSignedIn: true,
    isLoaded: true,
  }),
}));

vi.mock('@/lib/actions/chat', () => ({
  createConversation: createConversationMock,
  getConversation: getConversationMock,
  listConversations: listConversationsMock,
  deleteConversation: deleteConversationMock,
}));

const fetchMock = vi.fn();

function renderShell(variant: 'page' | 'widget', userRole = 'STUDENT') {
  return render(
    <AssistantProvider userFirstName="Test" userRole={userRole}>
      <AssistantShell variant={variant} userRole={userRole} />
    </AssistantProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  pathnameRef.current = '/assistant';
  localStorage.clear();
  window.HTMLElement.prototype.scrollIntoView = vi.fn();
  listConversationsMock.mockResolvedValue([]);
  getConversationMock.mockResolvedValue(null);
  fetchMock.mockResolvedValue({
    ok: true,
    json: async () => ({ content: 'Here are your courses.' }),
  });
  vi.stubGlobal('fetch', fetchMock);
});

describe('Assistant dual-mode shell & unified sidebar', () => {
  it('renders full-page workspace with no top banner, no duplicate inner aside, and no org panels', async () => {
    const { container } = renderShell('page');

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

    // Permanently removed header banner elements:
    expect(screen.queryByText('A+ Mentality Assistant')).not.toBeInTheDocument();
    expect(screen.queryByText(/Logged in/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Full-Page View/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Docked Widget View/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Docked Widget View' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Contact support' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Start a new conversation' }),
    ).not.toBeInTheDocument();

    // No duplicate inner <aside> inside AssistantShell (sidebar lives in DashboardSidebar)
    expect(container.querySelector('aside')).toBeNull();
    expect(screen.queryByText(/All Universities/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/All Organisations/i)).not.toBeInTheDocument();

    // Mobile-only top Back control remains available inside AssistantShell
    expect(screen.getByRole('button', { name: /^Back$/i })).toBeInTheDocument();
  });

  it('mobile Back inside AssistantShell returns to the role home workspace', async () => {
    renderShell('page', 'SUPER_ADMIN');
    await screen.findByText(/New conversation started/);

    fireEvent.click(screen.getByRole('button', { name: /^Back$/i }));
    expect(pushMock).toHaveBeenCalledWith('/admin');
  });

  it('AssistantSidebarContent renders Back, + New Chat, and RECENT CHATS and routes back cleanly', async () => {
    listConversationsMock.mockResolvedValueOnce([
      {
        id: 'c1234567890123456789ab',
        title: 'Calculus Exam Prep',
        lastMessageAt: new Date('2026-12-10T10:00:00Z'),
      },
      {
        id: 'c9876543210987654321zy',
        title: 'Physics Lab Notes',
        lastMessageAt: new Date('2026-12-09T10:00:00Z'),
      },
    ]);
    const onNavigate = vi.fn();

    render(
      <AssistantProvider userFirstName="Test" userRole="STUDENT">
        <AssistantSidebarContent userRole="STUDENT" onNavigate={onNavigate} />
      </AssistantProvider>,
    );

    expect(await screen.findByText('Calculus Exam Prep')).toBeInTheDocument();
    expect(screen.getByText('Physics Lab Notes')).toBeInTheDocument();
    expect(screen.getByText(/Recent Chats/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Back$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /New Chat/i })).toBeInTheDocument();
    expect(screen.queryByText(/All Universities/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/All Organisations/i)).not.toBeInTheDocument();

    // Delete conversation button works
    fireEvent.click(
      screen.getByRole('button', { name: 'Delete conversation Physics Lab Notes' }),
    );
    await waitFor(() =>
      expect(deleteConversationMock).toHaveBeenCalledWith('c9876543210987654321zy'),
    );

    // Back navigates to role home and notifies mobile drawer callback
    fireEvent.click(screen.getByRole('button', { name: /^Back$/i }));
    expect(onNavigate).toHaveBeenCalled();
    expect(pushMock).toHaveBeenCalledWith('/student');
  });

  it('AssistantSidebarContent supports collapsed icon-only mode and standalone fallback without AssistantProvider', () => {
    const { rerender } = render(
      <AssistantSidebarContent collapsed userRole="LECTURER" />,
    );

    expect(screen.getByRole('button', { name: 'Back' })).toHaveAttribute('title', 'Back');
    expect(screen.getByRole('button', { name: 'New Chat' })).toHaveAttribute('title', 'New Chat');
    expect(screen.queryByText(/Recent Chats/i)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Back' }));
    expect(pushMock).toHaveBeenCalledWith('/lecturer');

    rerender(<AssistantSidebarContent collapsed={false} userRole="TUTOR" />);
    expect(screen.getByText(/Recent Chats/i)).toBeInTheDocument();
    expect(screen.getByText(/No conversations yet/i)).toBeInTheDocument();
  });

  it('FloatingChatInput renders seamless borderless textarea inside pill container and handles Enter vs Shift+Enter', async () => {
    renderShell('page');
    await screen.findByText(/New conversation started/);

    const textarea = screen.getByPlaceholderText('Ask about your courses, assessments...');
    expect(textarea.className).toContain('border-0');
    expect(textarea.className).toContain('bg-transparent');
    expect(textarea.className).toContain('shadow-none');
    expect(textarea.className).toContain('outline-none');
    expect(textarea.className).toContain('focus:ring-0');
    expect(textarea.className).toContain('focus:border-0');

    const pillForm = textarea.closest('form');
    expect(pillForm?.className).toContain('rounded-3xl');
    expect(pillForm?.className).toContain('bg-white');
    expect(screen.getByRole('button', { name: 'Attach image or document' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send message' })).toBeInTheDocument();

    fireEvent.change(textarea, { target: { value: 'Hello there' } });
    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: true });
    expect(fetchMock).not.toHaveBeenCalled();

    fireEvent.keyDown(textarea, { key: 'Enter', shiftKey: false });
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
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

  it('AssistantWidget hides itself on /assistant and renders minimal expand/close controls off /assistant', async () => {
    pathnameRef.current = '/assistant';
    const { rerender } = render(
      <AssistantProvider userFirstName="Test" userRole="STUDENT">
        <AssistantWidget userRole="STUDENT" />
      </AssistantProvider>,
    );
    await waitFor(() => expect(createConversationMock).toHaveBeenCalled());
    expect(screen.queryByRole('button', { name: /Open AI assistant/i })).not.toBeInTheDocument();

    pathnameRef.current = '/student';
    rerender(
      <AssistantProvider userFirstName="Test" userRole="STUDENT">
        <AssistantWidget userRole="STUDENT" />
      </AssistantProvider>,
    );
    expect(screen.getByRole('button', { name: /Open AI assistant/i })).toBeInTheDocument();
  });

  it('widget mode shows minimal expand/close controls without banner clutter', async () => {
    renderShell('widget');
    await screen.findByText(/New conversation started/);
    expect(screen.getByRole('button', { name: 'Open full-page assistant' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close assistant' })).toBeInTheDocument();
    expect(screen.queryByText('A+ Mentality Assistant')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Docked Widget View' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Contact support' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Start a new conversation' }),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/Logged in/i)).not.toBeInTheDocument();
  });
});
