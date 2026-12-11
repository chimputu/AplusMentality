'use client';

import { useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, FileText, Loader2, RotateCw, Upload, X } from 'lucide-react';
import { MATERIAL_FILE_ACCEPT, MATERIAL_UPLOAD_PART_SIZE, getMaterialFileValidationError } from '@/lib/materials/schemas';
import { MaterialStatusBadge } from './MaterialStatusBadge';

export interface UploadMetadata {
  title: string;
  description: string;
  type: string;
  visibility: string;
  courseId: string;
  programmeId: string;
  replaceMaterialId: string;
  selectedStudentIds: string[];
  year: number | null;
  week: number | null;
  tags: string[];
  rightsToShare: boolean;
}

interface QueueItem {
  id: string;
  file: File;
  status: 'READY' | 'UPLOADING' | 'PENDING_REVIEW' | 'ERROR' | 'CANCELLED';
  progress: number;
  uploadId?: string;
  materialId?: string;
  parts: Record<string, string>;
  error?: string;
}

interface UploadQueueProps {
  metadata: UploadMetadata;
  maxFileBytes: number;
  maxFiles: number;
  metadataValid: boolean;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function responseError(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  if (typeof body === 'object' && body !== null && 'error' in body && typeof body.error === 'string') {
    return body.error;
  }
  return 'Upload request failed. Please retry.';
}

function uploadPart(
  id: string,
  url: string,
  body: Blob,
  fileSize: number,
  completedBytes: number,
  onProgress: (progress: number) => void,
  activeRequests: Map<string, XMLHttpRequest>,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open('PUT', url);
    activeRequests.set(id, xhr);
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) {
        onProgress(Math.min(99, Math.floor(((completedBytes + event.loaded) / fileSize) * 100)));
      }
    };
    xhr.onload = () => {
      activeRequests.delete(id);
      if (xhr.status < 200 || xhr.status >= 300) {
        reject(new Error('Storage rejected this file part.'));
        return;
      }
      const etag = xhr.getResponseHeader('ETag');
      if (!etag) {
        reject(new Error('Storage did not expose its ETag response header.'));
        return;
      }
      resolve(etag);
    };
    xhr.onerror = () => {
      activeRequests.delete(id);
      reject(new Error('Network error while uploading a file part.'));
    };
    xhr.onabort = () => {
      activeRequests.delete(id);
      reject(new DOMException('Upload cancelled.', 'AbortError'));
    };
    xhr.send(body);
  });
}

