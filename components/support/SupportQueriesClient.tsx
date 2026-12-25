'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  MessageSquare,
  Send,
  Shield,
  Building2,
  Plus,
} from 'lucide-react';
import { toast } from 'sonner';

interface ReplyItem {
  id: string;
  senderId: string;
  senderName: string | null;
  senderRole: string | null;
  message: string;
  createdAt: string;
}

interface QueryItem {
  id: string;
  subject: string;
  message: string;
  category: string;
  targetType: 'UNIVERSITY_ADMIN' | 'PLATFORM_OWNER';
  status: 'OPEN' | 'REPLIED' | 'RESOLVED';
  senderId: string;
  senderName: string | null;
  senderEmail: string | null;
  senderRole: string | null;
  institutionId: string | null;
  institutionName?: string | null;
  replies: ReplyItem[];
  createdAt: string;
  updatedAt: string;
}

interface ViewerInfo {
  id: string;
  role: string;
  institutionId: string | null;
}

interface UniversityOption {
  id: string;
  name: string;
  shortName?: string | null;
}

const STATUS_BADGES: Record<string, { label: string; className: string }> = {
  OPEN: {
    label: 'Open',
    className: 'bg-amber-100 text-amber-800',
  },
  REPLIED: {
    label: 'Replied',
    className: 'bg-blue-50 text-blue-700',
  },
  RESOLVED: {
    label: 'Resolved',
    className: 'bg-green-100 text-green-700',
  },
};

const CATEGORY_LABELS: Record<string, string> = {
  GENERAL: 'General Inquiry',
  ACADEMIC: 'Academic / Course Issue',
  ACCOUNT: 'Account & Access',
  TECHNICAL: 'Technical Problem',
  SPECIAL: 'Special Circumstance',
};

