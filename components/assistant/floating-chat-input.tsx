'use client';

// Floating pill input bar shared by widget and full-page modes: attach (+),
// auto-resizing textarea, voice input (Web Speech API, feature-detected),
// and a circular send button. Enter submits (form onSubmit + enterKeyHint
// for mobile keyboards); Shift+Enter inserts a newline.
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Mic, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import { useAssistant } from './assistant-context';
import { cn } from '@/lib/utils';

interface SpeechRecognitionAlternative {
  transcript: string;
}
interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternative;
  isFinal?: boolean;
}
interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}
interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function FloatingChatInput({ autoFocus = false }: { autoFocus?: boolean }) {
  const {
    input,
    setInput,
    sendMessage,
    loading,
    pendingAttachments,
    addAttachments,
    removeAttachment,
  } = useAssistant();

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  // Server snapshot is false (no window); the client snapshot swaps in
  // after hydration. A useState initializer would run on the server too
  // and produce a type="button" vs type="submit" hydration mismatch.
  const voiceSupported = useSyncExternalStore(
    () => () => undefined,
    () => getSpeechRecognitionCtor() !== null,
    () => false,
  );
  const [recording, setRecording] = useState(false);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      recognitionRef.current = null;
    };
  }, []);

  // Auto-resize the textarea with its content.
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 160)}px`;
  }, [input]);

  const toggleVoice = () => {
    if (recording) {
      recognitionRef.current?.stop();
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      toast.error('Voice input is not supported in this browser.');
      return;
    }
    const recognition = new Ctor();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) setInput((input ? `${input} ` : '') + transcript);
    };
    recognition.onerror = () => setRecording(false);
    recognition.onend = () => setRecording(false);
    recognitionRef.current = recognition;
    try {
      recognition.start();
      setRecording(true);
    } catch {
      setRecording(false);
      toast.error('Could not start voice input. Check microphone permissions.');
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (recording) recognitionRef.current?.stop();
    void sendMessage();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (recording) recognitionRef.current?.stop();
      void sendMessage();
    }
  };

  const canSend = !loading && (input.trim().length > 0 || pendingAttachments.length > 0);

  return (
    <div className="px-4 pt-2 pb-3">
      {pendingAttachments.length > 0 ? (
        <div className="mb-2 flex flex-wrap gap-2">
          {pendingAttachments.map((a) => (
            <span
              key={a.id}
              className="flex max-w-[220px] items-center gap-2 rounded-full border border-slate-200 bg-white py-1 pr-1.5 pl-2 text-xs text-foreground shadow-sm dark:border-border dark:bg-card"
            >
              {a.previewUrl ? (
                // Local object-URL preview; next/image cannot optimize blob: URLs.
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={a.previewUrl}
                  alt=""
                  className="h-6 w-6 rounded-full object-cover outline-1 -outline-offset-1 outline-black/10 dark:outline-white/10"
                />
              ) : null}
              <span className="truncate">{a.file.name}</span>
              <button
                type="button"
                onClick={() => removeAttachment(a.id)}
                aria-label={`Remove ${a.file.name}`}
                className="flex size-5 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-slate-100 hover:text-foreground dark:hover:bg-muted"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : null}

      <form
        onSubmit={handleSubmit}
        className="flex items-center gap-2 rounded-3xl border border-slate-200 bg-white px-3 py-1.5 shadow-sm transition focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100 dark:border-border dark:bg-card dark:focus-within:ring-blue-900/40"
      >
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          aria-label="Attach image or document"
          title="Attach image or document"
          className="flex size-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50/80 text-muted-foreground transition hover:border-blue-300 hover:bg-primary-light hover:text-primary dark:border-border dark:bg-muted"
        >
          <Plus className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept="image/jpeg,image/png,image/webp,image/gif,application/pdf"
          className="hidden"
          onChange={(e) => {
            if (e.target.files) addAttachments(e.target.files);
            e.target.value = '';
          }}
        />

        <textarea
          ref={textareaRef}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask about your courses, assessments..."
          enterKeyHint="send"
          autoFocus={autoFocus}
          rows={1}
          aria-label="Message AI Assistant"
          className="max-h-40 min-h-[24px] w-full flex-1 appearance-none resize-none border-0 bg-transparent px-1 py-1.5 text-sm leading-5 text-foreground shadow-none ring-0 outline-none placeholder:text-muted-foreground focus:border-0 focus:bg-transparent focus:shadow-none focus:ring-0 focus:outline-none focus-visible:border-0 focus-visible:ring-0 focus-visible:outline-none"
        />

        {voiceSupported ? (
          <button
            type="button"
            onClick={toggleVoice}
            aria-label={recording ? 'Stop voice input' : 'Voice input'}
            aria-pressed={recording}
            title={recording ? 'Stop recording' : 'Voice input'}
            className={cn(
              'flex size-9 shrink-0 items-center justify-center rounded-full transition',
              recording
                ? 'animate-pulse bg-destructive/10 text-destructive'
                : 'text-muted-foreground hover:bg-slate-100 hover:text-foreground dark:hover:bg-muted',
            )}
          >
            <Mic className="h-4.5 w-4.5" aria-hidden="true" />
          </button>
        ) : null}

        <button
          type="submit"
          disabled={!canSend}
          aria-label="Send message"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-white shadow-xs transition hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-muted disabled:text-muted-foreground disabled:shadow-none"
        >
          <ArrowUp className="h-4.5 w-4.5" aria-hidden="true" />
        </button>
      </form>

      <p className="mt-2.5 text-center text-[11px] text-muted-foreground/80">
        A+ Mentality AI can make mistakes. Verify important course &amp; exam details.
      </p>
    </div>
  );
}
