'use client';
import Link from 'next/link';
import { FileQuestion, Calendar, User, Clock, CheckCircle, ExternalLink } from 'lucide-react';

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  formUrl: string;
  createdAt: string;
  creator: { name: string | null };
  submissions: {
    id: string;
    score: number | null;
    status: 'PENDING' | 'GRADED' | 'RETURNED';
  }[];
}

interface StudentQuizListProps {
  quizzes: Quiz[];
}

export default function StudentQuizList({ quizzes }: StudentQuizListProps) {
  if (quizzes.length === 0) {
    return (
      <div className="text-center py-12 bg-muted/50 rounded-xl">
        <FileQuestion className="w-16 h-16 text-foreground dark:text-muted-foreground mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-foreground">No quizzes available</h3>
        <p className="text-muted-foreground text-sm mt-1">Check back later for new quizzes.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {quizzes.map((quiz) => {
        const hasSubmitted = quiz.submissions.length > 0;
        const submission = quiz.submissions[0];

        return (
          <div
            key={quiz.id}
            className="bg-card rounded-xl shadow-sm border border-border overflow-hidden hover:shadow-md transition"
          >
            <div className="p-6">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-1 rounded-full text-xs font-semibold bg-info-bg dark:bg-info-bg text-primary dark:text-primary">
                      Quiz
                    </span>
                    {quiz.dueDate && (
                      <span className="text-xs text-destructive dark:text-destructive flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        Due: {new Date(quiz.dueDate).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                  <h3 className="font-semibold text-foreground mt-2">
                    {quiz.title}
                  </h3>
                  {quiz.description && (
                    <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                      {quiz.description}
                    </p>
                  )}
                </div>
              </div>

              {hasSubmitted && (
                <div className="mt-3 flex items-center gap-2">
                  {submission.status === 'GRADED' ? (
                    <span className="flex items-center gap-1 text-sm text-success">
                      <CheckCircle className="w-4 h-4" />
                      Score: {submission.score || 0}%
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-sm text-yellow-600 dark:text-warning">
                      <Clock className="w-4 h-4" />
                      Pending Review
                    </span>
                  )}
                </div>
              )}

              <div className="mt-4 pt-4 border-t border-border flex items-center justify-between">
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <User className="w-3 h-3" />
                  {quiz.creator?.name || 'Unknown'}
                </div>
                <div className="flex gap-2">
                  {hasSubmitted ? (
                    <Link
                      href={`/student/quizzes/${quiz.id}/results`}
                      className="text-sm text-primary hover:text-primary dark:text-primary dark:hover:text-blue-300"
                    >
                      View Results
                    </Link>
                  ) : (
                    <Link
                      href={`/student/quizzes/${quiz.id}`}
                      className="bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition text-sm"
                    >
                      Take Quiz
                    </Link>
                  )}
                  <a
                    href={quiz.formUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-muted-foreground hover:text-muted-foreground dark:text-muted-foreground dark:hover:text-foreground"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}