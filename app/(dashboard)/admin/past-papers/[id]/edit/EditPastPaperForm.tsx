// app/(dashboard)/admin/past-papers/[id]/edit/EditPastPaperForm.tsx
'use client';
import { Input } from '@/components/ui/input';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Loader2, Upload, FileText, Image as ImageIcon, File } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  initialData: {
    id: string;
    title: string;
    description: string;
    courseCode: string;
    year: string;
    semester: string;
    category: string;
    fileUrl: string;
    fileType: string;
    fileSize: number | null;
  };
}

const CATEGORIES = [
  { value: 'final_exam', label: 'Exam Past Papers', icon: '🎓' },
  { value: 'test', label: 'Tests', icon: '📝' },
  { value: 'quiz', label: 'Quizzes', icon: '❓' },
  { value: 'assignment', label: 'Assignments', icon: '📋' },
  { value: 'lab', label: 'Labs', icon: '🧪' },
  { value: 'tutorial_sheet', label: 'Tutorial Sheets', icon: '📄' },
  { value: 'revision_question', label: 'Revision Questions', icon: '🔁' },
];

export default function EditPastPaperForm({ initialData }: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: initialData.title,
    description: initialData.description,
    courseCode: initialData.courseCode,
    year: initialData.year,
    semester: initialData.semester,
    category: initialData.category,
  });

  const [fileUrl, setFileUrl] = useState(initialData.fileUrl);
  const [fileType, setFileType] = useState(initialData.fileType);
  const [fileSize, setFileSize] = useState<number | null>(initialData.fileSize);
  const [fileName, setFileName] = useState('');

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    setFileName(file.name);
    setFileSize(file.size);

    let detected = 'other';
    if (file.type === 'application/pdf') detected = 'pdf';
    else if (file.type.startsWith('image/')) detected = 'image';
    else if (
      file.type ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      file.type === 'application/msword'
    )
      detected = 'docx';
    setFileType(detected);

    try {
      const fd = new FormData();
      fd.append('file', file);

      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!res.ok) throw new Error('Upload failed');

      const data = await res.json();
      setFileUrl(data.url);
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)) || 'Upload failed');
      setFileName('');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.title || !fileUrl) {
      setError('Title and file are required');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(`/api/past-papers/${initialData.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          fileUrl,
          fileType,
          fileSize,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed');
      }

      router.push('/admin/past-papers');
      router.refresh();
    } catch (err: unknown) {
      setError((err instanceof Error ? err.message : String(err)));
    } finally {
      setLoading(false);
    }
  };

  const getFileIcon = () => {
    if (fileType === 'pdf') return <FileText className="w-5 h-5 text-destructive" />;
    if (fileType === 'image') return <ImageIcon className="w-5 h-5 text-primary" />;
    if (fileType === 'docx') return <File className="w-5 h-5 text-indigo-500" />;
    return <File className="w-5 h-5 text-muted-foreground" />;
  };

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {/* Category picker */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-2">
          Category *
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.value}
              type="button"
              onClick={() => setForm({ ...form, category: cat.value })}
              className={`p-3 rounded-lg border-2 text-sm font-medium transition ${
                form.category === cat.value
                  ? 'border-primary bg-primary-light text-primary dark:text-primary'
                  : 'border-border hover:border-control-border text-foreground'
              }`}
            >
              <div className="text-xl mb-1">{cat.icon}</div>
              {cat.label}
            </button>
          ))}
        </div>
      </div>

      {/* Title */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Title *
        </label>
        <Input className="w-full" type="text" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Description
        </label>
        <Textarea className="w-full" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
      </div>

      {/* Course code + Year */}
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Course Code
          </label>
          <Input className="w-full" type="text" value={form.courseCode} onChange={(e) => setForm({ ...form, courseCode: e.target.value })} />
        </div>
        <div>
          <label className="block text-sm font-medium text-foreground mb-1">
            Year
          </label>
          <Input className="w-full" type="number" value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} />
        </div>
      </div>

      {/* Semester */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Semester
        </label>
        <select
          value={form.semester}
          onChange={(e) => setForm({ ...form, semester: e.target.value })}
          className="w-full border border-control-border dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground"
        >
          <option value="">Select…</option>
          <option value="Semester 1">Semester 1</option>
          <option value="Semester 2">Semester 2</option>
          <option value="Final">Final</option>
          <option value="Supplementary">Supplementary</option>
        </select>
      </div>

      {/* Current file */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-2">
          Current File
        </label>
        <div className="flex items-center gap-3 p-3 bg-muted dark:bg-input rounded-lg border border-border">
          {getFileIcon()}
          <a
            href={fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-primary hover:underline flex-1 truncate"
          >
            {fileUrl.split('/').pop() || 'Current file'}
          </a>
          {fileSize && (
            <span className="text-xs text-muted-foreground">{formatSize(fileSize)}</span>
          )}
        </div>
      </div>

      {/* Replace file */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-2">
          Replace File (optional)
        </label>
        <label className="flex items-center justify-center gap-2 w-full border-2 border-dashed border-control-border dark:border-border rounded-lg px-4 py-6 cursor-pointer hover:border-primary transition">
          <Upload className="w-5 h-5 text-muted-foreground" />
          <span className="text-sm text-muted-foreground dark:text-muted-foreground">
            Click to upload a new file
          </span>
          <input
            type="file"
            accept=".pdf,.docx,.doc,image/*"
            onChange={handleFileUpload}
            className="hidden"
          />
        </label>

        {uploading && (
          <p className="text-sm text-primary mt-2 flex items-center gap-1">
            <Loader2 className="w-3 h-3 animate-spin" /> Uploading…
          </p>
        )}

        {fileName && fileUrl && !uploading && (
          <p className="text-xs text-success mt-2">
            ✅ New file uploaded: {fileName}
          </p>
        )}
      </div>

      {error && (
        <div className="bg-destructive/10 border border-destructive/30 dark:border-destructive/30 text-red-700 dark:text-destructive text-sm rounded-lg px-3 py-2">
          {error}
        </div>
      )}

      <div className="flex justify-end gap-3 pt-4">
        <Link
          href="/admin/past-papers"
          className="px-5 py-2 rounded-lg bg-gray-200 dark:bg-muted text-foreground hover:bg-gray-300 dark:hover:bg-muted transition"
        >
          Cancel
        </Link>
        <button
          type="submit"
          disabled={loading || uploading}
          className="px-5 py-2 rounded-lg bg-primary text-white hover:bg-primary-hover disabled:opacity-50 flex items-center gap-2 transition"
        >
          {loading && <Loader2 className="w-4 h-4 animate-spin" />}
          {loading ? 'Saving…' : 'Save Changes'}
        </button>
      </div>
    </form>
  );
}