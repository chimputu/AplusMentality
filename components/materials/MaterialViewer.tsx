'use client';
import { Button } from '@/components/ui/button';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Bookmark, Download, ExternalLink, FileDown } from 'lucide-react';
import PdfViewer from './PdfViewer';
import VideoPlayer from './VideoPlayer';
import ReportDialog from './ReportDialog';
import type { MaterialCatalogItem } from './types';
import { parseCsvPreview } from '@/lib/materials/viewer-utils';
import { appendOriginParam } from '@/lib/youtube-embed';

interface MaterialDetail extends MaterialCatalogItem {
  status: string;
  progress: { pageNumber: number | null; positionSeconds: number | null } | null;
}

const TEXT_PREVIEW_BYTES = 256 * 1024;

function isTextType(mimeType: string): boolean {
  return mimeType.startsWith('text/') || mimeType === 'application/csv';
}

function isCsvType(mimeType: string): boolean {
  return mimeType === 'text/csv' || mimeType === 'application/csv';
}

export default function MaterialViewer({ id }: { id: string }) {
  const [material, setMaterial] = useState<MaterialDetail | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [textPreview, setTextPreview] = useState('');
  const [loading, setLoading] = useState(true);
  const [previewError, setPreviewError] = useState('');
  const [savingBookmark, setSavingBookmark] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const fileId = material?.file?.id;
  const mimeType = material?.file?.mimeType ?? '';
  const fileSizeBytes = material?.file?.sizeBytes ?? 0;
  const showTextPreview = Boolean(previewUrl && material?.file && isTextType(mimeType) && fileSizeBytes <= TEXT_PREVIEW_BYTES);
  const canPreview = mimeType === 'application/pdf'
    || mimeType.startsWith('image/')
    || mimeType.startsWith('video/')
    || mimeType.startsWith('audio/')
    || (isTextType(mimeType) && fileSizeBytes <= TEXT_PREVIEW_BYTES);
  const previewLoading = Boolean(fileId && canPreview && !previewUrl && !previewError);
  const csvRows = useMemo(() => isCsvType(mimeType) ? parseCsvPreview(textPreview) : [], [mimeType, textPreview]);

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/materials/${encodeURIComponent(id)}`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(response.status === 404 ? 'This material is unavailable to your account.' : 'Material details could not be loaded.');
        setMaterial(await response.json() as MaterialDetail);
      })
      .catch((requestError: unknown) => {
        if (requestError instanceof DOMException && requestError.name === 'AbortError') return;
        setError(requestError instanceof Error ? requestError.message : 'Material details could not be loaded.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [id]);

  useEffect(() => {
    if (!fileId) return;
    const canPreview = mimeType === 'application/pdf'
      || mimeType.startsWith('image/')
      || mimeType.startsWith('video/')
      || mimeType.startsWith('audio/')
      || (isTextType(mimeType) && fileSizeBytes <= TEXT_PREVIEW_BYTES);
    if (!canPreview) return;

    const controller = new AbortController();
    fetch(`/api/materials/${encodeURIComponent(id)}/download?mode=preview`, { cache: 'no-store', signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error('Preview is unavailable. Use the download option instead.');
        const data = await response.json() as { url: string };
        if (isTextType(mimeType)) {
          const textResponse = await fetch(data.url, { cache: 'no-store', headers: { Range: 'bytes=0-262143' }, signal: controller.signal });
          if (textResponse.ok || textResponse.status === 206) setTextPreview((await textResponse.text()).slice(0, TEXT_PREVIEW_BYTES));
        }
        setPreviewUrl(data.url);
      })
      .catch((requestError: unknown) => {
        if (!(requestError instanceof DOMException && requestError.name === 'AbortError')) {
          setPreviewError(requestError instanceof Error ? requestError.message : 'Preview is unavailable.');
          setMessage(requestError instanceof Error ? requestError.message : 'Preview is unavailable.');
        }
      });
    return () => controller.abort();
  }, [id, fileId, mimeType, fileSizeBytes]);

  async function downloadFile() {
    setMessage('');
    try {
      const response = await fetch(`/api/materials/${encodeURIComponent(id)}/download`, { cache: 'no-store' });
      if (!response.ok) throw new Error('Download is temporarily unavailable.');
      const data = await response.json() as { url: string };
      window.location.assign(data.url);
    } catch (downloadError) {
      setMessage(downloadError instanceof Error ? downloadError.message : 'Download is temporarily unavailable.');
    }
  }

  async function toggleBookmark() {
    if (!material) return;
    setSavingBookmark(true);
    setMessage('');
    try {
      const response = await fetch(`/api/materials/${encodeURIComponent(id)}/bookmark`, {
        method: material.isBookmarked ? 'DELETE' : 'PUT',
      });
      if (!response.ok) throw new Error(response.status === 401 ? 'Sign in to save this material.' : 'Bookmark could not be updated.');
      setMaterial((current) => current ? { ...current, isBookmarked: !current.isBookmarked } : current);
    } catch (bookmarkError) {
      setMessage(bookmarkError instanceof Error ? bookmarkError.message : 'Bookmark could not be updated.');
    } finally {
      setSavingBookmark(false);
    }
  }

  function savePageProgress(pageNumber: number) {
    void fetch(`/api/materials/${encodeURIComponent(id)}/progress`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pageNumber }),
    });
    setMaterial((current) => current ? { ...current, progress: { ...current.progress, pageNumber, positionSeconds: current.progress?.positionSeconds ?? null } } : current);
  }

  if (loading) return <main className="mx-auto max-w-page animate-pulse px-4 py-8"><div className="h-8 w-64 rounded bg-gray-200 dark:bg-card" /><div className="mt-6 h-[60vh] rounded-xl bg-muted dark:bg-card" /></main>;
  if (error || !material) return <main className="mx-auto max-w-narrow px-4 py-10"><p role="alert" className="rounded-lg border border-destructive/40 bg-red-50 p-4 text-destructive dark:border-red-900 dark:bg-red-950 dark:text-red-200">{error || 'Material not found.'}</p><Link href="/materials" className="mt-5 inline-flex min-h-11 items-center gap-2 text-sm font-medium text-primary hover:underline dark:text-blue-300"><ArrowLeft className="h-4 w-4" />Back to materials</Link></main>;

  return (
    <main className="mx-auto w-full max-w-[1600px] px-4 py-5 sm:px-6 lg:px-8">
      <Link href="/materials" className="mb-4 inline-flex min-h-11 items-center gap-2 rounded-md text-sm font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:text-blue-300"><ArrowLeft className="h-4 w-4" />Back to library</Link>
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] xl:grid-cols-[minmax(0,1fr)_22rem]">
        <section className="min-w-0">
          <header className="mb-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{material.type.replaceAll('_', ' ')}</p>
            <h1 className="mt-1 break-words text-2xl font-bold text-gray-950 dark:text-white sm:text-3xl">{material.title}</h1>
            {material.course && <p className="mt-2 text-sm text-muted-foreground dark:text-gray-300">{material.course.code} · {material.course.title}</p>}
          </header>

          <div className="min-h-[50vh] rounded-xl border border-border bg-white p-3 dark:border-border dark:bg-card sm:p-5">
            {previewLoading && <p role="status" className="py-8 text-center text-sm text-muted-foreground dark:text-gray-300">Preparing secure preview…</p>}
            {!previewLoading && material.externalUrl && (
              <div className="aspect-video overflow-hidden rounded-lg bg-black">
                <iframe
                  src={appendOriginParam(material.externalUrl)}
                  title={`Embedded video: ${material.title}`}
                  loading="lazy"
                  referrerPolicy="strict-origin-when-cross-origin"
                  allow="accelerometer; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            )}
            {!previewLoading && previewUrl && mimeType === 'application/pdf' && <PdfViewer url={previewUrl} initialPage={material.progress?.pageNumber} onPageChange={savePageProgress} />}
            {!previewLoading && previewUrl && mimeType.startsWith('image/') && (
              <div className="relative mx-auto aspect-[4/3] w-full max-w-5xl overflow-hidden rounded-lg bg-muted dark:bg-card">
                <Image src={previewUrl} alt={material.title} fill unoptimized sizes="(max-width: 768px) 100vw, (max-width: 1280px) 70vw, 1024px" className="object-contain" />
              </div>
            )}
            {!previewLoading && previewUrl && mimeType.startsWith('video/') && <VideoPlayer materialId={id} src={previewUrl} initialPosition={material.progress?.positionSeconds ?? 0} />}
            {!previewLoading && previewUrl && mimeType.startsWith('audio/') && <audio controls preload="metadata" src={previewUrl} className="w-full">Your browser does not support audio playback.</audio>}
            {!previewLoading && showTextPreview && (
              isCsvType(mimeType) && csvRows.length > 0 ? (
                <div tabIndex={0} role="region" aria-label="CSV preview" className="max-h-[70vh] overflow-auto rounded-lg border border-border">
                  <table className="min-w-full divide-y divide-border text-left text-sm dark:divide-gray-700">
                    <caption className="sr-only">CSV file preview; showing at most 100 rows and 20 columns</caption>
                    <thead className="bg-muted dark:bg-card"><tr>{csvRows[0].map((cell, index) => <th key={index} scope="col" className="max-w-xs px-3 py-2 font-semibold text-foreground">{cell || `Column ${index + 1}`}</th>)}</tr></thead>
                    <tbody className="divide-y divide-border dark:divide-gray-700">{csvRows.slice(1).map((row, rowIndex) => <tr key={rowIndex}>{csvRows[0].map((_, columnIndex) => <td key={columnIndex} className="max-w-xs break-words px-3 py-2 text-foreground">{row[columnIndex] ?? ''}</td>)}</tr>)}</tbody>
                  </table>
                </div>
              ) : (
                <pre className="max-h-[70vh] overflow-auto whitespace-pre-wrap break-words rounded-lg bg-muted p-4 text-sm text-foreground dark:bg-gray-950 dark:text-gray-100">{textPreview || 'This file is empty.'}</pre>
              )
            )}
            {!previewLoading && !material.externalUrl && !previewUrl && (
              <div className="flex min-h-[45vh] flex-col items-center justify-center gap-3 text-center">
                <FileDown className="h-12 w-12 text-muted-foreground" aria-hidden="true" />
                <p className="max-w-md text-sm text-muted-foreground dark:text-gray-300">This format uses secure download-only access. The original file stays private and is not sent to an external viewer.</p>
                <Button variant="ghost" type="button" onClick={downloadFile}><Download className="h-4 w-4" />Download file</Button>
              </div>
            )}
            {message && <p role="status" className="mt-3 text-sm text-warning dark:text-amber-200">{message}</p>}
          </div>

          {material.description && <section className="mt-5"><h2 className="text-lg font-semibold text-foreground">About this material</h2><p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-foreground">{material.description}</p></section>}
        </section>

        <aside className="h-fit rounded-xl border border-border bg-white p-4 dark:border-border dark:bg-card lg:sticky lg:top-4">
          <h2 className="text-base font-semibold text-foreground">Material details</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div><dt className="text-muted-foreground">Visibility</dt><dd className="mt-0.5 text-foreground">{material.visibility.replaceAll('_', ' ').toLowerCase()}</dd></div>
            {material.year && <div><dt className="text-muted-foreground">Year</dt><dd className="mt-0.5 text-foreground">{material.year}</dd></div>}
            {material.week && <div><dt className="text-muted-foreground">Week</dt><dd className="mt-0.5 text-foreground">{material.week}</dd></div>}
            {material.file && <div><dt className="text-muted-foreground">File</dt><dd className="mt-0.5 break-all text-foreground">{material.file.originalName}</dd></div>}
            {material.file && <div><dt className="text-muted-foreground">Size</dt><dd className="mt-0.5 text-foreground">{(material.file.sizeBytes / (1024 * 1024)).toFixed(1)} MiB</dd></div>}
          </dl>
          <div className="mt-5 flex flex-col gap-2">
            {material.file && <Button variant="ghost" type="button" onClick={downloadFile}><Download className="h-4 w-4" />Download</Button>}
            <button type="button" onClick={toggleBookmark} disabled={savingBookmark} aria-pressed={material.isBookmarked} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-control-border px-3 text-sm font-semibold text-gray-800 disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-gray-600 dark:text-gray-100"><Bookmark className="h-4 w-4" aria-hidden="true" />{material.isBookmarked ? 'Saved' : 'Save material'}</button>
            <ReportDialog materialId={id} />
            {material.externalUrl && <a href={material.externalUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-control-border px-3 text-sm font-semibold text-gray-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring dark:border-gray-600 dark:text-gray-100"><ExternalLink className="h-4 w-4" />Open video source</a>}
          </div>
          {material.tags.length > 0 && <div className="mt-5"><h3 className="text-sm font-semibold text-foreground">Tags</h3><ul className="mt-2 flex flex-wrap gap-2">{material.tags.map((tag) => <li key={tag.id} className="rounded-full bg-muted px-2.5 py-1 text-xs text-foreground dark:bg-card dark:text-gray-300">{tag.name}</li>)}</ul></div>}
        </aside>
      </div>
    </main>
  );
}