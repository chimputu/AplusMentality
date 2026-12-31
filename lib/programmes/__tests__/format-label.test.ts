import { describe, expect, it } from 'vitest';
import { formatProgrammeLabel } from '../format-label';

describe('formatProgrammeLabel', () => {
  it('shows full name, short name, code, and faculty when all are provided', () => {
    expect(
      formatProgrammeLabel({
        name: 'Bachelor of Science in Natural Sciences',
        shortName: 'BSc NS',
        code: 'BSC-NS',
        faculty: { name: 'School of Natural Sciences' },
      }),
    ).toBe('Bachelor of Science in Natural Sciences (BSc NS) — Code: BSC-NS — School of Natural Sciences');
  });

  it('never renders (null) or (undefined) when code is missing', () => {
    expect(
      formatProgrammeLabel({
        name: 'Bachelor of Medicine and Bachelor of Surgery',
        code: null,
        shortName: null,
        faculty: null,
      }),
    ).toBe('Bachelor of Medicine and Bachelor of Surgery');
  });

  it('avoids repeating shortName when it matches the full name', () => {
    expect(
      formatProgrammeLabel({
        name: 'Law',
        shortName: 'law',
        code: 'LLB',
      }),
    ).toBe('Law — Code: LLB');
  });
});