export function SupportQueriesClient() {
  const [queries, setQueries] = useState<QueryItem[]>([]);
  const [viewer, setViewer] = useState<ViewerInfo | null>(null);
  const [universities, setUniversities] = useState<UniversityOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);

  // New query state
  const [targetType, setTargetType] = useState<'UNIVERSITY_ADMIN' | 'PLATFORM_OWNER'>('UNIVERSITY_ADMIN');
  const [institutionId, setInstitutionId] = useState('');
  const [category, setCategory] = useState('SPECIAL');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Reply state
  const [replyText, setReplyText] = useState('');
  const [replying, setReplying] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadQueries = async () => {
    try {
      const [qRes, uRes] = await Promise.all([
        fetch('/api/support-queries', { cache: 'no-store' }),
        fetch('/api/institutions/picker'),
      ]);
      if (qRes.ok) {
        const data = await qRes.json();
        const list: QueryItem[] = Array.isArray(data?.queries) ? data.queries : [];
        setQueries(list);
        setViewer(data?.viewer ?? null);
        if (data?.viewer?.institutionId) {
          setInstitutionId(data.viewer.institutionId);
        } else {
          setTargetType('PLATFORM_OWNER');
        }
        setSelectedId((prev) => prev ?? list[0]?.id ?? null);
      } else {
        toast.error('Failed to load queries.');
      }
      if (uRes.ok) {
        const uData = await uRes.json();
        setUniversities(Array.isArray(uData?.data) ? uData.data : []);
      }
    } catch {
      toast.error('Could not load support queries.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [qRes, uRes] = await Promise.all([
          fetch('/api/support-queries', { cache: 'no-store' }),
          fetch('/api/institutions/picker'),
        ]);
        if (!active) return;
        if (qRes.ok) {
          const data = await qRes.json();
          const list: QueryItem[] = Array.isArray(data?.queries) ? data.queries : [];
          setQueries(list);
          setViewer(data?.viewer ?? null);
          if (data?.viewer?.institutionId) {
            setInstitutionId(data.viewer.institutionId);
          } else {
            setTargetType('PLATFORM_OWNER');
          }
          setSelectedId((prev) => prev ?? list[0]?.id ?? null);
        } else {
          toast.error('Failed to load queries.');
        }
        if (uRes.ok) {
          const uData = await uRes.json();
          setUniversities(Array.isArray(uData?.data) ? uData.data : []);
        }
      } catch {
        if (active) toast.error('Could not load support queries.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const selected = queries.find((q) => q.id === selectedId) ?? null;

  const handleSubmitQuery = async (e: FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/support-queries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          targetType,
          institutionId: targetType === 'UNIVERSITY_ADMIN' ? institutionId : undefined,
          category,
          subject: subject.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.error || 'Failed to send query.');
        return;
      }
      toast.success('Query sent successfully.');
      setSubject('');
      setMessage('');
      setShowNewForm(false);
      await loadQueries();
      setSelectedId(data.id);
    } catch {
      toast.error('Network error while sending query.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleReply = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected || !replyText.trim()) return;
    setReplying(true);
    try {
      const res = await fetch(`/api/support-queries/${encodeURIComponent(selected.id)}/replies`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: replyText.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(data?.error || 'Failed to send reply.');
        return;
      }
      toast.success('Reply sent.');
      setReplyText('');
      await loadQueries();
    } catch {
      toast.error('Could not send reply.');
    } finally {
      setReplying(false);
    }
  };

  const handleStatusChange = async (status: 'OPEN' | 'RESOLVED') => {
    if (!selected) return;
    setUpdatingStatus(true);
    try {
      const res = await fetch(`/api/support-queries/${encodeURIComponent(selected.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        toast.error(data?.error || 'Could not update status.');
        return;
      }
      toast.success(status === 'RESOLVED' ? 'Marked as resolved.' : 'Query reopened.');
      await loadQueries();
    } catch {
      toast.error('Could not update query status.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const isReceiverRole = viewer?.role === 'SUPER_ADMIN' || viewer?.role === 'ADMIN';

  return (
    <div className="space-y-6 p-4 md:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-foreground">
            Help &amp; Direct Queries
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-muted-foreground">
            {isReceiverRole
              ? 'View and respond to direct queries routed to your university or the platform owner.'
              : 'Send a direct message to your University Admin or the Platform Owner under special circumstances.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setShowNewForm((prev) => !prev)}
          className="inline-flex cursor-pointer items-center gap-1.5 self-start rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          New Query
        </button>
      </div>

      {/* New Query Form */}
      {showNewForm ? (
        <form
          onSubmit={handleSubmitQuery}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-border dark:bg-card"
        >
          <h2 className="text-base font-semibold text-slate-900 dark:text-foreground">
            Send a Direct Query
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-muted-foreground">
                Send To
              </label>
              <select
                value={targetType}
                onChange={(e) => setTargetType(e.target.value as 'UNIVERSITY_ADMIN' | 'PLATFORM_OWNER')}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-control-border dark:bg-input dark:text-foreground"
              >
                <option value="UNIVERSITY_ADMIN">University Admin</option>
                <option value="PLATFORM_OWNER">Platform Owner (A+ Mentality)</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-muted-foreground">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-control-border dark:bg-input dark:text-foreground"
              >
                {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                  <option key={key} value={key}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {targetType === 'UNIVERSITY_ADMIN' && !viewer?.institutionId ? (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-muted-foreground">
                Select University
              </label>
              <select
                required
                value={institutionId}
                onChange={(e) => setInstitutionId(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-control-border dark:bg-input dark:text-foreground"
              >
                <option value="">Choose a university...</option>
                {universities.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-muted-foreground">
              Subject
            </label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={160}
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Briefly describe your issue or request..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-control-border dark:bg-input dark:text-foreground"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-muted-foreground">
              Message
            </label>
            <textarea
              required
              minLength={10}
              maxLength={4000}
              rows={4}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Provide details so the University Admin or Platform Owner can help you..."
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-control-border dark:bg-input dark:text-foreground"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-border dark:bg-card dark:text-foreground"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
              {submitting ? 'Sending...' : 'Send Query'}
            </button>
          </div>
        </form>
      ) : null}

      {/* Inbox & Thread View */}
      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-16 text-sm text-slate-500 dark:border-border dark:bg-card">
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          Loading queries...
        </div>
      ) : queries.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center dark:border-border dark:bg-card">
          <MessageSquare className="mx-auto mb-3 h-10 w-10 text-slate-300" />
          <p className="font-semibold text-slate-900 dark:text-foreground">No queries yet</p>
          <p className="mt-1 text-sm text-slate-500 dark:text-muted-foreground">
            Click &quot;New Query&quot; to message your University Admin or the Platform Owner.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          {/* Query List */}
          <div className="space-y-2 lg:col-span-1">
            {queries.map((q) => {
              const badge = STATUS_BADGES[q.status] ?? STATUS_BADGES.OPEN;
              const isSelected = q.id === selected?.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedId(q.id)}
                  className={`w-full cursor-pointer rounded-2xl border p-4 text-left transition ${
                    isSelected
                      ? 'border-blue-300 bg-blue-50/60 dark:border-primary dark:bg-primary/10'
                      : 'border-slate-200 bg-white hover:border-slate-300 dark:border-border dark:bg-card'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${badge.className}`}>
                      {badge.label}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                      {q.targetType === 'PLATFORM_OWNER' ? (
                        <>
                          <Shield className="h-3 w-3" /> Platform Owner
                        </>
                      ) : (
                        <>
                          <Building2 className="h-3 w-3" /> {q.institutionName || 'University Admin'}
                        </>
                      )}
                    </span>
                  </div>
                  <h3 className="mt-2 line-clamp-1 text-sm font-semibold text-slate-900 dark:text-foreground">
                    {q.subject}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-muted-foreground">
                    {q.message}
                  </p>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-slate-400">
                    <span>{q.senderName || q.senderEmail || 'User'}</span>
                    <span>{q.replies.length} {q.replies.length === 1 ? 'reply' : 'replies'}</span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Active Thread */}
          <div className="lg:col-span-2">
            {selected ? (
              <div className="flex h-full flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-xs dark:border-border dark:bg-card">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4 dark:border-border">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          (STATUS_BADGES[selected.status] ?? STATUS_BADGES.OPEN).className
                        }`}
                      >
                        {(STATUS_BADGES[selected.status] ?? STATUS_BADGES.OPEN).label}
                      </span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700 dark:bg-muted dark:text-foreground">
                        {CATEGORY_LABELS[selected.category] || selected.category}
                      </span>
                    </div>
                    <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-foreground">
                      {selected.subject}
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-500">
                      From <span className="font-medium text-slate-700 dark:text-foreground">{selected.senderName || selected.senderEmail}</span>
                      {selected.senderRole ? ` (${selected.senderRole})` : ''} · To{' '}
                      <span className="font-medium text-slate-700 dark:text-foreground">
                        {selected.targetType === 'PLATFORM_OWNER'
                          ? 'Platform Owner'
                          : selected.institutionName || 'University Admin'}
                      </span>
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={updatingStatus}
                    onClick={() =>
                      void handleStatusChange(selected.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED')
                    }
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-50 dark:border-border dark:bg-card dark:text-foreground"
                  >
                    {selected.status === 'RESOLVED' ? (
                      <>
                        <Clock className="h-3.5 w-3.5" /> Reopen
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5 text-green-600" /> Mark Resolved
                      </>
                    )}
                  </button>
                </div>

                {/* Messages */}
                <div className="my-4 space-y-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-border dark:bg-muted">
                    <p className="whitespace-pre-wrap text-sm text-slate-800 dark:text-foreground">
                      {selected.message}
                    </p>
                    <p className="mt-2 text-[11px] text-slate-400">
                      {new Date(selected.createdAt).toLocaleString()}
                    </p>
                  </div>

                  {selected.replies.map((reply) => {
                    const fromAdmin = reply.senderRole === 'ADMIN' || reply.senderRole === 'SUPER_ADMIN';
                    return (
                      <div
                        key={reply.id}
                        className={`rounded-xl border p-4 ${
                          fromAdmin
                            ? 'border-blue-200 bg-blue-50/70 dark:border-primary/40 dark:bg-primary/10'
                            : 'border-slate-200 bg-white dark:border-border dark:bg-card'
                        }`}
                      >
                        <div className="mb-1 flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-slate-800 dark:text-foreground">
                            {reply.senderName || 'User'}
                            {fromAdmin ? (
                              <span className="ml-1.5 rounded-full bg-slate-900 px-2 py-0.5 text-[10px] font-medium text-white">
                                {reply.senderRole === 'SUPER_ADMIN' ? 'Platform Owner' : 'University Admin'}
                              </span>
                            ) : null}
                          </span>
                          <span className="text-[11px] text-slate-400">
                            {new Date(reply.createdAt).toLocaleString()}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap text-sm text-slate-700 dark:text-foreground">
                          {reply.message}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Reply Box */}
                <form onSubmit={handleReply} className="mt-auto space-y-2 border-t border-slate-200 pt-4 dark:border-border">
                  <textarea
                    rows={3}
                    required
                    value={replyText}
                    onChange={(e) => setReplyText(e.target.value)}
                    placeholder="Write a response..."
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20 dark:border-control-border dark:bg-input dark:text-foreground"
                  />
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={replying || !replyText.trim()}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-50"
                    >
                      {replying ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                      {replying ? 'Sending...' : 'Send Reply'}
                    </button>
                  </div>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
}
