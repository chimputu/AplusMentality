'use client';
import { useState, useEffect } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ExternalLink, Clock, CheckCircle, User, FileQuestion } from 'lucide-react';
import { SearchInput } from '@/components/ui/search-input';

interface Quiz {
  id: string;
  title: string;
  description: string | null;
  formUrl: string | null;
  dueDate: string | null;
  creator: { name: string | null } | null;
  course: {
    id: string;
    code: string;
    title: string;
    university: { id: string; name: string; code: string } | null;
  } | null;
  submissions: Array<{
    id: string;
    score: number | null;
    status: string;
  }>;
  createdAt: string;
}

export default function StudentQuizzesPage() {
  const searchParams = useSearchParams();
  const universityFilter = searchParams.get('university') || '';
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [filtered, setFiltered] = useState<Quiz[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const params = new URLSearchParams();
    if (universityFilter) params.set('university', universityFilter);
    fetch(`/api/quizzes${params.toString() ? '?' + params.toString() : ''}`)
      .then(async (res) => {
        if (!res.ok) {
          console.error('Failed to fetch quizzes:', res.status);
          return [];
        }
        const data = await res.json();
        if (Array.isArray(data)) return data;
        console.error('Unexpected quizzes API response:', data);
        return [];
      })
      .then((data: Quiz[]) => {
        setQuizzes(data);
        setFiltered(data);
      })
      .catch(() => setQuizzes([]))
      .finally(() => setLoading(false));
  }, [universityFilter]);

  useEffect(() => {
    let result = quizzes;
    if (search) {
      const q = search.toLowerCase();
      result = result.filter(
        (quiz) =>
          quiz.title.toLowerCase().includes(q) ||
          (quiz.description && quiz.description.toLowerCase().includes(q))
      );
    }
    if (statusFilter) {
      if (statusFilter === 'available') {
        result = result.filter((quiz) => quiz.submissions.length === 0);
      } else if (statusFilter === 'submitted') {
        result = result.filter((quiz) => quiz.submissions.length > 0);
      }
    }
    queueMicrotask(() => { void setFiltered(result); });
  }, [search, statusFilter, quizzes]);

  if (loading) return <div className="text-center py-8 text-muted-foreground">Loading...</div>;

  return (
    <div className="max-w-page mx-auto">
      <h1 className="text-2xl font-bold text-foreground mb-4">Quizzes</h1>
      <div className="flex flex-nowrap gap-4 mb-6 items-center overflow-x-auto hide-scrollbar">
        <div className="min-w-[200px] flex-1">
          <SearchInput
            placeholder="Search quizzes..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search quizzes"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="border rounded-lg px-4 py-2 bg-card text-foreground border-border focus:outline-none focus:ring-2 focus:ring-ring dark:focus:ring-ring"
        >
          <option value="">All Status</option>
          <option value="available">Available</option>
          <option value="submitted">Submitted</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="text-center py-12 bg-muted dark:bg-card/50 rounded-xl">
          <FileQuestion className="w-16 h-16 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground">
            {quizzes.length === 0 ? 'No quizzes available yet' : 'No quizzes match your filters'}
          </h3>
          <p className="text-muted-foreground text-sm mt-1">
            {quizzes.length === 0
              ? 'Tutors have not created any quizzes yet. Check back later.'
              : 'Try adjusting your search or filter criteria.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((quiz) => {
            const hasSubmitted = quiz.submissions.length > 0;
            const submission = quiz.submissions[0];

            return (
              <div
                key={quiz.id}
                className="border border-border dark:border-border rounded-xl p-4 hover:shadow-md transition bg-card"
              >
                <h3 className="font-semibold text-lg text-foreground">{quiz.title}</h3>
                {quiz.description && (
                  <p className="text-sm text-muted-foreground mt-1 line-clamp-2">
                    {quiz.description}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 mt-2 text-xs">
                  <span className="bg-info-bg dark:bg-info-bg text-primary dark:text-primary px-2 py-1 rounded">
                    Quiz
                  </span>
                  {quiz.dueDate && (
                    <span className="bg-destructive/10 text-destructive px-2 py-1 rounded flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      Due: {new Date(quiz.dueDate).toLocaleDateString()}
                    </span>
                  )}
                  {quiz.creator?.name && (
                    <span className="bg-muted dark:bg-gray-700 text-muted-foreground dark:text-gray-300 px-2 py-1 rounded flex items-center gap-1">
                      <User className="w-3 h-3" />
                      {quiz.creator.name}
                    </span>
                  )}
                </div>

                {/* Submission Status */}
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

                <div className="mt-4 flex flex-wrap gap-2">
                  {hasSubmitted ? (
                    <Link
                      href={`/student/quizzes/${quiz.id}/result`}
                      className="inline-flex items-center justify-center gap-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition text-sm flex-1 min-w-[120px]"
                    >
                      View Results
                    </Link>
                  ) : (
                    <Link
                      href={`/student/quizzes/${quiz.id}`}
                      className="inline-flex items-center justify-center gap-1 bg-primary text-white px-4 py-2 rounded-lg hover:bg-primary-hover transition text-sm flex-1 min-w-[120px]"
                    >
                      Take Quiz
                    </Link>
                  )}
                  {quiz.formUrl && (
                    <a
                      href={quiz.formUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center justify-center gap-1 bg-gray-200 dark:bg-gray-700 text-foreground px-4 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600 transition text-sm flex-1 min-w-[120px]"
                    >
                      <ExternalLink className="w-4 h-4" /> Open
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}