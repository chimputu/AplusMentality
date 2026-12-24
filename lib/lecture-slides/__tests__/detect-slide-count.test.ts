import { describe, expect, it } from 'vitest';
import { countPdfPages, countPptxSlides } from '../detect-slide-count';

function buildMinimalZip(entryNames: string[]): Uint8Array {
  const encoder = new TextEncoder();
  const chunks: number[] = [];
  const centralDir: number[] = [];

  const pushU16 = (arr: number[], n: number) => {
    arr.push(n & 0xff, (n >> 8) & 0xff);
  };
  const pushU32 = (arr: number[], n: number) => {
    arr.push(n & 0xff, (n >> 8) & 0xff, (n >> 16) & 0xff, (n >> 24) & 0xff);
  };

  for (const name of entryNames) {
    const nameBytes = encoder.encode(name);
    const localOffset = chunks.length;

    // Local file header (0x04034b50)
    pushU32(chunks, 0x04034b50);
    pushU16(chunks, 20); // version
    pushU16(chunks, 0); // flags
    pushU16(chunks, 0); // method
    pushU16(chunks, 0); // mod time
    pushU16(chunks, 0); // mod date
    pushU32(chunks, 0); // crc32
    pushU32(chunks, 0); // compressed size
    pushU32(chunks, 0); // uncompressed size
    pushU16(chunks, nameBytes.length);
    pushU16(chunks, 0); // extra length
    chunks.push(...nameBytes);

    // Central directory header (0x02014b50)
    pushU32(centralDir, 0x02014b50);
    pushU16(centralDir, 20);
    pushU16(centralDir, 20);
    pushU16(centralDir, 0);
    pushU16(centralDir, 0);
    pushU16(centralDir, 0);
    pushU16(centralDir, 0);
    pushU32(centralDir, 0);
    pushU32(centralDir, 0);
    pushU32(centralDir, 0);
    pushU16(centralDir, nameBytes.length);
    pushU16(centralDir, 0);
    pushU16(centralDir, 0);
    pushU16(centralDir, 0);
    pushU16(centralDir, 0);
    pushU32(centralDir, 0);
    pushU32(centralDir, localOffset);
    centralDir.push(...nameBytes);
  }

  const cdOffset = chunks.length;
  chunks.push(...centralDir);

  // End of Central Directory (0x06054b50)
  pushU32(chunks, 0x06054b50);
  pushU16(chunks, 0);
  pushU16(chunks, 0);
  pushU16(chunks, entryNames.length);
  pushU16(chunks, entryNames.length);
  pushU32(chunks, centralDir.length);
  pushU32(chunks, cdOffset);
  pushU16(chunks, 0);

  return new Uint8Array(chunks);
}

describe('detect-slide-count', () => {
  it('counts leaf /Type /Page objects in a PDF and ignores /Type /Pages', () => {
    const samplePdf = new TextEncoder().encode(
      `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R 4 0 R 5 0 R] /Count 3 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R >> endobj
4 0 obj << /Type /Page /Parent 2 0 R >> endobj
5 0 obj << /Type /Page /Parent 2 0 R >> endobj`
    );
    expect(countPdfPages(samplePdf)).toBe(3);
  });

  it('falls back to /Count in /Type /Pages when leaf objects are compressed', () => {
    const samplePdf = new TextEncoder().encode(
      `%PDF-1.5 2 0 obj << /Type /Pages /Count 24 >> endobj`
    );
    expect(countPdfPages(samplePdf)).toBe(24);
  });

  it('counts ppt/slides/slide*.xml entries in a minimal PPTX zip archive', () => {
    const zip = buildMinimalZip([
      '[Content_Types].xml',
      'ppt/presentation.xml',
      'ppt/slides/slide1.xml',
      'ppt/slides/slide2.xml',
      'ppt/slides/slide3.xml',
      'ppt/slides/slide4.xml',
      'ppt/slides/_rels/slide1.xml.rels',
      'ppt/slideLayouts/slideLayout1.xml',
    ]);
    expect(countPptxSlides(zip)).toBe(4);
  });

  it('returns null for empty or unrecognized bytes', () => {
    expect(countPdfPages(new Uint8Array([]))).toBeNull();
    expect(countPptxSlides(new Uint8Array([1, 2, 3]))).toBeNull();
  });
});
