'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createBanner, updateBanner } from '@/lib/actions/banner';
import { Upload, X, Image as ImageIcon, Loader2, Check } from 'lucide-react';
import { toast } from 'sonner';
import ScopeSelector from '@/app/admin/banners/_components/scope-selector';
import BannerPreview from '@/app/admin/banners/_components/banner-preview';
import { Textarea } from '@/components/ui/textarea';

interface BannerFormData {
  title: string;
  message: string;
  ctaLabel: string;
  ctaUrl: string;
  imageUrl: string;
  variant: 'INFO' | 'SUCCESS' | 'WARNING' | 'DANGER' | 'PROMO';
  placement: 'HOMEPAGE' | 'DASHBOARD' | 'BOTH';
  startsAt: string;
  endsAt: string;
  isActive: boolean;
  priority: number;
  scope: 'GLOBAL' | 'ALL' | 'SPECIFIC';
  institutionIds: string[];
}

function toLocalDateTimeInput(value: string | Date): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

const initialFormData: BannerFormData = {
  title: '',
  message: '',
  ctaLabel: '',
  ctaUrl: '',
  imageUrl: '',
  variant: 'INFO',
  placement: 'HOMEPAGE',
  startsAt: toLocalDateTimeInput(new Date()),
  endsAt: '',
  isActive: true,
  priority: 0,
  scope: 'GLOBAL',
  institutionIds: [],
};

const variantStyles: Record<string, { bg: string; border: string; text: string }> = {
  INFO: {
    bg: 'bg-primary-light dark:bg-info-bg',
    border: 'border-l-blue-500',
    text: 'text-primary dark:text-blue-200',
  },
  SUCCESS: {
    bg: 'bg-green-50 dark:bg-success-bg',
    border: 'border-l-green-500',
    text: 'text-emerald-800 dark:text-green-200',
  },
  WARNING: {
    bg: 'bg-amber-50 dark:bg-warning-bg',
    border: 'border-l-amber-500',
    text: 'text-amber-900 dark:text-amber-200',
  },
  DANGER: {
    bg: 'bg-red-50 dark:bg-destructive/10',
    border: 'border-l-red-500',
    text: 'text-red-800 dark:text-red-200',
  },
  PROMO: {
    bg: 'bg-gradient-to-r from-purple-50 to-pink-50 dark:from-purple-900/30 dark:to-pink-900/30',
    border: 'border-l-purple-500',
    text: 'text-purple-900 dark:text-purple-200',
  },
};

interface BannerFormProps {
  bannerId?: string;
  initialData?: BannerFormData;
  isSuperAdmin?: boolean;
  adminInstitutionId?: string;
  adminInstitutionName?: string;
}

