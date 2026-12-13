'use client';

// Shared AI Assistant state — one conversation state powering BOTH the
// floating widget and the full-page /assistant view, so switching modes
// keeps the current conversation intact. Mounted by role layouts (widget)
// and by the /assistant layout (page + widget). Conversations persist in
// the database via lib/actions/chat; the last active id is kept in
// localStorage (same key the previous widget used).
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useUser } from '@clerk/nextjs';
import { toast } from 'sonner';
import {
  createConversation,
  deleteConversation as deleteConversationAction,
  getConversation,
  listConversations,
} from '@/lib/actions/chat';

export interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
  attachments?: Array<{ name: string; url?: string }>;
}

export interface PendingAttachment {
  id: string;
  file: File;
  previewUrl?: string;
}

export interface ConversationSummary {
  id: string;
  title: string;
  lastMessageAt: string;
}

interface AssistantContextValue {
  firstName: string | null;
  userRole: string | null;
  isLoggedIn: boolean;
  initialized: boolean;
  messages: AssistantMessage[];
  input: string;
  setInput: (value: string) => void;
  loading: boolean;
  error: string | null;
  sendMessage: (text?: string) => Promise<void>;
  resetConversation: () => Promise<void>;
  open: boolean;
  setOpen: (open: boolean) => void;
  conversations: ConversationSummary[];
  activeConversationId: string | null;
  selectConversation: (id: string) => Promise<void>;
  removeConversation: (id: string) => Promise<void>;
  refreshConversations: () => Promise<void>;
  pendingAttachments: PendingAttachment[];
  addAttachments: (files: FileList | File[]) => void;
  removeAttachment: (id: string) => void;
}

const AssistantContext = createContext<AssistantContextValue | null>(null);

export function useAssistant(): AssistantContextValue {
  const ctx = useContext(AssistantContext);
  if (!ctx) throw new Error('useAssistant must be used within AssistantProvider');
  return ctx;
}

export function useOptionalAssistant(): AssistantContextValue | null {
  return useContext(AssistantContext);
}

const LAST_CONVO_KEY = 'ai:last-conversation-id';
const MAX_MESSAGE_LENGTH = 2000;
const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_BYTES = 50 * 1024 * 1024; // matches /api/upload limit
const CHAT_ATTACHMENT_TYPES = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
];

function isValidConvoId(id: string | null): boolean {
  if (!id) return false;
  return /^c[a-z0-9]{20,}$/.test(id);
}

export interface AssistantProviderProps {
  userFirstName?: string | null;
  userRole?: string | null;
  userInstitution?: string | null;
  initialConversationId?: string | null;
  children: ReactNode;
}

