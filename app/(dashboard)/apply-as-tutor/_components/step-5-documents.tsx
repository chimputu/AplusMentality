'use client';
import type { TutorApplicationFormData } from './tutor-application-wizard';

import { useState } from 'react';
import { Upload, FileText, X, Loader2 } from 'lucide-react';

interface Props {
  formData: TutorApplicationFormData;
  updateField: (field: string, value: unknown) => void;
}

export default function Step4Documents({ formData, updateField }: Props) {
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [selectedMeta, setSelectedMeta] = useState<{ name: string; size: number } | null>(null);

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    // Validate empty file
    if (file.size === 0) {
      setUploadError('File is empty. Please choose a valid file.');
      return;
    }

    // Validate file type
    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setUploadError('File type not allowed. Please upload PDF, JPG, PNG, or WebP.');
      return;
    }

    // Validate file size (5 MB)
    if (file.size > 5 * 1024 * 1024) {
      setUploadError('File size must be under 5 MB.');
      return;
    }

    setUploading(true);
    setUploadError(null);

    try {
      const formData_upload = new FormData();
      formData_upload.append('file', file);
      formData_upload.append('documentType', 'cv');

      const res = await fetch('/api/upload/tutor-document', {
        method: 'POST',
        body: formData_upload,
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(typeof data?.error === 'string' && data.error ? data.error : 'Upload failed');
      }

      updateField('cvUrl', data.url ?? '');
      updateField('cvPublicId', data.publicId);
      setSelectedMeta({ name: file.name, size: file.size });
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload file');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          CV / Resume
        </label>
        <p className="text-xs text-muted-foreground mb-2">
          Upload your CV in PDF, JPG, PNG, or WebP format (max 5 MB)
        </p>

        {uploadError && (
          <div role="alert" className="mb-2 text-sm text-destructive">{uploadError}</div>
        )}

        {formData.cvPublicId || formData.cvUrl ? (
          <div className="flex items-center justify-between p-3 rounded-control border border-control-border">
            <div className="flex items-center gap-2 min-w-0">
              <FileText className="w-5 h-5 shrink-0 text-primary" />
              <div className="min-w-0">
                <p className="text-sm font-medium text-foreground truncate max-w-xs">
                  {selectedMeta?.name || 'CV uploaded'}
                </p>
                <p className="text-xs text-muted-foreground">
                  {selectedMeta ? `${formatFileSize(selectedMeta.size)} · ` : ''}
                  Stored securely for admin review
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Remove CV"
              title="Remove CV"
              onClick={() => {
                setSelectedMeta(null);
                setUploadError(null);
                updateField('cvUrl', '');
                updateField('cvPublicId', '');
              }}
              className="text-destructive hover:text-red-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <label className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-control-border dark:border-gray-600 rounded-lg cursor-pointer hover:border-primary dark:hover:border-blue-400 transition">
            {uploading ? (
              <div className="flex flex-col items-center">
                <Loader2 className="w-8 h-8 text-primary animate-spin mb-2" />
                <span className="text-sm text-muted-foreground">Uploading...</span>
              </div>
            ) : (
              <>
                <Upload className="w-8 h-8 text-muted-foreground mb-2" />
                <span className="text-sm text-muted-foreground">
                  Click to upload your CV
                </span>
              </>
            )}
            <input
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png,.webp"
              onChange={handleFileUpload}
              disabled={uploading}
            />
          </label>
        )}
      </div>
    </div>
  );
}
