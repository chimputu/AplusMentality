'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'sonner';
import ConfirmModal from '@/components/ui/confirm-modal';
import { 
  BookOpen, 
  Edit, 
  Trash2, 
  Plus, 
  GripVertical,
  Video,
  Presentation,
  FileQuestion,
  ChevronDown,
  ChevronRight
} from 'lucide-react';

interface Lesson {
  id: string;
  title: string;
  description: string | null;
  order: number;
  video: Record<string, unknown> | null;
  slides: Record<string, unknown> | null;
  quiz: Record<string, unknown> | null;
}

interface Module {
  id: string;
  title: string;
  description: string | null;
  order: number;
  lessons: Lesson[];
}

interface ModuleListProps {
  modules: Module[];
  courseId: string;
  isAdmin?: boolean;
}

export default function ModuleList({ modules, courseId, isAdmin = true }: ModuleListProps) {
  const router = useRouter();
  const [deleting, setDeleting] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Module | null>(null);
  const [expandedModules, setExpandedModules] = useState<Set<string>>(
    new Set(modules.map(m => m.id))
  );

  const toggleModule = (moduleId: string) => {
    const newExpanded = new Set(expandedModules);
    if (newExpanded.has(moduleId)) {
      newExpanded.delete(moduleId);
    } else {
      newExpanded.add(moduleId);
    }
    setExpandedModules(newExpanded);
  };

  const handleDelete = async (moduleId: string) => {
    setDeleting(moduleId);
    try {
      const res = await fetch(`/api/modules?id=${moduleId}`, {
        method: 'DELETE',
      });

      if (res.ok) {
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || 'Failed to delete module');
      }
    } catch (error) {
      console.error('Delete error:', error);
      toast.error('An error occurred');
    } finally {
      setDeleting(null);
    }
  };

  if (modules.length === 0) {
    return (
      <div className="text-center py-12 bg-muted/50 rounded-xl border border-border">
        <BookOpen className="w-16 h-16 text-foreground dark:text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-foreground">No modules yet</h3>
        <p className="text-muted-foreground text-sm mt-1">
          {isAdmin ? 'Add your first module to this course.' : 'No modules available for this course.'}
        </p>
        {isAdmin && (
          <Link
            href={`/admin/courses/${courseId}/modules/create`}
            className="inline-block mt-4 bg-primary text-white px-6 py-2 rounded-lg hover:bg-primary-hover transition"
          >
            Add Module
          </Link>
        )}
      </div>
    );
  }

  return (
    <>
    <div className="space-y-4">
      {modules.map((module) => {
        const isExpanded = expandedModules.has(module.id);
        const totalLessons = module.lessons.length;

        return (
          <div
            key={module.id}
            className="bg-card rounded-xl shadow-sm border border-border overflow-hidden hover:shadow-md transition"
          >
            {/* Module Header */}
            <div 
              className="p-4 cursor-pointer hover:bg-muted /50 transition flex items-center justify-between"
              onClick={() => toggleModule(module.id)}
            >
              <div className="flex items-center gap-3 flex-1">
                <button className="text-muted-foreground" aria-label={isExpanded ? `Collapse ${module.title}` : `Expand ${module.title}`}>
                  {isExpanded ? (
                    <ChevronDown className="w-5 h-5" />
                  ) : (
                    <ChevronRight className="w-5 h-5" />
                  )}
                </button>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-muted-foreground">
                    Module {module.order + 1}
                  </span>
                  <span className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded">
                    {totalLessons} {totalLessons === 1 ? 'lesson' : 'lessons'}
                  </span>
                </div>
                <h3 className="font-semibold text-foreground">
                  {module.title}
                </h3>
              </div>
              {isAdmin && (
                <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                  <Link
                    href={`/admin/courses/${courseId}/modules/${module.id}/edit`}
                    className="p-1.5 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 rounded-lg hover:bg-primary-light dark:hover:bg-blue-900/30 transition"
                    title="Edit Module"
                  >
                    <Edit className="w-4 h-4" />
                  </Link>
                  <button
                    onClick={() => setPendingDelete(module)}
                    disabled={deleting === module.id}
                    className="p-1.5 text-destructive hover:text-destructive dark:text-destructive dark:hover:text-red-300 rounded-lg hover:bg-red-50 dark:hover:bg-red-900/30 transition disabled:opacity-50"
                    title="Delete Module"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>

            {/* Module Description */}
            {module.description && (
              <div className="px-4 pb-2 text-sm text-muted-foreground">
                {module.description}
              </div>
            )}

            {/* Lessons List */}
            {isExpanded && (
              <div className="border-t border-border">
                {module.lessons.length === 0 ? (
                  <div className="p-4 text-center text-sm text-muted-foreground">
                    No lessons yet
                    {isAdmin && (
                      <Link
                        href={`/admin/courses/${courseId}/modules/${module.id}/lessons/create`}
                        className="ml-2 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300"
                      >
                        Add Lesson →
                      </Link>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-gray-100 dark:divide-gray-700">
                    {module.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="flex items-center justify-between p-3 hover:bg-muted /50 transition group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-sm text-muted-foreground flex-shrink-0">
                            {lesson.order + 1}.
                          </span>
                          <span className="text-sm font-medium text-foreground truncate">
                            {lesson.title}
                          </span>
                          <div className="flex items-center gap-1 flex-shrink-0">
                            {lesson.video && (
                              <span className="text-xs px-2 py-0.5 bg-destructive/10 dark:bg-destructive/10 text-red-700 dark:text-destructive rounded flex items-center gap-1">
                                <Video className="w-3 h-3" />
                                Video
                              </span>
                            )}
                            {lesson.slides && (
                              <span className="text-xs px-2 py-0.5 bg-info-bg dark:bg-info-bg text-primary dark:text-primary rounded flex items-center gap-1">
                                <Presentation className="w-3 h-3" />
                                Slides
                              </span>
                            )}
                            {lesson.quiz && (
                              <span className="text-xs px-2 py-0.5 bg-purple-100 dark:bg-purple-900/30 text-purple-700 dark:text-purple-400 rounded flex items-center gap-1">
                                <FileQuestion className="w-3 h-3" />
                                Quiz
                              </span>
                            )}
                          </div>
                        </div>
                        {isAdmin && (
                          <Link
                            href={`/admin/lessons/${lesson.id}/edit`}
                            className="text-sm text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 flex-shrink-0 opacity-0 group-hover:opacity-100 transition"
                          >
                            Edit
                          </Link>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Add Lesson Button */}
                {isAdmin && (
                  <div className="p-3 border-t border-border">
                    <Link
                      href={`/admin/courses/${courseId}/modules/${module.id}/lessons/create`}
                      className="inline-flex items-center gap-1 text-sm text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 transition"
                    >
                      <Plus className="w-4 h-4" />
                      Add Lesson
                    </Link>
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}

      {/* Add Module Button (Admin) */}
      {isAdmin && (
        <div className="text-center pt-2">
          <Link
            href={`/admin/courses/${courseId}/modules/create`}
            className="inline-flex items-center gap-2 text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300 font-medium transition"
          >
            <Plus className="w-4 h-4" />
            Add Module
          </Link>
        </div>
      )}
    </div>
    <ConfirmModal
      open={pendingDelete !== null}
      onOpenChange={(open) => {
        if (!open) setPendingDelete(null);
      }}
      title="Delete module?"
      description={
        pendingDelete
          ? `Are you sure you want to delete "${pendingDelete.title}" and all its lessons? This cannot be undone.`
          : ''
      }
      confirmLabel="Delete"
      variant="destructive"
      onConfirm={() => {
        if (pendingDelete) handleDelete(pendingDelete.id);
      }}
      confirmButtonDisabled={deleting !== null}
    />
    </>
  );
}