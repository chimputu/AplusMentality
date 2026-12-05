import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { UploadQueue, type UploadMetadata } from './UploadQueue';

const metadata: UploadMetadata = {
  title: 'Course notes',
  description: '',
  type: 'NOTES',
  visibility: 'COURSE',
  courseId: 'course-a',
  programmeId: 'programme-a',
  replaceMaterialId: '',
  selectedStudentIds: [],
  year: null,
  week: null,
  tags: [],
  rightsToShare: true,
};

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function createMockXhr(autoComplete: boolean) {
  const upload = { onprogress: null as ((event: ProgressEvent) => void) | null };
  const xhr = {
    upload,
    status: 200,
    open: vi.fn(),
    send: vi.fn(),
    abort: vi.fn(),
    getResponseHeader: vi.fn(() => '"part-etag"'),
    onload: null as ((event: ProgressEvent) => void) | null,
    onerror: null as ((event: ProgressEvent) => void) | null,
    onabort: null as ((event: ProgressEvent) => void) | null,
  } as unknown as XMLHttpRequest;

  xhr.send = vi.fn(() => {
    if (!autoComplete) return;
    upload.onprogress?.({ lengthComputable: true, loaded: 5 } as ProgressEvent);
    xhr.onload?.(new ProgressEvent('load'));
  });
  xhr.abort = vi.fn(() => xhr.onabort?.(new ProgressEvent('abort')));
  return xhr;
}

function addPlainTextFile() {
  const file = new File(['notes'], 'notes.txt', { type: 'text/plain' });
  fireEvent.change(screen.getByLabelText('Choose files'), { target: { files: [file] } });
}

afterEach(() => vi.unstubAllGlobals());

describe('UploadQueue', () => {
  it('rejects unsupported extensions and MIME types before upload', () => {
    render(<UploadQueue metadata={metadata} maxFileBytes={1024 * 1024} maxFiles={4} metadataValid />);
    const file = new File(['svg'], 'diagram.svg', { type: 'image/svg+xml' });

    fireEvent.change(screen.getByLabelText('Choose files'), { target: { files: [file] } });

    expect(screen.getByRole('alert')).toHaveTextContent('Unsupported file type');
    expect(screen.queryByText('diagram.svg')).not.toBeInTheDocument();
  });

  it('retries a failed multipart part and completes the upload', async () => {
    let partRequests = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = input.toString();
      if (url === '/api/materials/upload-intents') return jsonResponse({ uploadId: 'file-id', materialId: 'material-id', partSizeBytes: 8 * 1024 * 1024 }, 201);
      if (url.endsWith('/parts')) {
        partRequests += 1;
        return partRequests === 1 ? jsonResponse({ error: 'Temporary storage error.' }, 503) : jsonResponse({ url: 'https://private-storage.example/part' });
      }
      if (url.endsWith('/complete')) return jsonResponse({ status: 'QUARANTINED' }, 202);
      throw new Error(`Unexpected request: ${url}`);
    });
    const xhr = createMockXhr(true);
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('XMLHttpRequest', vi.fn(function MockXMLHttpRequest() { return xhr; }));

    render(<UploadQueue metadata={metadata} maxFileBytes={1024 * 1024} maxFiles={4} metadataValid />);
    addPlainTextFile();
    fireEvent.click(screen.getByRole('button', { name: 'Upload selected files' }));
    await screen.findByText('Temporary storage error.');

    fireEvent.click(screen.getByRole('button', { name: /Retry/ }));
    await screen.findByText('File is quarantined and unavailable until it passes a security scan.');

    expect(partRequests).toBe(2);
    expect(fetchMock).toHaveBeenCalledWith('/api/materials/upload-intents/file-id/complete', expect.objectContaining({ method: 'POST' }));
  });

  it('cancels the active multipart request and aborts its server intent', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = input.toString();
      if (url === '/api/materials/upload-intents') return jsonResponse({ uploadId: 'file-id', materialId: 'material-id', partSizeBytes: 8 * 1024 * 1024 }, 201);
      if (url.endsWith('/parts')) return jsonResponse({ url: 'https://private-storage.example/part' });
      if (url === '/api/materials/upload-intents/file-id' && init?.method === 'DELETE') return jsonResponse({ status: 'ABORTED' });
      throw new Error(`Unexpected request: ${url}`);
    });
    const xhr = createMockXhr(false);
    vi.stubGlobal('fetch', fetchMock);
    vi.stubGlobal('XMLHttpRequest', vi.fn(function MockXMLHttpRequest() { return xhr; }));

    render(<UploadQueue metadata={metadata} maxFileBytes={1024 * 1024} maxFiles={4} metadataValid />);
    addPlainTextFile();
    fireEvent.click(screen.getByRole('button', { name: 'Upload selected files' }));
    await screen.findByRole('button', { name: 'Cancel' });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    await waitFor(() => expect(screen.getByText('Upload cancelled')).toBeInTheDocument());
    expect(xhr.abort).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith('/api/materials/upload-intents/file-id', expect.objectContaining({ method: 'DELETE' }));
  });
});