export default function BannerForm({
  bannerId,
  initialData,
  isSuperAdmin = false,
  adminInstitutionId,
  adminInstitutionName,
}: BannerFormProps) {
  const router = useRouter();
  const defaultData: BannerFormData = initialData
    ? {
        ...initialData,
        startsAt: initialData.startsAt ? toLocalDateTimeInput(initialData.startsAt) : toLocalDateTimeInput(new Date()),
        endsAt: initialData.endsAt ? toLocalDateTimeInput(initialData.endsAt) : '',
      }
    : {
        ...initialFormData,
        startsAt: toLocalDateTimeInput(new Date()),
        placement: isSuperAdmin ? 'HOMEPAGE' : 'DASHBOARD',
        scope: isSuperAdmin ? 'GLOBAL' : 'SPECIFIC',
        institutionIds: !isSuperAdmin && adminInstitutionId ? [adminInstitutionId] : [],
      };
  const [formData, setFormData] = useState<BannerFormData>(defaultData);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [imagePreview, setImagePreview] = useState(initialData?.imageUrl || '');
  const [uploadingImage, setUploadingImage] = useState(false);

  const handleChange = (field: keyof BannerFormData, value: BannerFormData[keyof BannerFormData]) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      toast.error('Invalid file type', { description: 'Only JPG, PNG, or WebP images are allowed' });
      setError('Only JPG, PNG, or WebP images are allowed');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('File too large', { description: 'Image must be under 5 MB' });
      setError('Image must be under 5 MB');
      return;
    }

    setUploadingImage(true);
    setError('');

    // Show immediate local preview
    const localPreview = URL.createObjectURL(file);
    setImagePreview(localPreview);

    try {
      const uploadData = new FormData();
      uploadData.append('file', file);
      uploadData.append('folder', 'banners');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: uploadData,
      });

      if (!res.ok) {
        const errData = await res.json().catch(() => ({ error: 'Upload failed' }));
        throw new Error(errData.error || 'Upload failed');
      }
      const data = await res.json();
      handleChange('imageUrl', data.url);
      setImagePreview(data.url);
      toast.success('Image uploaded', { description: 'Your banner image is ready' });
    } catch (err: unknown) {
      console.error('[banner-form] Upload error:', err);
      setImagePreview('');
      setError((err instanceof Error ? err.message : String(err)) || 'Failed to upload image');
      toast.error('Upload failed', { description: (err instanceof Error ? err.message : String(err)) || 'Could not upload image' });
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const payload = {
        ...formData,
        startsAt: new Date(formData.startsAt).toISOString(),
        endsAt: formData.endsAt ? new Date(formData.endsAt).toISOString() : null,
        institutionIds: formData.scope === 'SPECIFIC' ? formData.institutionIds : [],
      };

      const result = bannerId
        ? await updateBanner(bannerId, payload)
        : await createBanner(payload);

      if (result && result.success === false) {
        const errorMsg = result.error || 'Failed to save banner';
        setError(errorMsg);
        toast.error('Failed to save banner', { description: errorMsg });
        return;
      }

      toast.success(bannerId ? 'Banner updated' : 'Banner created', {
        description: bannerId
          ? 'The banner has been updated successfully'
          : 'The banner will appear shortly',
      });
      router.push('/admin/banners');
    } catch (err: unknown) {
      console.error('[banner-form] Submit error:', err);
      const errorMsg = (err instanceof Error ? err.message : String(err)) || 'Failed to save banner';
      setError(errorMsg);
      toast.error('Failed to save banner', { description: errorMsg });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-page mx-auto">
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-foreground">
          {bannerId ? 'Edit Banner' : 'New Banner'}
        </h1>
        <p className="text-muted-foreground text-sm">
          {bannerId ? 'Update the banner details' : 'Create a new announcement banner'}
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Form */}
        <div className="bg-card rounded-xl border border-border p-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="bg-red-50 dark:bg-destructive/10 border border-destructive/30 dark:border-destructive/30 text-red-700 dark:text-destructive px-4 py-3 rounded-lg text-sm">
                {error}
              </div>
            )}

            {/* Title */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Title *
              </label>
              <Input className="w-full" type="text" required minLength={3} value={formData.title} onChange={(e) => handleChange('title', e.target.value)} placeholder="Midterm exams this week" />
            </div>

            {/* Message */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Message *
              </label>
              <Textarea className="w-full resize-none" required minLength={3} rows={3} value={formData.message} onChange={(e) => handleChange('message', e.target.value)} placeholder="Exams will be held from Monday to Friday..." />
            </div>

            {/* Variant */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Variant
              </label>
              <div className="flex gap-2 flex-wrap">
                {(['INFO', 'SUCCESS', 'WARNING', 'DANGER', 'PROMO'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => handleChange('variant', v)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-full border transition ${
                      formData.variant === v
                        ? 'bg-primary text-white border-primary'
                        : 'border-border text-muted-foreground hover:border-foreground'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>

            {/* Placement */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">
                Placement
              </label>
              {isSuperAdmin ? (
                <div className="flex gap-2 flex-wrap">
                  {(['HOMEPAGE', 'DASHBOARD', 'BOTH'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleChange('placement', p)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition ${
                        formData.placement === p
                          ? 'bg-primary text-white border-primary'
                          : 'border-border text-muted-foreground hover:border-foreground'
                      }`}
                    >
                      {p === 'HOMEPAGE' ? 'Homepage (Public)' : p === 'DASHBOARD' ? 'Dashboard (Logged-in)' : 'Both (Public + Dashboard)'}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="rounded-lg border border-border bg-muted/60 px-3.5 py-2.5 text-xs text-muted-foreground">
                  <span className="font-semibold text-foreground">Dashboard (Inside your university only)</span> — University admins cannot publish banners to the public homepage or outside their institution.
                </div>
              )}
            </div>

            {/* Target Audience - Scope */}
            {isSuperAdmin ? (
              <div className="border-t border-border pt-4">
                <ScopeSelector
                  scope={formData.scope}
                  institutionIds={formData.institutionIds}
                  onScopeChange={(scope) => {
                    handleChange('scope', scope);
                    if (scope !== 'SPECIFIC') {
                      handleChange('institutionIds', []);
                    }
                  }}
                  onInstitutionIdsChange={(ids) => handleChange('institutionIds', ids)}
                />
              </div>
            ) : (
              <div className="rounded-lg border border-primary/25 bg-primary-light px-3.5 py-2.5 text-xs text-primary dark:text-blue-200">
                Target audience: <span className="font-semibold">{adminInstitutionName || 'Your university'}</span> — only logged-in students, tutors, and staff from your university will see this banner.
              </div>
            )}

            {/* CTA */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  CTA Label
                </label>
                <Input className="w-full" type="text" value={formData.ctaLabel} onChange={(e) => handleChange('ctaLabel', e.target.value)} placeholder="Learn more" />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  CTA URL
                </label>
                <Input className="w-full" type="text" value={formData.ctaUrl} onChange={(e) => handleChange('ctaUrl', e.target.value)} placeholder="/exams or https://..." />
              </div>
            </div>

            {/* Image */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Banner Image (optional)
              </label>
              {imagePreview && !uploadingImage ? (
                <div className="relative rounded-control border border-control-border overflow-hidden">
                  <img
                    src={imagePreview}
                    alt="Banner preview"
                    className="w-full h-32 object-cover"
                  />
                  {formData.imageUrl && (
                    <div className="absolute top-2 left-2 bg-green-600 text-white text-xs px-2 py-1 rounded-full flex items-center gap-1 font-medium">
                      <Check className="w-3 h-3" /> Uploaded
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      handleChange('imageUrl', '');
                      setImagePreview('');
                    }}
                    className="absolute top-2 right-2 bg-card rounded-full p-1 shadow hover:bg-muted  transition"
                  >
                    <X className="w-4 h-4 text-muted-foreground" />
                  </button>
                </div>
              ) : (
                <label className={`flex flex-col items-center justify-center border-2 border-dashed border-border rounded-lg px-4 py-3 text-center hover:border-foreground transition cursor-pointer ${
                  uploadingImage ? 'opacity-50 pointer-events-none' : ''
                }`}>
                  {uploadingImage ? (
                    <div className="flex flex-col items-center gap-2">
                      <Loader2 className="w-6 h-6 text-primary animate-spin" />
                      <span className="text-sm text-muted-foreground">Uploading...</span>
                    </div>
                  ) : (
                    <div className="flex flex-col items-center gap-1">
                      <Upload className="w-6 h-6 text-muted-foreground" />
                      <span className="text-sm font-medium text-muted-foreground">Click to upload image</span>
                      <span className="text-xs text-muted-foreground">JPG, PNG, WebP · Max 5 MB</span>
                    </div>
                  )}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={handleImageUpload}
                    className="hidden"
                  />
                </label>
              )}
            </div>

            {/* Dates */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Starts At
                </label>
                <Input className="w-full" type="datetime-local" required value={formData.startsAt} onChange={(e) => handleChange('startsAt', e.target.value)} />
              </div>
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Ends At (optional)
                </label>
                <Input className="w-full" type="datetime-local" value={formData.endsAt} onChange={(e) => handleChange('endsAt', e.target.value)} />
              </div>
            </div>

            {/* Priority */}
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Priority (higher = shown first)
              </label>
              <Input className="w-full" type="number" value={formData.priority} onChange={(e) => handleChange('priority', parseInt(e.target.value) || 0)} />
            </div>

            {/* Active toggle */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleChange('isActive', !formData.isActive)}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition ${
                  formData.isActive ? 'bg-green-600' : 'bg-muted '
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-background transition ${
                    formData.isActive ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
              <span className="text-sm text-foreground">Active</span>
            </div>

            {/* Submit */}
            <div className="flex gap-3 pt-4">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 px-4 py-2 bg-primary hover:bg-primary-hover disabled:bg-blue-400 text-white rounded-lg text-sm font-medium transition"
              >
                {loading ? 'Saving...' : bannerId ? 'Update Banner' : 'Create Banner'}
              </button>
              <Button variant="ghost" type="button" onClick={() => router.back()}>
                Cancel
              </Button>
            </div>
          </form>
        </div>

        {/* Live Preview */}
        <div>
          <BannerPreview
            title={formData.title}
            message={formData.message}
            ctaLabel={formData.ctaLabel}
            imageUrl={formData.imageUrl}
            variant={formData.variant}
            placement={formData.placement}
            scope={formData.scope}
            institutionIds={formData.institutionIds}
            isActive={formData.isActive}
            priority={formData.priority}
          />
        </div>
      </div>
    </div>
  );
}
