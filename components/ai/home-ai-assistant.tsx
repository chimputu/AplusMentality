'use client';
import { Button } from '@/components/ui/button';

// Home-page AI Assistant — blue message-style floating widget
// Reuses the same chat API as AIAssistant but with a distinct blue-500 message icon design
import { useState, useRef, useEffect } from 'react';
import { useUser } from '@clerk/nextjs';
import {
  Send, X, MessageCircle, Loader2,
} from 'lucide-react';
import { createConversation, getConversation } from '@/lib/actions/chat';
import { toast } from 'sonner';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { ClientPortal } from '@/components/ui/portal';

interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  isError?: boolean;
}

const LAST_CONVO_KEY = 'ai:last-conversation-id';

function isValidConvoId(id: string | null): boolean {
  if (!id) return false;
  return /^c[a-z0-9]{20,}$/.test(id);
}

const PUBLIC_SUGGESTIONS = [
  'What is A+ Mentality?',
  'Which universities are supported?',
  'How do I sign up?',
  'Is it free?',
];

export function HomeAIAssistant() {
  const { user, isSignedIn, isLoaded } = useUser();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [conversationId, setConversationId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  const isLoggedIn = isLoaded && isSignedIn;

  // Clear stale conversation when user changes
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

  // Initialize: fetch or create conversation
  useEffect(() => {
    if (!isLoaded) return;
    const isLoggedInNow = isLoaded && isSignedIn;

    // Restore last conversation from localStorage (logged-in users only)
    if (isLoggedInNow) {
      const saved = localStorage.getItem(LAST_CONVO_KEY);
      if (saved && isValidConvoId(saved)) {
        setConversationId(saved);
        // Load history
        (async () => {
          try {
            const convo = await getConversation(saved);
            if (convo && convo.messages && convo.messages.length) {
              const msgs: Message[] = convo.messages.map((m: any) => ({
                id: m.id,
                role: m.role,
                content: m.content,
              }));
              setMessages(msgs);
            }
          } catch {
            // Silently fail — will create new conversation on next send
          }
        })();
      }
    }

    // Send greeting
    const name = user?.firstName ?? '';
    const greeting = isLoggedInNow && name
      ? `Hi ${name}! 👋 I'm the A+ Mentality assistant. How can I help you today?`
      : "Hi there! 👋 I'm the A+ Mentality assistant. Ask me anything about our platform.";
    setMessages([{ id: 'greeting', role: 'assistant', content: greeting }]);
  }, [isLoaded, isSignedIn, user?.firstName]);

  const handleSend = async (suggestion?: string) => {
    const text = suggestion ?? input.trim();
    if (!text || loading) return;

    abortControllerRef.current?.abort();
    abortControllerRef.current = new AbortController();

    const userMsg: Message = { id: Date.now().toString(), role: 'user', content: text };
    setMessages((prev) => [...prev, userMsg]);
    setInput('');
    setLoading(true);
    setError(null);

    try {
      let convoId = conversationId;

      // Create conversation if needed (logged-in users only)
      if (isLoggedIn) {
        if (!convoId || !isValidConvoId(convoId)) {
          const result = await createConversation({ title: text.slice(0, 100) });
          if (result && result.id) {
            convoId = result.id;
            setConversationId(convoId);
            localStorage.setItem(LAST_CONVO_KEY, convoId);
          }
        }
      }

      // Send message via API (works for both anonymous and logged-in users)
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          conversationId: convoId,
        }),
        signal: abortControllerRef.current?.signal,
      });

      if (!res.ok) throw new Error(`API error ${res.status}`);

      const reader = res.body?.getReader();
      if (!reader) throw new Error('No response body');

      const decoder = new TextDecoder();
      let assistantContent = '';

      const assistantMsg: Message = {
        id: (Date.now() + 1).toString(),
        role: 'assistant',
        content: '',
      };
      setMessages((prev) => [...prev, assistantMsg]);

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        const chunk = decoder.decode(value, { stream: true });
        assistantContent += chunk;
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsg.id ? { ...m, content: assistantContent } : m))
        );
      }

      // Save to DB (logged-in users only)
      if (isLoggedIn && convoId) {
        await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: assistantContent,
            conversationId: convoId,
            role: 'assistant',
          }),
        }).catch(() => {});
      }
    } catch (err: any) {
      if (err.name === 'AbortError') return;
      const errMsg = err.message ?? 'Something went wrong';
      setError(errMsg);
      toast.error('Failed to get response');
    } finally {
      setLoading(false);
    }
  };

  // Auto-scroll
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Focus input on open
  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  }, [open]);

  return (
    <>
      {/* Floating button — blue-500 message icon */}
      <button
        onClick={() => setOpen(!open)}
        className="fixed bottom-20 right-6 z-50 w-14 h-14 rounded-full bg-primary text-white shadow-lg flex items-center justify-center hover:bg-primary transition active:scale-95 md:bottom-6"
        aria-label="Open AI assistant"
        title="A+ AI Assistant"
      >
        {open ? (
          <X className="w-6 h-6" />
        ) : (
          <MessageCircle className="w-6 h-6" />
        )}
      </button>

      {/* Chat panel — portaled & solid-backed (no blur over large scrolling messages area for 60fps & WCAG AA contrast) */}
      {open && (
        <ClientPortal>
          {/* Backdrop for mobile */}
          <div
            className="fixed inset-0 bg-black/40 z-[9998] md:hidden"
            onClick={() => setOpen(false)}
          />

          <div
            role="dialog"
            aria-label="AI Assistant"
            className="fixed z-50 flex flex-col bottom-20 right-0 left-0 md:right-6 md:left-auto md:bottom-24 md:w-96 md:h-[500px] h-[calc(100dvh-180px)] rounded-t-2xl md:rounded-2xl bg-card text-foreground border border-border shadow-2xl overflow-hidden"
          >
            {/* Minimal widget header */}
            <div className="px-4 py-2.5 border-b border-slate-200 bg-white text-slate-900 rounded-t-2xl md:rounded-t-xl flex items-center justify-between flex-shrink-0">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-primary-light text-primary">
                  <MessageCircle className="w-4 h-4" />
                </span>
                <span className="text-xs font-semibold text-slate-800">AI Assistant</span>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground hover:bg-slate-100 hover:text-slate-900 transition"
                aria-label="Close chat"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Messages area */}
            <div className="flex-1 overflow-y-auto overscroll-contain p-4 pb-6 space-y-3 min-h-0">
              {messages.map((m, i) => (
                <div
                  key={i}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] md:max-w-[80%] rounded-lg px-3 py-2 text-sm break-words ${
                      m.role === 'user'
                        ? 'bg-primary text-white'
                        : m.isError
                          ? 'bg-red-50 dark:bg-destructive/10 text-red-700 dark:text-red-300 border border-destructive/30 dark:border-destructive/30'
                          : 'bg-muted text-foreground'
                    }`}
                  >
                    {m.role === 'assistant' ? (
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          h1: ({ children }) => <strong>{children}</strong>,
                          h2: ({ children }) => <strong>{children}</strong>,
                          h3: ({ children }) => <strong>{children}</strong>,
                          h4: ({ children }) => <strong>{children}</strong>,
                          ul: ({ children }) => <ul className="list-disc pl-5 space-y-1">{children}</ul>,
                          ol: ({ children }) => <ol className="list-decimal pl-5 space-y-1">{children}</ol>,
                          p: ({ children }) => <p className="mb-2 last:mb-0">{children}</p>,
                          strong: ({ children }) => <strong className="font-semibold">{children}</strong>,
                        }}
                      >
                        {m.content}
                      </ReactMarkdown>
                    ) : (
                      m.content
                    )}
                  </div>
                </div>
              ))}

              {/* Suggestion chips — blue style */}
              {messages.length <= 1 && (
                <div className="flex flex-wrap gap-2 mt-2">
                  {PUBLIC_SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      onClick={() => handleSend(s)}
                      disabled={loading}
                      className="text-xs px-3 py-1.5 rounded-full border-2 border-primary text-primary hover:bg-primary-light dark:hover:bg-blue-900/20 transition disabled:opacity-50 font-medium"
                    >
                      {s}
                    </button>
                  ))}
                </div>
              )}

              {loading && (
                <div className="flex justify-start">
                  <div className="bg-muted rounded-lg px-3 py-2 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin text-muted-foreground" />
                    <span className="text-xs text-muted-foreground">Thinking...</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="flex justify-center">
                  <div className="text-xs text-destructive bg-destructive/10 px-3 py-1.5 rounded-lg flex items-center gap-1">
                    <X className="w-3 h-3" />
                    {error}
                    <Button variant="ghost" className="ml-1" onClick={() => setError(null)}>
                      Dismiss
                    </Button>
                  </div>
                </div>
              )}

              <div ref={messagesEndRef} />
            </div>

            {/* Input area — seamless pill: borderless input inside the outer
                rounded container, blue circular send button on the right. */}
            <div className="flex-shrink-0 border-t border-slate-200 bg-white px-3 pt-3 pb-safe dark:border-slate-800 dark:bg-slate-950">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSend();
                }}
                className="flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 shadow-sm transition focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 dark:border-slate-700 dark:bg-slate-900"
              >
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Ask about features…"
                  disabled={loading}
                  aria-label="Message AI Assistant"
                  className="min-h-[24px] w-full min-w-0 flex-1 appearance-none border-0 bg-transparent px-1 py-1.5 text-sm leading-5 text-slate-900 shadow-none ring-0 outline-none placeholder:text-muted-foreground focus:border-0 focus:bg-transparent focus:shadow-none focus:ring-0 focus:outline-none focus-visible:border-0 focus-visible:ring-0 focus-visible:outline-none disabled:opacity-50 dark:text-slate-100"
                />
                <button
                  type="submit"
                  disabled={loading || !input.trim()}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-blue-400 disabled:opacity-45 active:scale-95"
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" aria-hidden="true" />
                </button>
              </form>
            </div>
          </div>
        </ClientPortal>
      )}

      <style>{`
        .pb-safe {
          padding-bottom: env(safe-area-inset-bottom, 0.75rem);
        }
      `}</style>
    </>
  );
}
