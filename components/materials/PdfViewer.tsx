'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

const PdfDocument = dynamic(() => import('./PdfDocument'), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm text-gray-600 dark:text-gray-300">Preparing PDF viewer…</p>,
});

export default function PdfViewer({ url, initialPage, onPageChange }: {
  url: string;
  initialPage?: number | null;
  onPageChange: (pageNumber: number) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [pageCount, setPageCount] = useState(0);
  const [pageNumber, setPageNumber] = useState(initialPage ?? 1);
  const [width, setWidth] = useState(300);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const resizeObserver = new ResizeObserver((entries) => {
      const availableWidth = entries[0]?.contentRect.width ?? 300;
      setWidth(Math.max(220, Math.min(availableWidth - 28, 960)));
    });
    resizeObserver.observe(element);
    return () => resizeObserver.disconnect();
  }, []);

  function changePage(nextPage: number) {
    const clampedPage = Math.max(1, Math.min(pageCount || 1, nextPage));
    setPageNumber(clampedPage);
    onPageChange(clampedPage);
  }

  return (
    <section ref={containerRef} aria-label="PDF reader" className="min-w-0 max-w-full">
      <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-lg bg-gray-100 p-2 dark:bg-gray-800">
        <button type="button" onClick={() => changePage(pageNumber - 1)} disabled={pageNumber <= 1} aria-label="Previous PDF page" className="min-h-11 min-w-11 rounded-md px-3 text-sm font-medium disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">Previous</button>
        <span aria-live="polite" className="min-w-20 sm:min-w-24 text-center text-xs sm:text-sm text-gray-700 dark:text-gray-200">Page {pageNumber}{pageCount ? ` of ${pageCount}` : ''}</span>
        <button type="button" onClick={() => changePage(pageNumber + 1)} disabled={pageCount > 0 && pageNumber >= pageCount} aria-label="Next PDF page" className="min-h-11 min-w-11 rounded-md px-3 text-sm font-medium disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">Next</button>
        <span aria-hidden="true" className="mx-1 hidden sm:inline-block h-6 border-l border-gray-300 dark:border-gray-600" />
        <button type="button" onClick={() => setZoom((current) => Math.max(0.75, Number((current - 0.25).toFixed(2))))} disabled={zoom <= 0.75} aria-label="Zoom out" className="min-h-11 min-w-11 rounded-md text-lg font-semibold disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">−</button>
        <span className="min-w-12 text-center text-xs sm:text-sm text-gray-700 dark:text-gray-200">{Math.round(zoom * 100)}%</span>
        <button type="button" onClick={() => setZoom((current) => Math.min(2, Number((current + 0.25).toFixed(2))))} disabled={zoom >= 2} aria-label="Zoom in" className="min-h-11 min-w-11 rounded-md text-lg font-semibold disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">+</button>
      </div>
      <div className="max-w-full overflow-x-auto rounded-lg bg-gray-200 p-2 sm:p-5 dark:bg-gray-800">
        <div className="mx-auto w-fit max-w-full shadow-lg">
          <PdfDocument
            url={url}
            pageNumber={pageNumber}
            width={width * zoom}
            onLoadSuccess={(count) => {
              setPageCount(count);
              setPageNumber((current) => Math.min(Math.max(1, current), count));
            }}
            onLoadError={() => setPageCount(0)}
          />
        </div>
      </div>
    </section>
  );
}