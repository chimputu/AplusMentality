import { describe, expect, it } from 'vitest';
import {
  buildDefaultMonogram,
  parseAvatarValue,
  parseCoverVisual,
  serializeCoverVisual,
} from '@/lib/cover-visual';

describe('cover-visual helper', () => {
  it('keeps plain image URLs backward compatible', () => {
    expect(parseCoverVisual('https://example.com/cover.png')).toEqual({
      coverType: 'image',
      coverValue: 'https://example.com/cover.png',
    });
    expect(parseCoverVisual('/photos/bio111.png')).toEqual({
      coverType: 'image',
      coverValue: '/photos/bio111.png',
    });
    expect(serializeCoverVisual({ coverType: 'image', coverValue: '/photos/bio111.png' })).toBe(
      '/photos/bio111.png',
    );
  });

  it('round-trips emoji, sticker, avatar, and none values', () => {
    expect(parseCoverVisual(null)).toEqual({ coverType: 'none', coverValue: '' });
    expect(serializeCoverVisual({ coverType: 'none', coverValue: '' })).toBeNull();

    const emoji = serializeCoverVisual({ coverType: 'emoji', coverValue: '🧪' });
    expect(emoji).toBe('cover:emoji:🧪');
    expect(parseCoverVisual(emoji)).toEqual({ coverType: 'emoji', coverValue: '🧪' });

    const sticker = serializeCoverVisual({ coverType: 'sticker', coverValue: 'flask' });
    expect(sticker).toBe('cover:sticker:flask');
    expect(parseCoverVisual(sticker)).toEqual({ coverType: 'sticker', coverValue: 'flask' });
    expect(parseCoverVisual('cover:sticker:unknown')).toEqual({ coverType: 'none', coverValue: '' });

    const avatar = serializeCoverVisual({ coverType: 'avatar', coverValue: 'blue-soft:CHE' });
    expect(avatar).toBe('cover:avatar:blue-soft:CHE');
    expect(parseCoverVisual(avatar)).toEqual({ coverType: 'avatar', coverValue: 'blue-soft:CHE' });
    expect(parseAvatarValue('blue-soft:CHE')).toEqual({ style: 'blue-soft', label: 'CHE' });
  });

  it('builds monograms from course code or title', () => {
    expect(buildDefaultMonogram('CHE111')).toBe('CHE');
    expect(buildDefaultMonogram('ICT261')).toBe('ICT');
    expect(buildDefaultMonogram('', 'Cell Biology')).toBe('CB');
    expect(buildDefaultMonogram('', '')).toBe('A+');
  });
});
