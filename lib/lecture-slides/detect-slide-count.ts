/**
 * Pure TypeScript slide / page count detector for `.pdf` and `.pptx` files.
 * Zero external dependencies — works instantaneously in both browser and Node.js.
 */

const PPTX_SLIDE_ENTRY_RE = /^ppt\/slides\/slide\d+\.xml$/i;
const PDF_PAGE_OBJ_RE = /\/Type\s*\/Page(?![sA-Za-z])/g;
const PDF_PAGES_COUNT_RE = /\/Type\s*\/Pages[\s\S]{0,200}?\/Count\s+(\d+)/g;

/**
 * Count pages in a PDF buffer.
 * First counts leaf `/Type /Page` dictionaries (excluding `/Type /Pages`),
 * and falls back to the largest `/Count N` declared in a `/Type /Pages` node.
 */
export function countPdfPages(buffer: ArrayBuffer | Uint8Array): number | null {
  try {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    const text = new TextDecoder('latin1').decode(bytes);

    const leafMatches = text.match(PDF_PAGE_OBJ_RE);
    if (leafMatches && leafMatches.length > 0) {
      return leafMatches.length;
    }

    let maxCount = 0;
    let match: RegExpExecArray | null;
    PDF_PAGES_COUNT_RE.lastIndex = 0;
    while ((match = PDF_PAGES_COUNT_RE.exec(text)) !== null) {
      const n = parseInt(match[1], 10);
      if (Number.isFinite(n) && n > maxCount) maxCount = n;
    }
    return maxCount > 0 ? maxCount : null;
  } catch {
    return null;
  }
}

/**
 * Count `ppt/slides/slide*.xml` entries inside a `.pptx` ZIP archive by
 * scanning the End of Central Directory (EOCD) record and Central Directory headers.
 */
export function countPptxSlides(buffer: ArrayBuffer | Uint8Array): number | null {
  try {
    const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);
    if (bytes.length < 22) return null;

    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

    // Find End of Central Directory signature (0x06054b50) scanning backwards.
    const minOffset = Math.max(0, bytes.length - 65557);
    let eocdOffset = -1;
    for (let i = bytes.length - 22; i >= minOffset; i--) {
      if (view.getUint32(i, true) === 0x06054b50) {
        eocdOffset = i;
        break;
      }
    }

    const slideNames = new Set<string>();
    const decoder = new TextDecoder('utf-8');

    if (eocdOffset !== -1) {
      const totalEntries = view.getUint16(eocdOffset + 10, true);
      let offset = view.getUint32(eocdOffset + 16, true);

      for (let i = 0; i < totalEntries && offset + 46 <= bytes.length; i++) {
        if (view.getUint32(offset, true) !== 0x02014b50) break;
        const nameLen = view.getUint16(offset + 28, true);
        const extraLen = view.getUint16(offset + 30, true);
        const commentLen = view.getUint16(offset + 32, true);
        const nameStart = offset + 46;
        const nameEnd = nameStart + nameLen;
        if (nameEnd > bytes.length) break;

        const name = decoder.decode(bytes.subarray(nameStart, nameEnd));
        if (PPTX_SLIDE_ENTRY_RE.test(name)) {
          slideNames.add(name.toLowerCase());
        }
        offset = nameEnd + extraLen + commentLen;
      }
    } else {
      // Fallback: scan local file headers (0x04034b50)
      for (let i = 0; i + 30 <= bytes.length; i++) {
        if (view.getUint32(i, true) === 0x04034b50) {
          const nameLen = view.getUint16(i + 26, true);
          const nameStart = i + 30;
          const nameEnd = nameStart + nameLen;
          if (nameEnd > bytes.length) break;
          const name = decoder.decode(bytes.subarray(nameStart, nameEnd));
          if (PPTX_SLIDE_ENTRY_RE.test(name)) {
            slideNames.add(name.toLowerCase());
          }
        }
      }
    }

    return slideNames.size > 0 ? slideNames.size : null;
  } catch {
    return null;
  }
}

/**
 * Automatically detect the total slide/page count from a browser `File`.
 * Returns `null` if the format is unsupported or parsing fails.
 */
export async function detectSlideCount(file: File): Promise<number | null> {
  const lower = file.name.toLowerCase();
  const isPdf = file.type === 'application/pdf' || lower.endsWith('.pdf');
  const isPptx =
    lower.endsWith('.pptx') ||
    file.type ===
      'application/vnd.openxmlformats-officedocument.presentationml.presentation';

  if (!isPdf && !isPptx) return null;

  try {
    const buffer = await file.arrayBuffer();
    if (isPdf) return countPdfPages(buffer);
    if (isPptx) return countPptxSlides(buffer);
    return null;
  } catch {
    return null;
  }
}
