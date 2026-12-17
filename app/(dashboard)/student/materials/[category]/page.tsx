export const dynamic = 'force-dynamic';

// app/(dashboard)/student/materials/[category]/page.tsx
import { requireAuth } from '@/lib/auth';
import { getCoursesWithMaterials } from '@/lib/actions/materials';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { ArrowLeft, FileText, Presentation, PlayCircle, BookOpen } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';
import { CourseCard } from '@/components/course-card';

const VALID_CATEGORIES = ['slides', 'videos', 'past-papers', 'tutorials'];

const CATEGORY_LABELS: Record<string, string> = {
  slides: 'Lecture Slides',
  videos: 'Videos',
  'past-papers': 'Past Papers',
  tutorials: 'Tutorials',
};

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  slides: Presentation,
  videos: PlayCircle,
  'past-papers': FileText,
  tutorials: BookOpen,
};

// Client-side search form
function SearchForm({ initialQuery }: { initialQuery: string }) {
  return (
    <form action="" method="get">
      <SearchInput
        type="search"
        name="search"
        defaultValue={initialQuery}
        placeholder="Search courses..."
        aria-label="Search courses"
      />
    </form>
  );
}

export default async function CategoryCoursePage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ search?: string }>;
}) {
  await requireAuth(['STUDENT']);

  const { category } = await params;
  const sp = await searchParams;
  const searchQuery = sp.search || '';

  // Validate category slug
  if (!VALID_CATEGORIES.includes(category)) {
    redirect('/student/materials');
  }

  const categoryLabel = CATEGORY_LABELS[category];
  const Icon = CATEGORY_ICONS[category];

  // Fetch courses with materials via server action
  let coursesData: any[] = [];
  try {
    coursesData = await getCoursesWithMaterials(category, searchQuery || undefined);
  } catch (err) {
    console.error(`[CategoryCoursePage] Failed to fetch courses for ${category}:`, err);
  }

  const courses = Array.isArray(coursesData) ? coursesData : [];

  // Get the count field name for this category
  const countFieldMap: Record<string, string> = {
    slides: 'lectureSlides',
    videos: 'videos',
    'past-papers': 'pastPapers',
    tutorials: 'tutorialSheets',
  };
  const countField = countFieldMap[category];

  return (
    <div className="max-w-page mx-auto">
      <Link
        href="/student/materials"
        className="inline-flex items-center gap-2 text-muted-foreground hover:text-foreground mb-6 transition"
      >
        <ArrowLeft className="w-4 h-4" />
        Back to Materials
      </Link>

      <div className="mb-6">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center">
            <Icon className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-foreground">
              {categoryLabel}
            </h1>
            <p className="text-muted-foreground text-sm">
              Browse {categoryLabel.toLowerCase()} organized by course
            </p>
          </div>
        </div>
      </div>

      {/* Search Bar */}
      <div className="mb-6">
        <SearchForm initialQuery={searchQuery} />
      </div>

      {courses.length === 0 ? (
        <div className="bg-card rounded-xl shadow-sm border border-border dark:border-border p-12 text-center">
          <FileText className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            {searchQuery
              ? `No courses match your search`
              : `No courses with ${categoryLabel.toLowerCase()} for your current period`}
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            {searchQuery
              ? 'Try a different search term.'
              : `No ${categoryLabel.toLowerCase()} have been uploaded for your year and semester yet. Check back later.`}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {courses.map((course) => {
            const count = course._count?.[countField] || 0;
            return (
              <CourseCard
                key={course.id}
                code={course.code}
                category={course.category || categoryLabel}
                title={course.title}
                description={course.description}
                image={course.thumbnail}
                imageAlt={course.title}
                priceLabel="Free"
                href={`/student/materials/${category}/${course.id}`}
              >
                <span className="flex items-center gap-1.5 text-xs text-[#64748B]">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {count} {count === 1 ? 'item' : 'items'}
                </span>
              </CourseCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
