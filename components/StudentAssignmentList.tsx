'use client';
import { Button } from '@/components/ui/button';
import { BookOpen, GraduationCap, Users, PlayCircle } from 'lucide-react';
import { CourseCard } from '@/components/course-card';

interface Course {
  id: string;
  code: string;
  title: string;
  description: string | null;
  thumbnail?: string | null;
  category?: string | null;
  modules: Array<Record<string, unknown> & { id: string; title: string; assignments?: unknown[] }>;
  creator: { name: string | null };
}

interface StudentCourseCardProps {
  course: Course;
  isEnrolled?: boolean;
  progress?: number;
}

export default function StudentCourseCard({
  course,
  isEnrolled = false,
  progress = 0
}: StudentCourseCardProps) {
  const totalLessons = course.modules.reduce(
    (acc, module) => acc + (module.lessons?.length || 0),
    0
  );

  return (
    <CourseCard
      code={course.code}
      category={course.category || 'General'}
      title={course.title}
      description={course.description}
      image={course.thumbnail}
      imageAlt={course.title}
      priceLabel={isEnrolled ? 'Enrolled' : 'Free'}
      href={`/student/courses/${course.id}`}
    >
      <div className="space-y-3">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-[#64748B]">
          <span className="flex items-center gap-1">
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            {course.modules.length} modules
          </span>
          <span className="flex items-center gap-1">
            <PlayCircle className="h-3.5 w-3.5" aria-hidden="true" />
            {totalLessons} lessons
          </span>
          <span className="flex items-center gap-1">
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            {course.creator?.name || 'Unknown'}
          </span>
        </div>

        {isEnrolled && (
          <div>
            <div className="mb-1.5 flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-[#64748B]">{progress || 0}% complete</span>
              <span className="rounded-full bg-[#DCFCE7] px-2.5 py-0.5 text-[11px] font-semibold text-[#166534]">
                {progress || 0}%
              </span>
            </div>
            <div
              className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
              role="progressbar"
              aria-valuenow={progress || 0}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label={`Course progress: ${progress || 0}%`}
            >
              <div
                className="h-full rounded-full bg-primary transition-all duration-500"
                style={{ width: `${progress || 0}%` }}
              />
            </div>
          </div>
        )}

        {!isEnrolled && (
          <form action="/api/enrollments" method="POST">
            <input type="hidden" name="courseId" value={course.id} />
            <Button variant="default" className="min-h-11 w-full" type="submit">
              <GraduationCap className="h-4 w-4" aria-hidden="true" />
              Enroll Now
            </Button>
          </form>
        )}
      </div>
    </CourseCard>
  );
}