export function AssistantProvider({
  userFirstName: propFirstName,
  userRole: propUserRole,
  initialConversationId,
  children,
}: AssistantProviderProps) {
  const { user, isSignedIn, isLoaded } = useUser();
  const firstName = propFirstName ?? user?.firstName ?? null;
  const isLoggedIn = isLoaded && isSignedIn;

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(initialConversationId ?? null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [pendingAttachments, setPendingAttachments] = useState<PendingAttachment[]>([]);
  const [initialized, setInitialized] = useState(false);

  const abortControllerRef = useRef<AbortController | null>(null);

  const greeting = useCallback((): AssistantMessage => {
    if (!isLoggedIn) {
      return {
        id: 'greeting',
        role: 'assistant',
        content:
          '👋 Welcome to A+ Mentality! I can tell you about our platform. What would you like to know?',
      };
    }
    return {
      id: 'greeting',
      role: 'assistant',
      content: `Hi ${firstName ?? 'there'}! 👋 New conversation started. What can I help you with?`,
    };
  }, [firstName, isLoggedIn]);

  const refreshConversations = useCallback(async () => {
    if (!isLoggedIn) return;
    try {
      const list = await listConversations({ limit: 20 });
      setConversations(
        list.map((c) => ({
          id: c.id,
          title: c.title || 'New conversation',
          lastMessageAt: new Date(c.lastMessageAt).toISOString(),
        })),
      );
    } catch {
      // Recent-chats list is best-effort; never break the chat itself.
    }
  }, [isLoggedIn]);

  // ── Clear stale conversation when user changes (same guard the old widget used) ──
  useEffect(() => {
    if (!isLoaded) return;
    const lastUserId = localStorage.getItem('ai:user-id');
    const currentUserId = user?.id;
    if (lastUserId && currentUserId && lastUserId !== currentUserId) {
      localStorage.removeItem(LAST_CONVO_KEY);
      localStorage.removeItem('ai:user-id');
    }
    if (currentUserId) {
      localStorage.setItem('ai:user-id', currentUserId);
    }
  }, [isLoaded, user?.id]);

  // ── Initialize: restore last conversation or create a fresh one ──
  useEffect(() => {
    if (!isLoaded) return;

    const isLoggedInNow = isLoaded && isSignedIn;

    if (!isLoggedInNow) {
      // Public mode: greeting only (syncing Clerk auth state into local
      // state on load — legitimate external-system sync for this effect).
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setMessages([greeting()]);
      setInitialized(true);
      return;
    }

    let cancelled = false;

    async function init() {
      try {
        let convoId = localStorage.getItem(LAST_CONVO_KEY);
        if (convoId && !isValidConvoId(convoId)) {
          localStorage.removeItem(LAST_CONVO_KEY);
          convoId = null;
        }

        if (convoId) {
          const convo = await getConversation(convoId);
          if (cancelled) return;
          if (!convo) {
            localStorage.removeItem(LAST_CONVO_KEY);
            convoId = null;
          } else {
            setConversationId(convoId);
            setMessages(
              convo.messages.length === 0
                ? [greeting()]
                : convo.messages.map((m) => ({
                    id: m.id,
                    role: m.role as 'user' | 'assistant',
                    content: m.content,
                    isError: m.isError,
                  })),
            );
            setInitialized(true);
            void refreshConversations();
            return;
          }
        }

        if (!convoId && !cancelled) {
          try {
            const fresh = await createConversation({ mode: 'LOGGED_IN' });
            if (cancelled) return;
            setConversationId(fresh.id);
            localStorage.setItem(LAST_CONVO_KEY, fresh.id);
            setMessages([greeting()]);
          } catch (err) {
            console.error('[ai] Failed to create conversation:', err);
            setMessages([greeting()]);
          }
        }
      } catch (err) {
        if (cancelled) return;
        console.error('[ai] Init error:', err);
        setMessages([
          { id: 'greeting', role: 'assistant', content: `Hi ${firstName ?? 'there'}! 👋` },
        ]);
      } finally {
        if (!cancelled) setInitialized(true);
      }
    }

    void init();
    void refreshConversations();

    return () => {
      cancelled = true;
    };
    // Re-running on firstName/isLoggedIn caused loops in the previous widget.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isLoaded]);

  // ── Attachments ──
  const addAttachments = useCallback((files: FileList | File[]) => {
    setPendingAttachments((prev) => {
      const next = [...prev];
      for (const file of Array.from(files)) {
        if (next.length >= MAX_ATTACHMENTS) {
          toast.error(`You can attach up to ${MAX_ATTACHMENTS} files per message.`);
          break;
        }
        if (!CHAT_ATTACHMENT_TYPES.includes(file.type)) {
          toast.error(`"${file.name}" is not a supported file type. Images and PDFs only.`);
          continue;
        }
        if (file.size > MAX_ATTACHMENT_BYTES) {
          toast.error(`"${file.name}" is larger than 50 MB.`);
          continue;
        }
        next.push({
          id: crypto.randomUUID(),
          file,
          previewUrl: file.type.startsWith('image/') ? URL.createObjectURL(file) : undefined,
        });
      }
      return next;
    });
  }, []);

  const removeAttachment = useCallback((id: string) => {
    setPendingAttachments((prev) => {
      const found = prev.find((a) => a.id === id);
      if (found?.previewUrl) URL.revokeObjectURL(found.previewUrl);
      return prev.filter((a) => a.id !== id);
    });
  }, []);

  const clearAttachments = useCallback(() => {
    setPendingAttachments((prev) => {
      for (const a of prev) if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
      return [];
    });
  }, []);

  useEffect(() => {
    return () => {
      // Revoke any remaining preview object URLs on unmount.
      setPendingAttachments((prev) => {
        for (const a of prev) if (a.previewUrl) URL.revokeObjectURL(a.previewUrl);
        return prev;
      });
    };
  }, []);

  const uploadAttachment = useCallback(async (attachment: PendingAttachment) => {
    const formData = new FormData();
    formData.append('file', attachment.file);
    formData.append('folder', 'chat-attachments');
    const res = await fetch('/api/upload', { method: 'POST', body: formData });
    if (!res.ok) throw new Error(`Upload failed for ${attachment.file.name}`);
    const data = (await res.json()) as { url?: string };
    if (!data.url) throw new Error(`Upload failed for ${attachment.file.name}`);
    return { name: attachment.file.name, url: data.url };
  }, []);

  // ── Send ──
  const sendMessage = useCallback(
    async (text?: string) => {
      const content = (text ?? input).trim();
      const attachments = pendingAttachments;
      if ((!content && attachments.length === 0) || loading) return;
      if (content.length > MAX_MESSAGE_LENGTH) {
        setError('Message too long');
        toast.error('Message too long (max 2000 characters).');
        return;
      }

      setError(null);

      // Upload attachments first (URLs are referenced in the message text;
      // /api/ai/chat is text-only and caps bodies at 100KB).
      const uploaded: Array<{ name: string; url?: string }> = [];
      for (const attachment of attachments) {
        try {
          uploaded.push(await uploadAttachment(attachment));
        } catch {
          toast.error(`Could not upload "${attachment.file.name}".`);
          uploaded.push({ name: attachment.file.name });
        }
      }

      const displayContent =
        content || 'Please review the attached file(s).';
      const apiContent =
        uploaded.length > 0
          ? `${displayContent}\n\nAttached files:\n${uploaded
              .map((a) => `- ${a.name}${a.url ? ` (${a.url})` : ''}`)
              .join('\n')}`
          : displayContent;

      const userMsg: AssistantMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: displayContent,
        attachments: uploaded.length > 0 ? uploaded : undefined,
      };

      const historyForApi = [...messages, { ...userMsg, content: apiContent }]
        .filter((m) => m.id !== 'greeting')
        .map((m) => ({ role: m.role, content: m.content }));

      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      clearAttachments();
      setLoading(true);

      abortControllerRef.current?.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;

      try {
        let convoId = conversationId;
        if (isLoggedIn && !convoId) {
          const convo = await createConversation({ mode: 'LOGGED_IN' });
          convoId = convo.id;
          setConversationId(convoId);
          localStorage.setItem(LAST_CONVO_KEY, convoId);
        }

        let lastError: unknown = null;
        for (let attempt = 0; attempt < 3; attempt++) {
          if (attempt > 0) await new Promise((r) => setTimeout(r, 1500));
          try {
            const res = await fetch('/api/ai/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ messages: historyForApi, conversationId: convoId }),
              signal: controller.signal,
            });
            if (!res.ok) {
              const body = (await res.json().catch(() => ({}))) as { error?: string };
              throw new Error(body.error ?? `HTTP ${res.status}`);
            }
            const data = (await res.json()) as { content?: string };
            if (!data.content) throw new Error('Empty response');

            setMessages((prev) => [
              ...prev,
              { id: crypto.randomUUID(), role: 'assistant', content: data.content as string },
            ]);
            lastError = null;
            break;
          } catch (err) {
            if (err instanceof Error && err.name === 'AbortError') return;
            lastError = err;
          }
        }

        if (lastError) {
          setMessages((prev) => [
            ...prev,
            {
              id: crypto.randomUUID(),
              role: 'assistant',
              content:
                "Sorry, I couldn't reach the server. Please check your connection and try again.",
              isError: true,
            },
          ]);
          setError('Connection failed. Please try again.');
        }
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') return;
        setMessages((prev) => [
          ...prev,
          {
            id: crypto.randomUUID(),
            role: 'assistant',
            content:
              "Sorry, I couldn't reach the server. Please check your connection and try again.",
            isError: true,
          },
        ]);
        setError('Connection failed. Please try again.');
      } finally {
        setLoading(false);
        void refreshConversations();
      }
    },
    [
      input,
      loading,
      messages,
      conversationId,
      isLoggedIn,
      pendingAttachments,
      uploadAttachment,
      clearAttachments,
      refreshConversations,
    ],
  );

  // ── New conversation / reset ──
  const resetConversation = useCallback(async () => {
    if (loading) return;
    abortControllerRef.current?.abort();
    clearAttachments();
    setError(null);
    setInput('');

    if (isLoggedIn) {
      try {
        const convo = await createConversation({ mode: 'LOGGED_IN' });
        setConversationId(convo.id);
        localStorage.setItem(LAST_CONVO_KEY, convo.id);
        setMessages([greeting()]);
        toast.success('New conversation started');
        void refreshConversations();
      } catch {
        toast.error('Could not start a new conversation');
      }
    } else {
      setMessages([greeting()]);
    }
  }, [loading, isLoggedIn, greeting, clearAttachments, refreshConversations]);

  const selectConversation = useCallback(
    async (id: string) => {
      if (loading || id === conversationId) return;
      abortControllerRef.current?.abort();
      try {
        const convo = await getConversation(id);
        if (!convo) {
          toast.error('That conversation no longer exists.');
          void refreshConversations();
          return;
        }
        setConversationId(id);
        localStorage.setItem(LAST_CONVO_KEY, id);
        setError(null);
        setMessages(
          convo.messages.length === 0
            ? [greeting()]
            : convo.messages.map((m) => ({
                id: m.id,
                role: m.role as 'user' | 'assistant',
                content: m.content,
                isError: m.isError,
              })),
        );
      } catch {
        toast.error('Could not load that conversation.');
      }
    },
    [loading, conversationId, greeting, refreshConversations],
  );

  const removeConversation = useCallback(
    async (id: string) => {
      try {
        await deleteConversationAction(id);
        if (id === conversationId) {
          await resetConversation();
        }
        void refreshConversations();
      } catch {
        toast.error('Could not delete that conversation.');
      }
    },
    [conversationId, resetConversation, refreshConversations],
  );

  const value: AssistantContextValue = {
    firstName,
    userRole: propUserRole ?? null,
    isLoggedIn,
    initialized,
    messages,
    input,
    setInput,
    loading,
    error,
    sendMessage,
    resetConversation,
    open,
    setOpen,
    conversations,
    activeConversationId: conversationId,
    selectConversation,
    removeConversation,
    refreshConversations,
    pendingAttachments,
    addAttachments,
    removeAttachment,
  };

  return <AssistantContext.Provider value={value}>{children}</AssistantContext.Provider>;
}
