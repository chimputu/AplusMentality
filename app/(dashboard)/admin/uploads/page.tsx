'use client';
import { useState, useEffect, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  Upload,
  FileText,
  Video,
  Image,
  Archive,
  Tag,
  Trash2,
  Loader2,
  X,
  CheckCircle2,
  AlertCircle,
  File,
} from 'lucide-react';
import { formatDate } from '@/lib/date-format';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';

interface PendingUpload {
  id: string;
  filename: string;
  originalName: string;
  url: string;
  fileType: string;
  mimeType: string;
  fileSize: number;
  suggestedCode: string | null;
  status: 'UNTAGGED' | 'TAGGED' | 'ARCHIVED';
  courseId: string | null;
  course: { code: string; title: string } | null;
  contentType: string | null;
  order: number | null;
  createdAt: string;
  taggedAt: string | null;
}

type FilterTab = 'ALL' | 'UNTAGGED' | 'TAGGED';

export default function AdminUploadsPage() {
  const router = useRouter();
  const [uploads, setUploads] = useState<PendingUpload[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<FilterTab>('ALL');
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<{ file: string; progress: number }[]>([]);
  const [dragOver, setDragOver] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<PendingUpload | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const fetchUploads = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/uploads${filter !== 'ALL' ? '?status=' + filter : ''}`);
      if (res.ok) {
        const data = await res.json();
        setUploads(data);
      }
    } catch (error) {
      console.error('Failed to fetch uploads:', error);
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    queueMicrotask(() => { void fetchUploads(); });
  }, [fetchUploads]);

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('video/')) return <Video className="w-5 h-5 text-purple-500" />;
    if (mimeType.startsWith('image/')) return <Image className="w-5 h-5 text-green-500" />;
    if (mimeType === 'application/pdf') return <FileText className="w-5 h-5 text-destructive" />;
    return <File className="w-5 h-5 text-muted-foreground" />;
  };

  const handleFiles = async (files: FileList | File[]) => {
    setUploading(true);
    const fileArray = Array.from(files);

    for (let i = 0; i < fileArray.length; i++) {
      const file = fileArray[i];
      const fileName = file.name;
      setUploadProgress((prev) => [...prev, { file: fileName, progress: 0 }]);

      try {
        const formData = new FormData();
        formData.append('file', file);

        const res = await fetch('/api/admin/uploads', {
          method: 'POST',
          body: formData,
        });

        setUploadProgress((prev) =>
          prev.map((p) => (p.file === fileName ? { ...p, progress: 100 } : p))
        );

        if (!res.ok) {
          const error = await res.json();
          toast.error(`Failed to upload ${fileName}: ${error.error}`);
        }
      } catch (error) {
        console.error(`Upload failed for ${fileName}:`, error);
        toast.error(`Failed to upload ${fileName}`);
      }
    }

    setUploading(false);
    setUploadProgress([]);
    fetchUploads();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (e.dataTransfer.files.length > 0) {
      handleFiles(e.dataTransfer.files);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/admin/uploads/${id}`, { method: 'DELETE' });
      if (res.ok) {
        fetchUploads();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to delete');
      }
    } catch (error) {
      toast.error('Failed to delete');
    }
  };

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'UNTAGGED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-warning-bg text-warning dark:bg-warning-bg dark:text-warning">
            <AlertCircle className="w-3 h-3" /> Untagged
          </span>
        );
      case 'TAGGED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-success-bg text-success dark:bg-success-bg dark:text-success">
            <CheckCircle2 className="w-3 h-3" /> Tagged
          </span>
        );
      case 'ARCHIVED':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium bg-muted text-gray-800 dark:bg-muted dark:text-muted-foreground">
            <Archive className="w-3 h-3" /> Archived
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="max-w-page mx-auto">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold">Uploads</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Upload files first, tag them later to assign to courses.
          </p>
        </div>
      </div>

      {/* Drop Zone */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        className={`relative border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-colors ${
          dragOver
            ? 'border-primary bg-primary-light'
            : 'border-control-border dark:border-border hover:border-blue-400 bg-card'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              handleFiles(e.target.files);
              e.target.value = '';
            }
          }}
          accept=".pdf,.pptx,.ppt,.docx,.mp4,.mov,.jpg,.jpeg,.png,.zip"
        />
        <Upload
          className={`w-10 h-10 mx-auto mb-3 ${dragOver ? 'text-primary' : 'text-muted-foreground'}`}
        />
        <p className="text-sm font-medium text-foreground">
          {uploading ? 'Uploading...' : 'Drag & drop files here, or click to browse'}
        </p>
        <p className="text-xs text-muted-foreground mt-1">
          PDF, PPTX, DOCX, MP4, JPG, PNG, ZIP — up to 100 MB each
        </p>
      </div>

      {/* Upload Progress */}
      {uploadProgress.length > 0 && (
        <div className="mt-4 space-y-2">
          {uploadProgress.map((p) => (
            <div key={p.file} className="flex items-center gap-3">
              <div className="flex-1 bg-gray-200 dark:bg-muted rounded-full h-2">
                <div
                  className="bg-primary h-2 rounded-full transition-all"
                  style={{ width: `${p.progress}%` }}
                />
              </div>
              <span className="text-xs text-muted-foreground truncate max-w-[200px]">
                {p.file}
              </span>
              {p.progress === 100 && <CheckCircle2 className="w-4 h-4 text-green-500" />}
              {p.progress < 100 && <Loader2 className="w-4 h-4 text-primary animate-spin" />}
            </div>
          ))}
        </div>
      )}

      {/* Filter Tabs */}
      <div className="flex gap-2 mt-6 mb-4">
        {(['ALL', 'UNTAGGED', 'TAGGED'] as FilterTab[]).map((tab) => (
          <button
            key={tab}
            onClick={() => setFilter(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
              filter === tab
                ? 'bg-primary text-white'
                : 'bg-muted text-foreground hover:bg-muted dark:hover:bg-muted'
            }`}
          >
            {tab === 'ALL' ? 'All' : tab === 'UNTAGGED' ? 'Untagged' : 'Tagged'}
          </button>
        ))}
      </div>

      {/* Uploads Table */}
      <div className="bg-card rounded-xl border border-border shadow-sm overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Loader2 className="w-6 h-6 text-muted-foreground animate-spin" />
          </div>
        ) : uploads.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <Upload className="w-10 h-10 mx-auto mb-3 opacity-50" />
            <p className="text-sm">No uploads yet. Drop some files above to get started.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-muted dark:bg-muted">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground dark:text-foreground uppercase">
                  File
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground dark:text-foreground uppercase">
                  Type
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground dark:text-foreground uppercase">
                  Size
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground dark:text-foreground uppercase">
                  Suggested Code
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground dark:text-foreground uppercase">
                  Course
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground dark:text-foreground uppercase">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-muted-foreground dark:text-foreground uppercase">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border dark:divide-gray-700">
              {uploads.map((upload) => (
                <tr
                  key={upload.id}
                  className="hover:bg-muted"
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-3">
                      {getFileIcon(upload.mimeType)}
                      <div>
                        <p className="text-sm font-medium truncate max-w-[200px]">
                          {upload.originalName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(upload.createdAt)}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="text-xs uppercase bg-muted px-2 py-1 rounded">
                      {upload.fileType}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-sm text-muted-foreground dark:text-muted-foreground">
                    {formatFileSize(upload.fileSize)}
                  </td>
                  <td className="px-6 py-4">
                    {upload.suggestedCode ? (
                      <span className="text-sm font-mono bg-primary-light dark:bg-info-bg text-primary dark:text-primary px-2 py-1 rounded">
                        {upload.suggestedCode}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4">
                    {upload.course ? (
                      <span className="text-sm">
                        {upload.course.code} — {upload.course.title}
                      </span>
                    ) : (
                      <span className="text-sm text-muted-foreground">—</span>
                    )}
                  </td>
                  <td className="px-6 py-4">{getStatusBadge(upload.status)}</td>
                  <td className="px-6 py-4">
                    <div className="flex gap-2">
                      {upload.status === 'UNTAGGED' && (
                        <Link
                          href={`/admin/uploads/${upload.id}/tag`}
                          className="inline-flex items-center gap-1 text-sm bg-primary text-white px-3 py-1.5 rounded-lg hover:bg-primary-hover"
                        >
                          <Tag className="w-4 h-4" /> Tag
                        </Link>
                      )}
                      <a
                        href={upload.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-muted-foreground dark:text-muted-foreground hover:underline px-2"
                      >
                        Open
                      </a>
                      <button
                        onClick={() => setPendingDelete(upload)}
                        className="text-sm text-destructive hover:text-red-700 px-2"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          </div>
        )}
      </div>
      <ConfirmModal
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
        title="Delete upload?"
        description={
          pendingDelete
            ? `Delete "${pendingDelete.originalName}"? This cannot be undone.`
            : ''
        }
        confirmLabel="Delete"
        variant="destructive"
        onConfirm={() => {
          if (pendingDelete) handleDelete(pendingDelete.id);
        }}
      />
    </div>
  );
}
