'use client';
import { Button } from '@/components/ui/button';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState } from 'react';

const PdfDocument = dynamic(() => import('./PdfDocument'), {
  ssr: false,
  loading: () => <p className="p-8 text-center text-sm text-muted-foreground dark:text-gray-300">Preparing PDF viewer…</p>,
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
      <div className="mb-3 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 rounded-lg bg-muted p-2 dark:bg-card">
        <Button variant="ghost" className="min-w-11" type="button" onClick={() => changePage(pageNumber - 1)} disabled={pageNumber <= 1} aria-label="Previous PDF page">Previous</Button>
        <span aria-live="polite" className="min-w-20 sm:min-w-24 text-center text-xs sm:text-sm text-foreground dark:text-gray-200">Page {pageNumber}{pageCount ? ` of ${pageCount}` : ''}</span>
        <Button variant="ghost" className="min-w-11" type="button" onClick={() => changePage(pageNumber + 1)} disabled={pageCount > 0 && pageNumber >= pageCount} aria-label="Next PDF page">Next</Button>
        <span aria-hidden="true" className="mx-1 hidden sm:inline-block h-6 border-l border-control-border dark:border-gray-600" />
        <Button variant="ghost" className="min-w-11" type="button" onClick={() => setZoom((current) => Math.max(0.75, Number((current - 0.25).toFixed(2))))} disabled={zoom <= 0.75} aria-label="Zoom out">−</Button>
        <span className="min-w-12 text-center text-xs sm:text-sm text-foreground dark:text-gray-200">{Math.round(zoom * 100)}%</span>
        <Button variant="ghost" className="min-w-11" type="button" onClick={() => setZoom((current) => Math.min(2, Number((current + 0.25).toFixed(2))))} disabled={zoom >= 2} aria-label="Zoom in">+</Button>
      </div>
      <div className="max-w-full overflow-x-auto rounded-lg bg-gray-200 p-2 sm:p-5 dark:bg-card">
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