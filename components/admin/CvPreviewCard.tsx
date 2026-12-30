'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Download, ExternalLink, Eye, EyeOff, FileText } from 'lucide-react';
import { Button, buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface CvPreviewCardProps {
  applicantName: string;
  cvUrl: string;
}

function getFileKind(url: string): 'image' | 'pdf' | 'other' {
  const clean = url.split('?')[0]?.toLowerCase() ?? '';
  if (/\.(png|jpe?g|webp|gif)$/.test(clean)) return 'image';
  if (/\.pdf$/.test(clean)) return 'pdf';
  return 'other';
}

export function CvPreviewCard({ applicantName, cvUrl }: CvPreviewCardProps) {
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileKind = getFileKind(cvUrl);
  const typeLabel =
    fileKind === 'pdf'
      ? 'PDF Document'
      : fileKind === 'image'
        ? 'Image Document'
        : 'CV / Resume File';

  const inlinePreviewUrl = cvUrl.startsWith('/api/tutor-applications/')
    ? `${cvUrl}${cvUrl.includes('?') ? '&' : '?'}inline=1`
    : cvUrl;

  return (
    <div className="md:col-span-2 bg-card rounded-2xl shadow-sm border border-border p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <FileText className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <h2 className="font-semibold text-foreground truncate">
              CV / Resume
            </h2>
            <p className="text-xs text-muted-foreground truncate">
              {applicantName} · {typeLabel}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant={previewOpen ? 'secondary' : 'default'}
            size="sm"
            onClick={() => setPreviewOpen((v) => !v)}
          >
            {previewOpen ? (
              <>
                <EyeOff className="h-4 w-4" aria-hidden="true" />
                Hide Preview
              </>
            ) : (
              <>
                <Eye className="h-4 w-4" aria-hidden="true" />
                Preview CV
              </>
            )}
          </Button>
          <a
            href={inlinePreviewUrl}
            target="_blank"
            rel="noopener noreferrer"
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Open
          </a>
          <a
            href={cvUrl}
            download
            className={cn(buttonVariants({ variant: 'outline', size: 'sm' }))}
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download
          </a>
        </div>
      </div>

      {previewOpen && (
        <div className="mt-4 space-y-2">
          {fileKind === 'image' ? (
            <div className="relative overflow-hidden rounded-xl border border-border bg-muted p-2">
              <Image
                src={inlinePreviewUrl}
                alt={`${applicantName} CV`}
                width={900}
                height={1200}
                unoptimized
                className="mx-auto max-h-[560px] w-auto rounded-lg object-contain"
              />
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border bg-muted">
              <iframe
                src={inlinePreviewUrl}
                title={`${applicantName} CV Preview`}
                className="h-[520px] w-full bg-white"
              />
            </div>
          )}
          <p className="text-xs text-muted-foreground">
            If the document does not display inline on your device, use{' '}
            <a
              href={cvUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-primary hover:underline"
            >
              Open
            </a>{' '}
            or{' '}
            <a href={cvUrl} download className="font-medium text-primary hover:underline">
              Download
            </a>{' '}
            above.
          </p>
        </div>
      )}
    </div>
  );
}
