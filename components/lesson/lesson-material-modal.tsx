'use client';

import { useState, type FormEvent } from 'react';
import { Loader2, Upload, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';

export type LessonMaterialModalKind = 'slides' | 'document' | 'video' | 'quiz';

interface LessonMaterialModalProps {
  kind: LessonMaterialModalKind;
  courseId?: string;
  courseCode?: string | null;
  programmeId?: string | null;
  institutionId?: string | null;
  year?: number | null;
  period?: string | null;
  onClose: () => void;
  onCreated: (kind: LessonMaterialModalKind, created: { id: string; title: string; description?: string | null }) => void;
}

const DOCUMENT_CATEGORIES = [
  { value: 'exam_past_papers', label: 'Exam Past Papers' },
  { value: 'tests', label: 'Tests' },
  { value: 'quizzes', label: 'Quizzes' },
  { value: 'assignments', label: 'Assignments' },
  { value: 'labs', label: 'Labs' },
  { value: 'tutorial_sheet', label: 'Tutorial Sheets' },
  { value: 'revision_questions', label: 'Revision Questions' },
];

export function LessonMaterialModal({
  kind,
  courseId,
  courseCode,
  programmeId,
  institutionId,
  year,
  period,
  onClose,
  onCreated,
}: LessonMaterialModalProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [category, setCategory] = useState('tutorial_sheet');
  const [dueDate, setDueDate] = useState('');
  const [videoSource, setVideoSource] = useState<'upload' | 'youtube' | 'external'>('youtube');
  const [file, setFile] = useState<File | null>(null);
  const [uploadedUrl, setUploadedUrl] = useState('');
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const headingMap: Record<LessonMaterialModalKind, { title: string; subtitle: string; cta: string }> = {
    slides: {
      title: 'Add Lecture Slides',
      subtitle: 'Upload a PDF/PPTX file or paste a Google Slides embed URL.',
      cta: 'Save Slides',
    },
    document: {
      title: 'Add Document',
      subtitle: 'Upload a study document, tutorial sheet, or past paper for this course.',
      cta: 'Save Document',
    },
    video: {
      title: 'Add Video',
      subtitle: 'Add a YouTube link, external URL, or upload a video file.',
      cta: 'Save Video',
    },
    quiz: {
      title: 'Add Quiz',
      subtitle: 'Attach a quiz using a Google Form or embed URL.',
      cta: 'Save Quiz',
    },
  };

  const handleFileUpload = async (selected: File | null) => {
    if (!selected) return;
    setFile(selected);
    if (kind === 'video') {
      setUploadedFileName(selected.name);
      setError('');
      return;
    }

    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', selected);
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.url) {
        throw new Error(data.error || 'File upload failed');
      }
      setUploadedUrl(data.url);
      setUploadedFileName(selected.name);
      toast.success('File uploaded');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'File upload failed';
      setError(msg);
      setFile(null);
      setUploadedUrl('');
      setUploadedFileName('');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      setError('Title is required.');
      return;
    }
    if (!courseId) {
      setError('Missing course reference. Please reopen this lesson from its course page.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      if (kind === 'slides') {
        const fileUrl = uploadedUrl || '';
        const embedUrl = urlInput.trim();
        if (!fileUrl && !embedUrl) {
          throw new Error('Upload a PDF/PPTX file or paste a slide link.');
        }
        const ext = uploadedFileName.toLowerCase();
        const contentType = ext.endsWith('.pptx') ? 'pptx' : ext.endsWith('.ppt') ? 'ppt' : fileUrl ? 'pdf' : 'google_slides';
        const res = await fetch('/api/lecture-slides', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: trimmedTitle,
            description: description.trim() || null,
            fileUrl: fileUrl || null,
            embedUrl: embedUrl || null,
            contentType,
            courseId,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.id) throw new Error(data.error || 'Failed to add lecture slides');
        toast.success('Lecture slides added and selected');
        onCreated('slides', { id: data.id, title: data.title, description: data.description });
        return;
      }

      if (kind === 'document') {
        const fileUrl = uploadedUrl || urlInput.trim();
        if (!fileUrl) throw new Error('Upload a document file or paste a file URL.');
        const ext = uploadedFileName.toLowerCase();
        const fileType = ext.endsWith('.docx') ? 'docx' : ext.endsWith('.doc') ? 'doc' : ext.endsWith('.pdf') ? 'pdf' : 'pdf';
        const res = await fetch('/api/past-papers', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title: trimmedTitle,
            description: description.trim() || null,
            courseCode: courseCode || null,
            courseId,
            category,
            fileUrl,
            fileType,
          }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.id) throw new Error(data.error || 'Failed to add document');
        toast.success('Document added to course');
        onCreated('document', { id: data.id, title: data.title, description: data.description });
        return;
      }

      if (kind === 'video') {
        if (!programmeId) {
          throw new Error('This course has no programme assigned yet.');
        }
        const fd = new FormData();
        fd.set('title', trimmedTitle);
        fd.set('description', description.trim());
        fd.set('source', videoSource);
        fd.set('courseMode', 'existing');
        fd.set('courseId', courseId);
        fd.set('programmeId', programmeId);
        if (institutionId) fd.set('institutionId', institutionId);
        if (year != null) fd.set('year', String(year));
        if (period) fd.set('period', period);
        if (videoSource === 'upload') {
          if (!file) throw new Error('Choose a video file to upload.');
          fd.set('file', file);
        } else if (videoSource === 'youtube') {
          if (!urlInput.trim()) throw new Error('Paste a YouTube URL.');
          fd.set('youtubeUrl', urlInput.trim());
        } else {
          if (!urlInput.trim()) throw new Error('Paste a direct video URL.');
          fd.set('externalUrl', urlInput.trim());
        }
        const res = await fetch('/api/videos', { method: 'POST', body: fd });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.id) throw new Error(data.error || 'Failed to add video');
        toast.success('Video added and selected');
        onCreated('video', { id: data.id, title: data.title, description: data.description });
        return;
      }

      // quiz
      const res = await fetch('/api/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trimmedTitle,
          description: description.trim() || null,
          embedUrl: urlInput.trim(),
          formUrl: urlInput.trim(),
          dueDate: dueDate || null,
          courseId,
          contentType: 'google_form',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.id) throw new Error(data.error || 'Failed to add quiz');
      toast.success('Quiz added and selected');
      onCreated('quiz', { id: data.id, title: data.title, description: data.description });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Something went wrong';
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  const copy = headingMap[kind];

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={copy.title}
      onClick={() => !saving && !uploading && onClose()}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="max-h-[90dvh] w-full max-w-lg overflow-y-auto overscroll-contain rounded-2xl border border-border bg-card p-6 shadow-xl"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold text-foreground">{copy.title}</h3>
            <p className="mt-0.5 text-xs text-muted-foreground">{copy.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={saving || uploading}
            aria-label={`Close ${copy.title}`}
            className="flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground transition hover:bg-muted hover:text-foreground disabled:opacity-50"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {error}
            </p>
          )}

          <div>
            <label htmlFor="modal-material-title" className="mb-1 block text-xs font-medium text-foreground">
              Title *
            </label>
            <Input
              id="modal-material-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder={`Enter ${kind} title`}
              required
            />
          </div>

          <div>
            <label htmlFor="modal-material-desc" className="mb-1 block text-xs font-medium text-foreground">
              Description
            </label>
            <Textarea
              id="modal-material-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              placeholder="Optional description"
            />
          </div>

          {kind === 'document' && (
            <div>
              <label htmlFor="modal-doc-category" className="mb-1 block text-xs font-medium text-foreground">
                Category
              </label>
              <select
                id="modal-doc-category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-control border border-control-border bg-card px-3 py-2 text-sm text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {DOCUMENT_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>
          )}

          {kind === 'video' && (
            <div>
              <p className="mb-1.5 text-xs font-medium text-foreground">Video source</p>
              <div className="grid grid-cols-3 gap-1 rounded-lg bg-muted p-1">
                {(['youtube', 'upload', 'external'] as const).map((src) => (
                  <button
                    key={src}
                    type="button"
                    onClick={() => {
                      setVideoSource(src);
                      setError('');
                    }}
                    className={cn(
                      'rounded-md px-2 py-1.5 text-xs font-medium transition',
                      videoSource === src
                        ? 'bg-card text-foreground shadow-xs'
                        : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    {src === 'youtube' ? 'YouTube' : src === 'upload' ? 'Upload' : 'External URL'}
                  </button>
                ))}
              </div>
            </div>
          )}

          {(kind === 'slides' || kind === 'document' || (kind === 'video' && videoSource === 'upload')) && (
            <div>
              <label className="mb-1 block text-xs font-medium text-foreground">
                {kind === 'video' ? 'Video file *' : 'Upload file'}
              </label>
              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-control-border bg-muted/40 px-4 py-4 text-xs text-muted-foreground transition hover:border-primary hover:text-foreground">
                {uploading ? <Loader2 className="h-4 w-4 animate-spin text-primary" /> : <Upload className="h-4 w-4" />}
                <span>
                  {uploading
                    ? 'Uploading…'
                    : uploadedFileName
                      ? uploadedFileName
                      : kind === 'video'
                        ? 'Choose MP4, WebM, OGG, or MOV'
                        : kind === 'slides'
                          ? 'Choose PDF or PPTX'
                          : 'Choose PDF, DOC, DOCX, or image'}
                </span>
                <input
                  type="file"
                  className="hidden"
                  accept={
                    kind === 'video'
                      ? 'video/mp4,video/webm,video/ogg,video/quicktime'
                      : kind === 'slides'
                        ? '.pdf,.ppt,.pptx'
                        : '.pdf,.doc,.docx,.png,.jpg,.jpeg,.webp'
                  }
                  onChange={(e) => void handleFileUpload(e.target.files?.[0] ?? null)}
                  disabled={uploading || saving}
                />
              </label>
            </div>
          )}

          {(kind === 'slides' || kind === 'document' || kind === 'quiz' || (kind === 'video' && videoSource !== 'upload')) && (
            <div>
              <label htmlFor="modal-material-url" className="mb-1 block text-xs font-medium text-foreground">
                {kind === 'slides'
                  ? 'Or paste Google Slides / embed URL'
                  : kind === 'document'
                    ? 'Or paste direct file URL'
                    : kind === 'video'
                      ? videoSource === 'youtube'
                        ? 'YouTube URL *'
                        : 'External video URL *'
                      : 'Quiz / Google Form URL'}
              </label>
              <Input
                id="modal-material-url"
                type="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder={
                  kind === 'video' && videoSource === 'youtube'
                    ? 'https://www.youtube.com/watch?v=...'
                    : 'https://...'
                }
              />
            </div>
          )}

          {kind === 'quiz' && (
            <div>
              <label htmlFor="modal-quiz-due" className="mb-1 block text-xs font-medium text-foreground">
                Due date (optional)
              </label>
              <Input
                id="modal-quiz-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving || uploading}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || uploading}>
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {saving ? 'Saving…' : copy.cta}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}
