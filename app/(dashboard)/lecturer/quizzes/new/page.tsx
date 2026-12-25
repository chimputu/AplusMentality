'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, Plus, X } from 'lucide-react';
import { toast } from 'sonner';
import Link from 'next/link';
import { Textarea } from '@/components/ui/textarea';

interface Question {
  text: string;
  options: string[];
  correctAnswer: number;
}

export default function NewQuizPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [courses, setCourses] = useState<Array<{ id: string; code: string; title: string }>>([]);
  const [form, setForm] = useState({
    title: '',
    description: '',
    courseId: '',
    timeLimit: '30',
  });
  const [questions, setQuestions] = useState<Question[]>([
    { text: '', options: ['', '', '', ''], correctAnswer: 0 },
  ]);

  useEffect(() => {
    fetch('/api/lecturer/courses')
      .then((res) => res.json())
      .then((data) => setCourses(data.courses || []))
      .catch(() => {});
  }, []);

  function addQuestion() {
    setQuestions([...questions, { text: '', options: ['', '', '', ''], correctAnswer: 0 }]);
  }

  function removeQuestion(index: number) {
    if (questions.length > 1) {
      setQuestions(questions.filter((_, i) => i !== index));
    }
  }

  function updateQuestion(index: number, field: keyof Question, value: unknown) {
    const updated = [...questions];
    updated[index] = { ...updated[index], [field]: value };
    setQuestions(updated);
  }

  function updateOption(qIndex: number, oIndex: number, value: string) {
    const updated = [...questions];
    updated[qIndex].options = [...updated[qIndex].options];
    updated[qIndex].options[oIndex] = value;
    setQuestions(updated);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title || !form.courseId) {
      toast.error('Title and course are required');
      return;
    }
    const validQuestions = questions.filter((q) => q.text.trim());
    if (validQuestions.length === 0) {
      toast.error('Add at least one question');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/lecturer/quizzes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: form.title,
          description: form.description || undefined,
          courseId: form.courseId,
          timeLimit: parseInt(form.timeLimit) || 30,
          questions: validQuestions,
        }),
      });

      if (res.ok) {
        toast.success('Quiz created successfully');
        router.push('/lecturer/quizzes');
      } else {
        const data = await res.json();
        toast.error(data.error || 'Failed to create quiz');
      }
    } catch (err) {
      console.error(err);
      toast.error('Failed to create quiz');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="max-w-narrow mx-auto">
      <div className="mb-6">
        <Link
          href="/lecturer/quizzes"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground mb-4"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Quizzes
        </Link>
        <h1 className="text-2xl font-bold text-foreground">Create New Quiz</h1>
        <p className="text-muted-foreground text-sm">
          Create a quiz with multiple-choice questions for your students
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        {/* Quiz details */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-semibold text-foreground">Quiz Details</h2>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Title <span className="text-destructive">*</span>
            </label>
            <Input className="w-full" type="text" required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Midterm Quiz" />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Description
            </label>
            <Textarea className="w-full resize-none" rows={2} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} placeholder="Brief description..." />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Course <span className="text-destructive">*</span>
              </label>
              <select
                required
                value={form.courseId}
                onChange={(e) => setForm({ ...form, courseId: e.target.value })}
                className="w-full px-3 py-2 rounded-control border border-control-border bg-white dark:bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                <option value="">Select a course</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Time Limit (minutes)
              </label>
              <Input className="w-full" type="number" min="1" value={form.timeLimit} onChange={(e) => setForm({ ...form, timeLimit: e.target.value })} />
            </div>
          </div>
        </div>

        {/* Questions */}
        <div className="bg-card border border-border rounded-xl p-6 shadow-sm space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">
              Questions ({questions.length})
            </h2>
            <Button variant="default" size="sm" className="gap-1" type="button" onClick={addQuestion}>
              <Plus className="w-4 h-4" />
              Add Question
            </Button>
          </div>

          {questions.map((q, qIndex) => (
            <div
              key={qIndex}
              className="p-4 rounded-control border border-control-border space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <label className="text-sm font-medium text-foreground">
                  Question {qIndex + 1}
                </label>
                {questions.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeQuestion(qIndex)}
                    className="p-1 hover:bg-destructive/10 dark:hover:bg-red-900/30 rounded transition"
                    aria-label="Remove question"
                  >
                    <X className="w-4 h-4 text-destructive" />
                  </button>
                )}
              </div>

              <Input className="w-full" type="text" value={q.text} onChange={(e) => updateQuestion(qIndex, 'text', e.target.value)} placeholder="Enter your question..." />

              <div className="space-y-2">
                {q.options.map((opt, oIndex) => (
                  <div key={oIndex} className="flex items-center gap-2">
                    <input
                      type="radio"
                      name={`correct-${qIndex}`}
                      checked={q.correctAnswer === oIndex}
                      onChange={() => updateQuestion(qIndex, 'correctAnswer', oIndex)}
                      className="text-primary"
                    />
                    <Input className="flex-1" type="text" value={opt} onChange={(e) => updateOption(qIndex, oIndex, e.target.value)} placeholder={`Option ${String.fromCharCode(65 + oIndex)}`} />
                  </div>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                Select the radio button next to the correct answer
              </p>
            </div>
          ))}
        </div>

        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" type="button" onClick={() => router.back()}>
            Cancel
          </Button>
          <button
            type="submit"
            disabled={loading}
            className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-sm font-medium bg-primary text-white rounded-lg hover:bg-primary-hover transition disabled:opacity-50"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {loading ? 'Creating...' : 'Create Quiz'}
          </button>
        </div>
      </form>
    </div>
  );
}
