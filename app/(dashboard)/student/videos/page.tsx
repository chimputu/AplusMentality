import { PageHeader } from '@/components/ui/page-shell';
export const dynamic = 'force-dynamic';

import { requireAuth } from '@/lib/auth';
import { getCoursesWithVideos } from '@/lib/actions/video-course';
import { Video } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';
import { CourseCard } from '@/components/course-card';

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
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => (
            <CourseCard
              key={course.id}
              code={course.code}
              category={course.category || 'General'}
              title={course.title}
              description={course.description}
              image={course.thumbnail}
              imageAlt={course.title}
              priceLabel="Free"
              href={`/student/videos/${course.id}`}
            >
              <span className="flex items-center gap-1.5 text-xs text-[#64748B]">
                <Video className="h-4 w-4" aria-hidden="true" />
                {course._count.videos} {course._count.videos === 1 ? 'video' : 'videos'}
              </span>
            </CourseCard>
          ))}
        </div>
      )}
    </div>
  );
}