import { describe, expect, it } from 'vitest';
import { parseCsvPreview } from './viewer-utils';

describe('parseCsvPreview', () => {
  it('handles quoted commas, escaped quotes, and embedded newlines as text', () => {
    expect(parseCsvPreview('name,note\n"Smith, Jane","said ""hello""\nagain"')).toEqual([
      ['name', 'note'],
      ['Smith, Jane', 'said "hello"\nagain'],
    ]);
  });

  it('caps preview rows and columns', () => {
    const csv = Array.from({ length: 110 }, (_, index) => `${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},${index},extra`).join('\n');
    const rows = parseCsvPreview(csv);

    expect(rows).toHaveLength(101);
    expect(rows[0]).toHaveLength(20);
    expect(rows[0]).not.toContain('extra');
  });
});