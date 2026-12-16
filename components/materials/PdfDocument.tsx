'use client';

import { Document, Page, pdfjs } from 'react-pdf';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import 'react-pdf/dist/Page/TextLayer.css';

pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();

export default function PdfDocument({
  url,
  pageNumber,
  width,
  onLoadSuccess,
  onLoadError,
}: {
  url: string;
  pageNumber: number;
  width: number;
  onLoadSuccess: (pageCount: number) => void;
  onLoadError: () => void;
}) {
  return (
    <Document
      file={url}
      onLoadSuccess={({ numPages }) => onLoadSuccess(numPages)}
      onLoadError={onLoadError}
      loading={<p className="p-8 text-center text-sm text-muted-foreground dark:text-gray-300">Loading PDF…</p>}
      error={<p role="alert" className="p-8 text-center text-sm text-red-700 dark:text-red-300">This PDF could not be displayed. Use the download option instead.</p>}
    >
      <Page pageNumber={pageNumber} width={width} renderTextLayer renderAnnotationLayer />
    </Document>
  );
}