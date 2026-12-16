'use client';

import { BookOpen, Download, ExternalLink, Info } from 'lucide-react';

interface LegalAccessLinksProps {
  readUrl: string | null;
  downloadPdfUrl: string | null;
  downloadEpubUrl: string | null;
  source: 'gutenberg' | 'openlibrary';
}

export default function LegalAccessLinks({
  readUrl,
  downloadPdfUrl,
  downloadEpubUrl,
  source,
}: LegalAccessLinksProps) {
  const hasDownload = !!(downloadPdfUrl || downloadEpubUrl);
  const isGutenberg = source === 'gutenberg';

  return (
    <div className="bg-card rounded-xl border border-border p-6">
      <h2 className="font-semibold text-foreground mb-4 flex items-center gap-2">
        <BookOpen className="w-5 h-5 text-primary" />
        Legal Access Options
      </h2>

      {/* Read online */}
      {readUrl && (
        <a
          href={readUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between w-full px-4 py-3 bg-primary-light hover:bg-info-bg dark:hover:bg-blue-900/30 border border-primary/30 dark:border-primary/30 rounded-lg transition mb-3 group"
        >
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-primary dark:text-primary" />
            <div>
              <p className="font-medium text-primary dark:text-blue-300 text-sm">
                Read online
              </p>
              <p className="text-xs text-primary dark:text-primary">
                {isGutenberg
                  ? 'Read on Project Gutenberg'
                  : 'View on Open Library'}
              </p>
            </div>
          </div>
          <ExternalLink className="w-4 h-4 text-primary dark:text-primary group-hover:translate-x-0.5 transition" />
        </a>
      )}

      {/* Download PDF */}
      {downloadPdfUrl && (
        <a
          href={downloadPdfUrl}
          target="_blank"
          rel="noopener noreferrer"
          download
          className="flex items-center justify-between w-full px-4 py-3 bg-success-bg hover:bg-success-bg dark:hover:bg-green-900/30 border border-success/30 dark:border-success/30 rounded-lg transition mb-3 group"
        >
          <div className="flex items-center gap-3">
            <Download className="w-5 h-5 text-success" />
            <div>
              <p className="font-medium text-success dark:text-green-300 text-sm">
                Download PDF
              </p>
              <p className="text-xs text-success">
                Public domain
              </p>
            </div>
          </div>
          <Download className="w-4 h-4 text-success group-hover:translate-y-0.5 transition" />
        </a>
      )}

      {/* Download EPUB */}
      {downloadEpubUrl && (
        <a
          href={downloadEpubUrl}
          target="_blank"
          rel="noopener noreferrer"
          download
          className="flex items-center justify-between w-full px-4 py-3 bg-success-bg hover:bg-success-bg dark:hover:bg-green-900/30 border border-success/30 dark:border-success/30 rounded-lg transition mb-3 group"
        >
          <div className="flex items-center gap-3">
            <Download className="w-5 h-5 text-success" />
            <div>
              <p className="font-medium text-success dark:text-green-300 text-sm">
                Download EPUB
              </p>
              <p className="text-xs text-success">
                For e-readers
              </p>
            </div>
          </div>
          <Download className="w-4 h-4 text-success group-hover:translate-y-0.5 transition" />
        </a>
      )}

      {/* No legal download available */}
      {!hasDownload && (
        <div className="flex items-start gap-3 px-4 py-3 bg-muted/30 rounded-control border border-control-border">
          <Info className="w-5 h-5 text-muted-foreground flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-medium text-foreground">
              Availability varies — view legal access options
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              This book is only available for browsing. Full-text access may
              require purchase or a library membership.
            </p>
          </div>
        </div>
      )}

      {/* Footer note */}
      <p className="text-caption text-muted-foreground mt-4 leading-relaxed">
        All resources shown here are from legitimate public-domain or openly
        licensed sources. A+ Mentality does not host or mirror copyrighted
        material.
      </p>
    </div>
  );
}