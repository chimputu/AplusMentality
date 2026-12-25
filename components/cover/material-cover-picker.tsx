'use client';

import { useRef, useState } from 'react';
import { ImagePlus, Loader2, Smile, Sparkles, Type, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  COVER_AVATAR_STYLES,
  COVER_EMOJIS,
  COVER_STICKERS,
  buildDefaultMonogram,
  parseAvatarValue,
  parseCoverVisual,
  serializeCoverVisual,
  type CoverAvatarStyle,
  type CoverVisualType,
} from '@/lib/cover-visual';
import {
  CoverAvatarBadge,
  CoverStickerSvg,
  MaterialCoverDisplay,
  type CoverFallbackKind,
} from '@/components/cover/material-cover-display';

type PickerTab = 'image' | 'emoji' | 'sticker' | 'avatar';

export interface MaterialCoverPickerProps {
  /** Current serialized cover string (Course.thumbnail, LectureSlide.thumbnailUrl, PastPaper.thumbnailUrl). */
  value: string | null;
  onChange: (nextValue: string | null) => void;
  /** Used to auto-generate default monogram in the Avatars tab. */
  courseCode?: string | null;
  title?: string | null;
  fallbackKind?: CoverFallbackKind;
  /** Optional custom uploader; defaults to POST /api/upload. */
  onUploadImage?: (file: File) => Promise<string>;
}

async function defaultUploadCoverImage(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch('/api/upload', { method: 'POST', body: formData });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.url) {
    throw new Error(data?.error || 'Failed to upload cover image');
  }
  return data.url as string;
}

const TABS: ReadonlyArray<{ id: PickerTab; label: string; Icon: typeof ImagePlus }> = [
  { id: 'image', label: 'Upload Image', Icon: ImagePlus },
  { id: 'emoji', label: 'Emojis', Icon: Smile },
  { id: 'sticker', label: 'Stickers', Icon: Sparkles },
  { id: 'avatar', label: 'Avatars', Icon: Type },
];

