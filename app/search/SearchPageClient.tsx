'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  BookOpen,
  Building2,
  FileText,
  GraduationCap,
  Megaphone,
  Presentation,
  Search,
  UserCheck,
  Video,
  X,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { SearchInput } from '@/components/ui/search-input';

interface SearchResult {
  type: string;
  id?: string;
  title?: string;
  code?: string;
  description?: string;
  href?: string;
}

export default function SearchPageClient() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (query.length < 2) {
      return;
    }
    let active = true;
    const timer = setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(query)}`)
        .then((res) => res.json() as Promise<{ results?: SearchResult[] }>)
        .then((data) => {
          if (active) setResults(data.results || []);
        })
        .catch(() => {})
        .finally(() => {
          if (active) setLoading(false);
        });
    }, 0);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query]);

  const typeIcons: Record<string, ReactNode> = {
    course: <BookOpen className="w-5 h-5 text-primary" />,
    tutor: <UserCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />,
    university: <Building2 className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />,
    programme: <GraduationCap className="w-5 h-5 text-amber-600 dark:text-amber-400" />,
    pastPaper: <FileText className="w-5 h-5 text-green-500" />,
    lectureSlide: <Presentation className="w-5 h-5 text-purple-500" />,
    video: <Video className="w-5 h-5 text-destructive" />,
    announcement: <Megaphone className="w-5 h-5 text-yellow-500" />,
    material: <FileText className="w-5 h-5 text-sky-500" />,
  };

  const typeLabels: Record<string, string> = {
    course: 'Course',
    tutor: 'Tutor',
    university: 'University',
    programme: 'Programme',
    pastPaper: 'Past Paper',
    lectureSlide: 'Lecture Slide',
    video: 'Video',
    announcement: 'Announcement',
    material: 'Material',
  };

  const handleClose = () => {
    window.history.back();
  };

  return (
    <div className="min-h-dvh bg-background py-10 px-4">
      <div className="max-w-narrow mx-auto">
        <div className="flex items-center justify-between mb-6">
          <Button variant="ghost" onClick={handleClose} aria-label="Close search">
            <X className="w-5 h-5" />
            <span className="text-sm font-medium hidden sm:inline">Close</span>
          </Button>
          <h1 className="text-2xl sm:text-3xl font-bold text-center text-foreground">
            Search A+ Mentality
          </h1>
          <div className="w-16" />
        </div>

        <div className="mb-8">
          <SearchInput
            value={query}
            onChange={(e) => {
              const next = e.target.value;
              setQuery(next);
              if (next.length < 2) {
                setResults([]);
                setLoading(false);
              }
            }}
            placeholder="Search courses, tutors, universities, programmes..."
            aria-label="Search A+ Mentality"
            className="shadow-sm"
          />
        </div>

        {loading && (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        )}

        {!loading && results.length === 0 && query.length >= 2 && (
          <div className="text-center py-12">
            <Search className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No Results Found
            </h3>
            <p className="text-muted-foreground">
              Try searching for a course, tutor, university, or programme
            </p>
          </div>
        )}

        {!loading && results.length > 0 && (
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground mb-4">
              {results.length} result{results.length !== 1 ? 's' : ''} for &quot;{query}&quot;
            </p>
            {results.map((result, i) => {
              const cardContent = (
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 shrink-0">
                    {typeIcons[result.type] || <FileText className="w-5 h-5 text-muted-foreground" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                        {typeLabels[result.type] || result.type}
                      </span>
                    </div>
                    <h3 className="font-semibold text-foreground truncate">
                      {result.title || result.code || 'Untitled'}
                    </h3>
                    {result.description && (
                      <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                        {result.description}
                      </p>
                    )}
                  </div>
                  <ArrowRight className="w-5 h-5 text-muted-foreground shrink-0 mt-1" />
                </div>
              );

              if (result.href) {
                return (
                  <Link
                    key={`${result.type}-${result.id ?? i}`}
                    href={result.href}
                    className="block bg-card border border-border rounded-xl p-4 hover:border-primary/40 hover:shadow-md transition"
                  >
                    {cardContent}
                  </Link>
                );
              }

              return (
                <div
                  key={`${result.type}-${result.id ?? i}`}
                  className="bg-card border border-border rounded-xl p-4"
                >
                  {cardContent}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
