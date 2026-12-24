'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Upload, X, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { PrivateTutorDocumentType } from '@/lib/tutor-documents';

interface ImageUploaderProps {
  label: string;
  description?: string;
  value?: string;         // Cloudinary URL (public uploads only)
  publicId?: string;      // Private asset publicId
  onChange: (url: string, publicId: string) => void;
  folder?: string;
  documentType?: PrivateTutorDocumentType;
  aspectRatio?: 'square' | 'card' | 'free';
  maxSizeMB?: number;
}

export function ImageUploader({
  label,
  description,
  value,
  publicId,
  onChange,
  folder,
  documentType,
  aspectRatio = 'free',
  maxSizeMB = 5,
}: ImageUploaderProps) {
  const [uploading, setUploading] = useState(false);
  const [uploaded, setUploaded] = useState(Boolean(value || publicId));
  const [selectedMeta, setSelectedMeta] = useState<{ name: string; size: number } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  async function handleFile(file: File) {
    setUploadError(null);

    // Validate size
    if (file.size === 0) {
      const msg = 'File is empty. Please choose a valid file.';
      setUploadError(msg);
      toast.error(msg);
      return;
    }
    if (file.size > maxSizeMB * 1024 * 1024) {
      const msg = `File must be under ${maxSizeMB} MB`;
      setUploadError(msg);
      toast.error(msg);
      return;
    }

    // Validate type
    const isImageOnlyDocument =
      documentType === 'profile-photo' || documentType === 'nrc-front' || documentType === 'nrc-back';
    const imageOnly = isImageOnlyDocument || folder === 'tutor-profile-photos';
    const allowedTypes = imageOnly
      ? ['image/jpeg', 'image/png', 'image/webp']
      : ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
    if (!allowedTypes.includes(file.type)) {
      const msg = imageOnly ? 'Only JPG, PNG, or WebP allowed' : 'Only JPG, PNG, WebP, or PDF allowed';
      setUploadError(msg);
      toast.error(msg);
      return;
    }

    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', file);
      if (documentType) {
        formData.append('documentType', documentType);
      } else if (folder) {
        formData.append('folder', folder);
      }

      const res = await fetch(documentType ? '/api/upload/tutor-document' : '/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data?.error === 'string' && data.error ? data.error : 'Upload failed');
      }

      onChange(data.url ?? '', data.publicId);
      setSelectedMeta({ name: file.name, size: file.size });
      setUploaded(true);
      toast.success('Uploaded successfully');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Upload failed';
      setUploadError(msg);
      toast.error(msg);
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-foreground">{label}</label>
      {description && (
        <p className="text-xs text-muted-foreground">{description}</p>
      )}

      {uploaded && (documentType ? Boolean(publicId || value) : Boolean(value)) ? (
        <div className="relative rounded-control border border-control-border overflow-hidden">
          {documentType ? (
            <div className="p-4 pr-10 bg-muted">
              <p className="text-sm font-medium text-foreground truncate">
                {selectedMeta?.name ||
                  ((publicId || value || '').toLowerCase().endsWith('-pdf') ||
                  (value || '').toLowerCase().includes('.pdf')
                    ? 'Private document uploaded'
                    : 'Private image uploaded')}
              </p>
              <p className="text-xs text-muted-foreground mt-0.5">
                {selectedMeta ? `${formatFileSize(selectedMeta.size)} · ` : ''}
                Stored securely for admin review
              </p>
            </div>
          ) : value?.endsWith('.pdf') ? (
            <div className="p-4 pr-10 bg-muted">
              <p className="text-sm font-medium text-foreground truncate">
                {selectedMeta?.name || 'PDF uploaded'}
              </p>
              {selectedMeta && (
                <p className="text-xs text-muted-foreground mt-0.5">
                  {formatFileSize(selectedMeta.size)}
                </p>
              )}
            </div>
          ) : (
            <div className={`relative w-full ${
              aspectRatio === 'square' ? 'aspect-square max-w-[200px]' :
              aspectRatio === 'card' ? 'aspect-[1.6/1]' :
              'aspect-video'
            }`}>
              <Image
                src={value!}
                alt={label}
                fill
                sizes="(max-width: 200px) 100vw, 200px"
                className="object-cover"
              />
            </div>
          )}
          <button
            type="button"
            aria-label={`Remove ${label}`}
            title={`Remove ${label}`}
            onClick={() => {
              setUploaded(false);
              setSelectedMeta(null);
              setUploadError(null);
              onChange('', '');
            }}
            className="absolute top-2 right-2 bg-card rounded-full p-1 shadow hover:bg-muted transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      ) : (
        <label className={`
          flex flex-col items-center justify-center 
          border-2 border-dashed border-border rounded-lg p-6 cursor-pointer 
          hover:border-primary hover:bg-primary-light dark:hover:bg-blue-900/20 transition
          ${uploading ? 'opacity-50 pointer-events-none' : ''}
        `}>
          {uploading ? (
            <>
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <p className="mt-2 text-sm text-muted-foreground">Uploading...</p>
            </>
          ) : (
            <>
              <Upload className="w-8 h-8 text-muted-foreground" />
              <p className="mt-2 text-sm font-medium text-foreground">
                Click to upload
              </p>
              <p className="text-xs text-muted-foreground">
                Max {maxSizeMB} MB
              </p>
            </>
          )}
          <input
            type="file"
            accept={documentType === 'profile-photo' || documentType === 'nrc-front' || documentType === 'nrc-back' || folder === 'tutor-profile-photos'
              ? 'image/jpeg,image/png,image/webp'
              : 'image/jpeg,image/png,image/webp,application/pdf'}
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFile(file);
              e.target.value = '';
            }}
          />
        </label>
      )}
      {uploadError && (
        <p role="alert" className="text-xs font-medium text-destructive">
          {uploadError}
        </p>
      )}
    </div>
  );
}
