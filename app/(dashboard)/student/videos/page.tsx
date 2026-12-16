import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { getCoursesWithVideos } from '@/lib/actions/video-course';
import Link from 'next/link';
import { Video, PlayCircle, ArrowRight } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';

// Client-side search form that navigates with URL query params
function SearchForm({ initialQuery }: { initialQuery: string }) {
  return (
    <form action="/student/videos" method="get">
      <SearchInput
        type="search"
        name="search"
        defaultValue={initialQuery}
        placeholder="Search courses... (e.g. Python, Math, Physics)"
        aria-label="Search videos"
      />
    </form>
  );
}

export default async function StudentVideosPage({
  searchParams,
}: {
  searchParams: Promise<{ university?: string; search?: string }>;
}) {
  await requireAuth(['STUDENT']);
  const params = await searchParams;
  const universityId = params.university || null;
  const searchQuery = params.search || '';

  // Fetch courses with videos via server action (scoped to user's university/year/period)
  let coursesData: any[] = [];
  try {
    coursesData = await getCoursesWithVideos(searchQuery || undefined, universityId);
  } catch (err) {
    console.error('[StudentVideos] Failed to fetch courses:', err);
  }

  const courses = Array.isArray(coursesData) ? coursesData : [];

  return (
    <div className="max-w-page mx-auto">
      <PageHeader title={<>Videos</>} description={<>Browse videos organized by course</>} className="mb-6" />

      {/* Search Bar */}
      <div className="mb-6">
        <SearchForm initialQuery={searchQuery} />
      </div>

      {courses.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <Video className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            {searchQuery ? 'No videos match your search' : 'No videos for your current period'}
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            {searchQuery
              ? 'Try a different search term.'
              : 'No videos have been uploaded for your year and semester yet. Check back later.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {courses.map((course) => (
            <Link
              key={course.id}
              href={`/student/videos/${course.id}`}
              className="bg-card rounded-xl shadow-sm border border-border dark:border-border overflow-hidden hover:shadow-md transition group"
            >
              <div className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <span className="text-xs font-mono bg-muted dark:bg-gray-700 text-muted-foreground px-2 py-1 rounded">
                      {course.code}
                    </span>
                    <h3 className="font-semibold text-foreground mt-3 line-clamp-2">
                      {course.title}
                    </h3>
                  </div>
                  <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center flex-shrink-0 ml-3">
                    <PlayCircle className="w-5 h-5 text-white" />
                  </div>
                </div>

                {course.description && (
                  <p className="text-sm text-muted-foreground mt-2 line-clamp-2">
                    {course.description}
                  </p>
                )}

                <div className="flex items-center justify-between mt-4 pt-4 border-t border-border dark:border-border">
                  <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
                    <Video className="w-4 h-4" />
                    {course._count.videos} {course._count.videos === 1 ? 'video' : 'videos'}
                  </span>
                  <span className="text-sm font-medium text-primary dark:text-primary group-hover:text-primary dark:group-hover:text-blue-300 transition flex items-center gap-1">
                    View videos
                    <ArrowRight className="w-4 h-4" />
                  </span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}