export function UploadQueue({ metadata, maxFileBytes, maxFiles, metadataValid }: UploadQueueProps) {
  const [items, setItems] = useState<QueueItem[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemsRef = useRef<QueueItem[]>([]);
  const activeRequests = useRef(new Map<string, XMLHttpRequest>());
  const cancelledIds = useRef(new Set<string>());

  function setQueue(next: QueueItem[]) {
    itemsRef.current = next;
    setItems(next);
  }

  function updateItem(id: string, changes: Partial<QueueItem>) {
    setQueue(itemsRef.current.map((item) => item.id === id ? { ...item, ...changes } : item));
  }

  function addFiles(fileList: FileList | File[]) {
    setError(null);
    const incoming = Array.from(fileList);
    const availableSlots = Math.max(0, maxFiles - itemsRef.current.length);
    const accepted: QueueItem[] = [];

    for (const file of incoming.slice(0, availableSlots)) {
      const validationError = getMaterialFileValidationError(file.name, file.type, file.size, maxFileBytes);
      if (validationError) {
        setError(`${file.name}: ${validationError}`);
        continue;
      }
      accepted.push({
        id: globalThis.crypto.randomUUID(),
        file,
        status: 'READY',
        progress: 0,
        parts: {},
      });
    }

    if (incoming.length > availableSlots) {
      setError(`You can queue at most ${maxFiles} files at a time.`);
    }
    if (accepted.length) setQueue([...itemsRef.current, ...accepted]);
    if (inputRef.current) inputRef.current.value = '';
  }

  async function uploadOne(itemId: string, uploadMetadata: UploadMetadata) {
    let item = itemsRef.current.find((entry) => entry.id === itemId);
    if (!item || item.status === 'PENDING_REVIEW' || item.status === 'UPLOADING') return;

    cancelledIds.current.delete(itemId);
    updateItem(itemId, { status: 'UPLOADING', error: undefined });
    item = itemsRef.current.find((entry) => entry.id === itemId);
    if (!item) return;

    try {
      let uploadId = item.uploadId;
      let materialId = item.materialId;
      const uploadedParts = { ...item.parts };

      if (!uploadId) {
        const intentResponse = await fetch('/api/materials/upload-intents', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            ...uploadMetadata,
            courseId: uploadMetadata.courseId || undefined,
            programmeId: uploadMetadata.programmeId || undefined,
            replaceMaterialId: uploadMetadata.replaceMaterialId || undefined,
            fileName: item.file.name,
            mimeType: item.file.type,
            sizeBytes: item.file.size,
          }),
        });
        if (!intentResponse.ok) throw new Error(await responseError(intentResponse));
        const intent = await intentResponse.json();
        uploadId = intent.uploadId as string;
        materialId = intent.materialId as string;
        updateItem(itemId, { uploadId, materialId });
      }

      if (cancelledIds.current.has(itemId)) {
        if (uploadId) await fetch(`/api/materials/upload-intents/${uploadId}`, { method: 'DELETE' });
        updateItem(itemId, { status: 'CANCELLED' });
        return;
      }

      const totalParts = Math.ceil(item.file.size / MATERIAL_UPLOAD_PART_SIZE);
      let completedBytes = Object.keys(uploadedParts).reduce((total, partNumber) => {
        const number = Number(partNumber);
        return total + Math.min(MATERIAL_UPLOAD_PART_SIZE, item.file.size - ((number - 1) * MATERIAL_UPLOAD_PART_SIZE));
      }, 0);

      for (let partNumber = 1; partNumber <= totalParts; partNumber += 1) {
        if (cancelledIds.current.has(itemId)) throw new DOMException('Upload cancelled.', 'AbortError');
        if (uploadedParts[String(partNumber)]) continue;

        const partResponse = await fetch(`/api/materials/upload-intents/${uploadId}/parts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ partNumber }),
        });
        if (!partResponse.ok) throw new Error(await responseError(partResponse));
        const { url } = await partResponse.json();
        if (cancelledIds.current.has(itemId)) throw new DOMException('Upload cancelled.', 'AbortError');
        const start = (partNumber - 1) * MATERIAL_UPLOAD_PART_SIZE;
        const end = Math.min(item.file.size, start + MATERIAL_UPLOAD_PART_SIZE);
        const partBody = item.file.slice(start, end);
        const etag = await uploadPart(
          itemId,
          url,
          partBody,
          item.file.size,
          completedBytes,
          (progress) => updateItem(itemId, { progress }),
          activeRequests.current,
        );
        uploadedParts[String(partNumber)] = etag;
        completedBytes += partBody.size;
        updateItem(itemId, { parts: { ...uploadedParts }, progress: Math.min(99, Math.floor((completedBytes / item.file.size) * 100)) });
      }

      if (cancelledIds.current.has(itemId)) throw new DOMException('Upload cancelled.', 'AbortError');
      const completionResponse = await fetch(`/api/materials/upload-intents/${uploadId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          parts: Object.entries(uploadedParts).map(([partNumber, etag]) => ({ partNumber: Number(partNumber), etag })),
        }),
      });
      if (!completionResponse.ok) throw new Error(await responseError(completionResponse));

      updateItem(itemId, { status: 'PENDING_REVIEW', progress: 100, uploadId, materialId, parts: uploadedParts });
    } catch (uploadError) {
      if (cancelledIds.current.has(itemId) || (uploadError instanceof DOMException && uploadError.name === 'AbortError')) {
        updateItem(itemId, { status: 'CANCELLED' });
      } else {
        updateItem(itemId, {
          status: 'ERROR',
          error: uploadError instanceof Error ? uploadError.message : 'Upload failed. Please retry.',
        });
      }
    } finally {
      activeRequests.current.delete(itemId);
    }
  }

  async function uploadAll() {
    if (isRunning || !metadataValid || !metadata.rightsToShare) return;
    setIsRunning(true);
    const snapshot = [...itemsRef.current];
    for (const item of snapshot) {
      if (item.status === 'READY' || item.status === 'ERROR') {
        await uploadOne(item.id, metadata);
      }
    }
    setIsRunning(false);
  }

  async function retryItem(itemId: string) {
    if (isRunning || !metadataValid) return;
    setIsRunning(true);
    await uploadOne(itemId, metadata);
    setIsRunning(false);
  }

  async function cancelItem(item: QueueItem) {
    cancelledIds.current.add(item.id);
    activeRequests.current.get(item.id)?.abort();
    if (item.uploadId) {
      await fetch(`/api/materials/upload-intents/${item.uploadId}`, { method: 'DELETE' }).catch(() => undefined);
    }
    updateItem(item.id, { status: 'CANCELLED' });
  }

  async function removeItem(item: QueueItem) {
    if (item.status === 'UPLOADING') await cancelItem(item);
    else if (item.uploadId && item.status === 'ERROR') {
      await fetch(`/api/materials/upload-intents/${item.uploadId}`, { method: 'DELETE' }).catch(() => undefined);
    }
    setQueue(itemsRef.current.filter((entry) => entry.id !== item.id));
  }

  const canStart = metadataValid && metadata.rightsToShare && items.some((item) => item.status === 'READY' || item.status === 'ERROR');

  return (
    <section className="space-y-4" aria-label="Upload queue">
      <div
        onDragOver={(event) => event.preventDefault()}
        onDrop={(event) => {
          event.preventDefault();
          addFiles(event.dataTransfer.files);
        }}
        className="rounded-xl border-2 border-dashed border-gray-300 bg-white p-5 text-center transition hover:border-blue-500 dark:border-gray-700 dark:bg-gray-900 sm:p-8"
      >
        <Upload className="mx-auto h-8 w-8 text-blue-600 dark:text-blue-400" aria-hidden="true" />
        <p className="mt-2 font-medium text-gray-900 dark:text-gray-100">Add learning files</p>
        <p className="mt-1 text-sm text-gray-600 dark:text-gray-400">
          Drop files here or choose from your device. Up to {maxFiles} files, {formatBytes(maxFileBytes)} each.
        </p>
        <label
          htmlFor="material-files"
          className="mt-4 inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 focus-within:outline-none focus-within:ring-2 focus-within:ring-blue-500 focus-within:ring-offset-2"
        >
          Choose files
        </label>
        <input
          ref={inputRef}
          id="material-files"
          type="file"
          multiple
          accept={MATERIAL_FILE_ACCEPT}
          className="sr-only"
          onChange={(event) => event.target.files && addFiles(event.target.files)}
        />
      </div>

      {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm text-rose-800 dark:bg-rose-950/40 dark:text-rose-200">{error}</p>}

      {items.length > 0 && (
        <div className="space-y-3" aria-live="polite">
          {items.map((item) => (
            <div key={item.id} className="rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-700 dark:bg-gray-900">
              <div className="flex items-start gap-3">
                <FileText className="mt-0.5 h-5 w-5 shrink-0 text-gray-500" aria-hidden="true" />
                <div className="min-w-0 flex-1">
                  <p className="break-words text-sm font-medium text-gray-900 dark:text-gray-100">{item.file.name}</p>
                  <p className="mt-0.5 text-xs text-gray-500 dark:text-gray-400">{formatBytes(item.file.size)}</p>
                  {item.status === 'PENDING_REVIEW' ? (
                    <div className="mt-2 space-y-2">
                      <MaterialStatusBadge status="PENDING_REVIEW" />
                      <p className="text-xs text-amber-800 dark:text-amber-200">
                        File is quarantined and unavailable until it passes a security scan.
                      </p>
                    </div>
                  ) : item.status === 'ERROR' ? (
                    <p role="alert" className="mt-2 flex items-center gap-1.5 text-xs text-rose-700 dark:text-rose-300">
                      <AlertCircle className="h-4 w-4" aria-hidden="true" />{item.error}
                    </p>
                  ) : item.status === 'CANCELLED' ? (
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">Upload cancelled</p>
                  ) : item.status === 'UPLOADING' ? (
                    <div className="mt-2 space-y-1">
                      <div className="h-2 overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800" role="progressbar" aria-label={`Uploading ${item.file.name}`} aria-valuenow={item.progress} aria-valuemin={0} aria-valuemax={100}>
                        <div className="h-full rounded-full bg-blue-600 transition-[width]" style={{ width: `${item.progress}%` }} />
                      </div>
                      <p className="text-xs text-gray-600 dark:text-gray-400">{item.progress}% uploaded</p>
                    </div>
                  ) : null}
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  {item.status === 'ERROR' && (
                    <button type="button" onClick={() => void retryItem(item.id)} disabled={isRunning || !metadataValid} className="inline-flex min-h-11 items-center gap-1 rounded-lg px-2.5 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:text-blue-300 dark:hover:bg-blue-950/40">
                      <RotateCw className="h-4 w-4" aria-hidden="true" /> Retry
                    </button>
                  )}
                  {item.status === 'UPLOADING' && (
                    <button type="button" onClick={() => void cancelItem(item)} className="min-h-11 rounded-lg px-2.5 text-sm font-medium text-rose-700 hover:bg-rose-50 dark:text-rose-300 dark:hover:bg-rose-950/40">
                      Cancel
                    </button>
                  )}
                  {item.status !== 'UPLOADING' && (
                    <button type="button" onClick={() => void removeItem(item)} aria-label={`Remove ${item.file.name}`} className="grid h-11 w-11 place-items-center rounded-lg text-gray-500 hover:bg-gray-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-gray-800">
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                  {item.status === 'PENDING_REVIEW' && <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label="Upload completed" />}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-gray-200 bg-white/95 px-4 py-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 dark:border-gray-800 dark:bg-gray-950/95">
        <button
          type="button"
          onClick={() => void uploadAll()}
          disabled={!canStart || isRunning}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 font-semibold text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
        >
          {isRunning ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Upload className="h-4 w-4" aria-hidden="true" />}
          {isRunning ? 'Uploading…' : 'Upload selected files'}
        </button>
        {!metadata.rightsToShare && <p className="mt-2 text-sm text-rose-700 dark:text-rose-300">Confirm your right to share before uploading.</p>}
      </div>
    </section>
  );
}