export type CoverVisualType = 'none' | 'image' | 'emoji' | 'sticker' | 'avatar';

export interface CoverVisual {
  coverType: CoverVisualType;
  coverValue: string;
}

export const COVER_EMOJIS = [
  '📚',
  '💻',
  '🧪',
  '🧬',
  '⚛️',
  '📐',
  '🔬',
  '📊',
  '📝',
  '🎓',
  '💡',
  '🧠',
  '⚙️',
  '🌍',
  '📖',
  '🏛️',
] as const;

export type CoverStickerKey =
  | 'flask'
  | 'code'
  | 'atom'
  | 'calculator'
  | 'slides'
  | 'exam'
  | 'microscope'
  | 'book';

export const COVER_STICKERS: ReadonlyArray<{ key: CoverStickerKey; label: string }> = [
  { key: 'flask', label: 'Flask' },
  { key: 'code', label: 'Code Brackets' },
  { key: 'atom', label: 'Atom' },
  { key: 'calculator', label: 'Calculator' },
  { key: 'slides', label: 'Slide Deck' },
  { key: 'exam', label: 'Exam Sheet' },
  { key: 'microscope', label: 'Microscope' },
  { key: 'book', label: 'Open Book' },
];

export type CoverAvatarStyle =
  | 'slate-solid'
  | 'slate-soft'
  | 'blue-soft'
  | 'grid-blue'
  | 'diagonal-slate'
  | 'ring-blue';

export const COVER_AVATAR_STYLES: ReadonlyArray<{ key: CoverAvatarStyle; label: string }> = [
  { key: 'blue-soft', label: 'Soft Blue' },
  { key: 'slate-soft', label: 'Soft Slate' },
  { key: 'slate-solid', label: 'Dark Slate' },
  { key: 'grid-blue', label: 'Blue Grid' },
  { key: 'diagonal-slate', label: 'Diagonal' },
  { key: 'ring-blue', label: 'Blue Ring' },
];

const VALID_STICKER_KEYS = new Set<string>(COVER_STICKERS.map((s) => s.key));
const VALID_AVATAR_STYLES = new Set<string>(COVER_AVATAR_STYLES.map((s) => s.key));

/**
 * Generates a short 2–4 character uppercase monogram from a course code or title.
 * Example: "CHE111" -> "CHE", "ICT261" -> "ICT", "Cell Biology" -> "CB".
 */
export function buildDefaultMonogram(code?: string | null, title?: string | null): string {
  const cleanCode = (code ?? '').trim().toUpperCase();
  if (cleanCode) {
    const letters = cleanCode.replace(/[^A-Z]/g, '');
    if (letters.length >= 2) return letters.slice(0, 4);
    const alnum = cleanCode.replace(/[^A-Z0-9]/g, '');
    if (alnum.length > 0) return alnum.slice(0, 4);
  }
  const cleanTitle = (title ?? '').trim();
  if (cleanTitle) {
    const words = cleanTitle.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return (words[0][0] + words[1][0]).toUpperCase();
    }
    return cleanTitle.replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'A+';
  }
  return 'A+';
}

/**
 * Parses a stored thumbnail / thumbnailUrl string into structured CoverVisual.
 * Fully backward-compatible with plain image URLs (https://..., /photos/..., etc.).
 */
export function parseCoverVisual(raw?: string | null): CoverVisual {
  const trimmed = (raw ?? '').trim();
  if (!trimmed) {
    return { coverType: 'none', coverValue: '' };
  }
  if (trimmed.startsWith('cover:emoji:')) {
    const value = trimmed.slice('cover:emoji:'.length).trim();
    return value ? { coverType: 'emoji', coverValue: value } : { coverType: 'none', coverValue: '' };
  }
  if (trimmed.startsWith('cover:sticker:')) {
    const value = trimmed.slice('cover:sticker:'.length).trim();
    return VALID_STICKER_KEYS.has(value)
      ? { coverType: 'sticker', coverValue: value }
      : { coverType: 'none', coverValue: '' };
  }
  if (trimmed.startsWith('cover:avatar:')) {
    const value = trimmed.slice('cover:avatar:'.length).trim();
    return value ? { coverType: 'avatar', coverValue: value } : { coverType: 'none', coverValue: '' };
  }
  return { coverType: 'image', coverValue: trimmed };
}

/**
 * Serializes a CoverVisual back into a single nullable string column
 * (Course.thumbnail, LectureSlide.thumbnailUrl, PastPaper.thumbnailUrl).
 */
export function serializeCoverVisual(visual: CoverVisual): string | null {
  const val = visual.coverValue.trim();
  if (visual.coverType === 'none' || !val) {
    return null;
  }
  if (visual.coverType === 'image') {
    return val;
  }
  return `cover:${visual.coverType}:${val}`;
}

export function parseAvatarValue(value: string): { style: CoverAvatarStyle; label: string } {
  const idx = value.indexOf(':');
  if (idx === -1) {
    return { style: 'blue-soft', label: value.slice(0, 4).toUpperCase() || 'A+' };
  }
  const styleCandidate = value.slice(0, idx);
  const label = value.slice(idx + 1).trim().toUpperCase().slice(0, 4) || 'A+';
  return {
    style: VALID_AVATAR_STYLES.has(styleCandidate) ? (styleCandidate as CoverAvatarStyle) : 'blue-soft',
    label,
  };
}
