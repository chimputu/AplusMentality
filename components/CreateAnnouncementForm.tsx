'use client';
import { Input } from '@/components/ui/input';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';

interface Institution {
  id: string;
  name: string;
}

export default function CreateAnnouncementForm() {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [institutionId, setInstitutionId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [lockedInstitutionName, setLockedInstitutionName] = useState<string | null>(null);
  const [institutions, setInstitutions] = useState<Institution[]>([]);
  const [loadingInstitutions, setLoadingInstitutions] = useState(true);
  const router = useRouter();

  useEffect(() => {
    // Check user role and fetch institutions from the real picker endpoint.
    const checkRoleAndFetchInstitutions = async () => {
      try {
        const res = await fetch('/api/users/me');
        if (res.ok) {
          const data = await res.json();
          const role = data?.user?.role ?? data?.role;
          const userInstitutionId = data?.user?.institutionId ?? data?.institutionId ?? null;
          const instRes = await fetch('/api/institutions/picker');
          const instPayload = instRes.ok ? await instRes.json() : null;
          const instList: Institution[] = Array.isArray(instPayload?.data)
            ? instPayload.data
            : Array.isArray(instPayload)
              ? instPayload
              : [];

          if (role === 'SUPER_ADMIN') {
            setIsSuperAdmin(true);
            setInstitutions(instList);
          } else if (userInstitutionId) {
            const matched = instList.find((inst) => inst.id === userInstitutionId);
            setLockedInstitutionName(matched?.name ?? 'Your university');
          }
        }
      } catch (error) {
        console.error('Failed to check role:', error);
      } finally {
        setLoadingInstitutions(false);
      }
    };

    void checkRoleAndFetchInstitutions();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) return;

    setLoading(true);
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          institutionId: isSuperAdmin ? institutionId : undefined,
        }),
      });

      if (res.ok) {
        setTitle('');
        setContent('');
        setInstitutionId(null);
        toast.success('Announcement published');
        router.refresh();
      } else {
        const error = await res.json().catch(() => ({}));
        toast.error(error.error || 'Failed to create announcement');
      }
    } catch (error) {
      console.error(error);
      toast.error('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-prose">
      <Input className="w-full" type="text" placeholder="Announcement Title" value={title} onChange={(e) => setTitle(e.target.value)} required />
      <Textarea className="w-full" placeholder="Announcement Content" value={content} onChange={(e) => setContent(e.target.value)} required rows={4} />

      {/* Target audience selector — Platform Owner picks global or any university; University Admin is locked */}
      {!loadingInstitutions && isSuperAdmin && (
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Target Audience
          </label>
          <select
            value={institutionId ?? ''}
            onChange={(e) =>
              setInstitutionId(e.target.value || null)
            }
            className="w-full rounded-control border border-control-border px-4 py-2 focus:ring-2 focus:ring-ring focus:outline-none bg-background text-foreground"
          >
            <option value="">All Universities (Global)</option>
            {institutions.map((inst) => (
              <option key={inst.id} value={inst.id}>
                {inst.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground mt-1">
            Select &quot;All Universities&quot; for a global announcement, or pick a specific university to target.
          </p>
        </div>
      )}

      {!loadingInstitutions && !isSuperAdmin && (
        <p className="rounded-lg border border-border bg-muted px-3 py-2 text-xs text-muted-foreground">
          Audience: <span className="font-semibold text-foreground">{lockedInstitutionName ?? 'Your university'}</span> — university admins can only post announcements inside their own university.
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-hover disabled:opacity-50 transition"
      >
        {loading ? 'Posting...' : 'Post Announcement'}
      </button>
    </form>
  );
}