export function MaterialCoverPicker({
  value,
  onChange,
  courseCode,
  title,
  fallbackKind = 'course',
  onUploadImage = defaultUploadCoverImage,
}: MaterialCoverPickerProps) {
  const parsed = parseCoverVisual(value);
  const initialTab: PickerTab =
    parsed.coverType === 'none' ? 'image' : (parsed.coverType as PickerTab);
  const [activeTab, setActiveTab] = useState<PickerTab>(initialTab);
  const [uploading, setUploading] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const defaultMonogram = buildDefaultMonogram(courseCode, title);
  const parsedAvatar =
    parsed.coverType === 'avatar'
      ? parseAvatarValue(parsed.coverValue)
      : { style: 'blue-soft' as CoverAvatarStyle, label: defaultMonogram };
  const [customMonogram, setCustomMonogram] = useState<string>(
    parsed.coverType === 'avatar' ? parsedAvatar.label : '',
  );
  const effectiveMonogram = (customMonogram.trim() || defaultMonogram).toUpperCase().slice(0, 4);

  const handleFile = async (file: File) => {
    const ext = file.name.toLowerCase().match(/\.[^.\\/]+$/)?.[0] ?? '';
    const rawType = file.type.toLowerCase();
    const normalizedType = rawType === 'image/jpg' ? 'image/jpeg' : rawType;
    const isAllowedType = ['image/png', 'image/jpeg', 'image/webp', 'image/gif'].includes(normalizedType);
    const isAllowedExt = ['.png', '.jpg', '.jpeg', '.webp', '.gif'].includes(ext);
    if (!isAllowedType && !(rawType === '' && isAllowedExt)) {
      toast.error('Please upload a PNG, JPG, WEBP, or GIF image.');
      return;
    }
    setUploading(true);
    try {
      const url = await onUploadImage(file);
      onChange(serializeCoverVisual({ coverType: 'image', coverValue: url }));
      toast.success('Cover image uploaded');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Cover upload failed');
    } finally {
      setUploading(false);
    }
  };

  const selectVisual = (coverType: CoverVisualType, coverValue: string) => {
    onChange(serializeCoverVisual({ coverType, coverValue }));
  };

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
      <div className="flex items-center justify-between gap-2">
        <label className="text-xs font-semibold text-slate-700">
          Cover Visual (Optional)
        </label>
        {parsed.coverType !== 'none' ? (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-slate-600 transition hover:bg-slate-200/70 hover:text-slate-900"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear / Use Default
          </button>
        ) : null}
      </div>

      {/* Live Preview + Tab Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="relative h-24 w-full shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-white sm:w-40">
          <MaterialCoverDisplay
            value={value}
            alt="Cover preview"
            fallbackKind={fallbackKind}
            compact
          />
        </div>

        <div className="min-w-0 flex-1 space-y-2.5">
          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Cover visual type">
            {TABS.map(({ id, label, Icon }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => setActiveTab(id)}
                  className={`inline-flex cursor-pointer items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium transition ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Tab 1: Upload Image */}
          {activeTab === 'image' ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragActive(true);
              }}
              onDragLeave={() => setDragActive(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragActive(false);
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleFile(dropped);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed px-3 py-4 text-center transition ${
                dragActive
                  ? 'border-blue-600 bg-blue-50'
                  : 'border-slate-300 bg-white hover:border-slate-400'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = '';
                }}
              />
              {uploading ? (
                <div className="inline-flex items-center gap-2 text-xs font-medium text-blue-600">
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  Uploading image...
                </div>
              ) : (
                <>
                  <p className="text-xs font-medium text-slate-700">
                    Click to upload or drag &amp; drop
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-500">PNG, JPG, WEBP, or GIF</p>
                </>
              )}
            </div>
          ) : null}

          {/* Tab 2: Emojis */}
          {activeTab === 'emoji' ? (
            <div className="grid grid-cols-8 gap-1.5">
              {COVER_EMOJIS.map((emoji) => {
                const selected = parsed.coverType === 'emoji' && parsed.coverValue === emoji;
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => selectVisual('emoji', emoji)}
                    aria-label={`Use emoji ${emoji}`}
                    aria-pressed={selected}
                    className={`flex h-9 cursor-pointer items-center justify-center rounded-lg text-lg transition ${
                      selected
                        ? 'bg-blue-50 ring-2 ring-blue-600'
                        : 'border border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Tab 3: Stickers */}
          {activeTab === 'sticker' ? (
            <div className="grid grid-cols-4 gap-2">
              {COVER_STICKERS.map(({ key, label }) => {
                const selected = parsed.coverType === 'sticker' && parsed.coverValue === key;
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => selectVisual('sticker', key)}
                    aria-label={`Use ${label} sticker`}
                    aria-pressed={selected}
                    title={label}
                    className={`flex h-12 cursor-pointer flex-col items-center justify-center rounded-lg p-1.5 transition ${
                      selected
                        ? 'bg-blue-50 ring-2 ring-blue-600'
                        : 'border border-slate-200 bg-white hover:border-slate-300'
                    }`}
                  >
                    <CoverStickerSvg stickerKey={key} className="h-8 w-8" />
                  </button>
                );
              })}
            </div>
          ) : null}

          {/* Tab 4: Avatars */}
          {activeTab === 'avatar' ? (
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={4}
                  value={customMonogram}
                  onChange={(e) => {
                    const next = e.target.value.toUpperCase().slice(0, 4);
                    setCustomMonogram(next);
                    if (parsed.coverType === 'avatar') {
                      selectVisual('avatar', `${parsedAvatar.style}:${next || defaultMonogram}`);
                    }
                  }}
                  placeholder={`Monogram (e.g. ${defaultMonogram})`}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/20"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                {COVER_AVATAR_STYLES.map(({ key, label }) => {
                  const selected =
                    parsed.coverType === 'avatar' && parsedAvatar.style === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => selectVisual('avatar', `${key}:${effectiveMonogram}`)}
                      aria-label={`Use ${label} avatar`}
                      aria-pressed={selected}
                      className={`h-14 cursor-pointer overflow-hidden rounded-lg transition ${
                        selected
                          ? 'bg-blue-50 ring-2 ring-blue-600'
                          : 'border border-slate-200 bg-white hover:border-slate-300'
                      }`}
                    >
                      <CoverAvatarBadge style={key} label={effectiveMonogram} compact />
                    </button>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
