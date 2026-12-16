'use client';
import { Button } from '@/components/ui/button';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';

interface MarkLessonCompleteButtonProps {
  courseId: string;
  lessonId: string;
  nextLessonId: string | null;
  isCompleted: boolean;
}

export default function MarkLessonCompleteButton({
  courseId,
  lessonId,
  nextLessonId,
  isCompleted,
}: MarkLessonCompleteButtonProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [completed, setCompleted] = useState(isCompleted);

  const handleMarkComplete = async () => {
    if (completed) return;

    setLoading(true);
    try {
      const res = await fetch('/api/enrollments/progress', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ courseId, lessonId }),
      });

      if (res.ok) {
        setCompleted(true);
        router.refresh();
        setTimeout(() => {
          if (nextLessonId) {
            router.push(`/student/lessons/${nextLessonId}`);
          } else {
            router.push(`/student/courses/${courseId}`);
          }
        }, 1500);
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to update progress');
      }
    } catch (error) {
      console.error('Error updating progress:', error);
      toast.error('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  if (completed) {
    return (
      <div className="flex flex-col items-center gap-3">
        <div className="text-success font-medium flex items-center gap-2">
          <CheckCircle className="w-5 h-5" /> Lesson completed!
        </div>
        {nextLessonId ? (
          <Button variant="default" onClick={() => router.push(`/student/lessons/${nextLessonId}`)}>
            Next Lesson <ArrowRight className="w-4 h-4" />
          </Button>
        ) : (
          <Button variant="secondary" onClick={() => router.push(`/student/courses/${courseId}`)}>
            Back to Course
          </Button>
        )}
      </div>
    );
  }

  return (
    <button
      onClick={handleMarkComplete}
      disabled={loading}
      className="w-full bg-green-600 text-foreground px-6 py-3 rounded-lg hover:bg-green-700 transition font-medium disabled:opacity-50"
    >
      {loading ? 'Updating...' : 'Mark as Complete'}
    </button>
  );
}