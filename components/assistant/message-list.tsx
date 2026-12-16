'use client';

// Message stream shared by widget and full-page modes. Assistant messages
// render as white cards with markdown; user messages as blue bubbles.
import { useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Paperclip } from 'lucide-react';
import { useAssistant, type AssistantMessage } from './assistant-context';
import { cn } from '@/lib/utils';

function MessageBubble({ message }: { message: AssistantMessage }) {
  if (message.role === 'user') {
    return (
      <div className="ml-auto max-w-[85%]">
        <div className="rounded-2xl rounded-br-md bg-primary px-4 py-2.5 text-sm text-white shadow-sm">
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
          {message.attachments && message.attachments.length > 0 ? (
            <div className="mt-2 space-y-1">
              {message.attachments.map((a, i) => (
                <p key={i} className="flex items-center gap-1.5 text-xs text-blue-50">
                  <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{a.name}</span>
                </p>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    );
  }

  return (
    <div className="mr-auto max-w-[92%]">
      <div
        className={cn(
          'rounded-2xl rounded-bl-md border px-4 py-2.5 text-sm shadow-sm',
          message.isError
            ? 'border-destructive/30 bg-red-50 text-destructive dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
            : 'border-slate-200/80 bg-white text-slate-800',
        )}
      >
        <div className="prose prose-sm max-w-none break-words prose-slate dark:prose-invert [&_p]:my-1 [&_ul]:my-1 [&_ol]:my-1">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{message.content}</ReactMarkdown>
        </div>
      </div>
    </div>
  );
}

export function MessageList({ hideGreeting = false }: { hideGreeting?: boolean }) {
  const { messages, loading } = useAssistant();
  const endRef = useRef<HTMLDivElement>(null);

  const visibleMessages = hideGreeting
    ? messages.filter((m) => m.id !== 'greeting')
    : messages;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [visibleMessages, loading]);

  return (
    <div className="flex flex-col gap-3 px-4 py-4">
      {visibleMessages.map((m) => (
        <MessageBubble key={m.id} message={m} />
      ))}
      {loading ? (
        <div className="mr-auto flex items-center gap-2 rounded-2xl rounded-bl-md border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
          <span className="flex gap-1" aria-hidden="true">
            <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400 [animation-delay:0ms]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400 [animation-delay:150ms]" />
            <span className="h-2 w-2 animate-bounce rounded-full bg-blue-400 [animation-delay:300ms]" />
          </span>
          <span className="text-xs text-muted-foreground">Assistant is typing…</span>
        </div>
      ) : null}
      <div ref={endRef} />
    </div>
  );
}
