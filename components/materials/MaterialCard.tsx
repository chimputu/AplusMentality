import Link from 'next/link';
import { BookOpen, FileAudio, FileImage, FileText, Link2, Presentation, Video } from 'lucide-react';
import type { MaterialCatalogItem } from './types';

const TYPE_LABELS: Record<string, string> = {
  PAST_PAPER: 'Past paper',
  NOTES: 'Notes',
  LECTURE_SLIDES: 'Lecture slides',
  VIDEO: 'Video',
  AUDIO: 'Audio',
  IMAGE: 'Image',
  DOCUMENT: 'Document',
  EXTERNAL_LINK: 'External link',
  OTHER: 'Material',
};

function TypeIcon({ type }: { type: string }) {
  const className = 'h-5 w-5';
  if (type === 'VIDEO') return <Video className={className} aria-hidden="true" />;
  if (type === 'AUDIO') return <FileAudio className={className} aria-hidden="true" />;
  if (type === 'IMAGE') return <FileImage className={className} aria-hidden="true" />;
  if (type === 'LECTURE_SLIDES') return <Presentation className={className} aria-hidden="true" />;
  if (type === 'EXTERNAL_LINK') return <Link2 className={className} aria-hidden="true" />;
  if (type === 'PAST_PAPER' || type === 'NOTES') return <BookOpen className={className} aria-hidden="true" />;
  return <FileText className={className} aria-hidden="true" />;
}

export default function MaterialCard({ material }: { material: MaterialCatalogItem }) {
  return (
    <article className="group flex min-h-52 flex-col rounded-xl border border-gray-200 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-blue-300 hover:shadow-md dark:border-gray-700 dark:bg-gray-900 dark:hover:border-blue-700">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300">
          <TypeIcon type={material.type} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-wide text-gray-500 dark:text-gray-400">
            {TYPE_LABELS[material.type] ?? 'Material'}
          </p>
          <h2 className="mt-1 line-clamp-2 text-base font-semibold text-gray-950 dark:text-white">
            <Link href={`/materials/${encodeURIComponent(material.id)}`} className="rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600">
              {material.title}
            </Link>
          </h2>
        </div>
      </div>
      {material.description && <p className="mt-3 line-clamp-3 text-sm text-gray-600 dark:text-gray-300">{material.description}</p>}
      <div className="mt-auto pt-4">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-gray-500 dark:text-gray-400">
          {material.course && <span>{material.course.code} · {material.course.title}</span>}
          {material.year && <span>{material.year}</span>}
          {material.week && <span>Week {material.week}</span>}
          <span>{material.downloadCount} downloads</span>
        </div>
        {material.tags.length > 0 && (
          <ul aria-label="Tags" className="mt-3 flex flex-wrap gap-1.5">
            {material.tags.slice(0, 4).map((tag) => (
              <li key={tag.id} className="rounded-full bg-gray-100 px-2 py-1 text-xs text-gray-700 dark:bg-gray-800 dark:text-gray-300">{tag.name}</li>
            ))}
          </ul>
        )}
      </div>
    </article>
  );
}