// app/(dashboard)/admin/past-papers/create/page.tsx
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Upload, Loader2, FileText, Image as ImageIcon, File } from 'lucide-react';
import { CourseSelect } from '@/components/ui/selects/course-select';

interface University {
  id: string;
  name: string;
  code: string;
  academicSystem: 'YEARLY' | 'SEMESTERLY' | 'TRIMESTERLY';
}

interface Programme {
  id: string;
  name: string;
  shortName: string | null;
}

const CATEGORIES = [
  { value: 'test', label: 'Test', icon: '📝' },
  { value: 'quiz', label: 'Quiz', icon: '❓' },
  { value: 'assignment', label: 'Assignment', icon: '📋' },
  { value: 'final_exam', label: 'Final Exam', icon: '🎓' },
];

export default function CreatePastPaperPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [fileUrl, setFileUrl] = useState('');
  const [fileType, setFileType] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [fileName, setFileName] = useState('');

  // Academic scoping
  const [institutionId, setInstitutionId] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [levelId, setLevelId] = useState('');
  const [periodId, setPeriodId] = useState('');
  const [year, setYear] = useState(1);
  const [period, setPeriod] = useState('');
  const [courseMode, setCourseMode] = useState<'existing' | 'new'>('new');
  const [courseId, setCourseId] = useState('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');

  // Academic scoping data
  const [universities, setUniversities] = useState<University[]>([]);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [lockedUniversityName, setLockedUniversityName] = useState<string>('');

  // Check user role and load user's institution if not super admin
  useEffect(() => {
    async function checkRole() {
      try {
        const res = await fetch('/api/users/me');
        if (res.ok) {
          const data = await res.json();
          const role = data.role || data.user?.role;
          const institutionId = data.institutionId || data.user?.institutionId;
          const isSuper = role === 'SUPER_ADMIN';
          setIsSuperAdmin(isSuper);

          if (!isSuper && institutionId) {
            // Lock to user's own institution
            const uniRes = await fetch('/api/admin/universities');
            if (uniRes.ok) {
              const uniData = await uniRes.json();
              const unis = Array.isArray(uniData) ? uniData : (Array.isArray(uniData?.data) ? uniData.data : []);
              const lockedUni = unis.find((u: University) => u.id === institutionId);
              if (lockedUni) {
                setLockedUniversityName(lockedUni.name);
                setInstitutionId(lockedUni.id);
                setUniversities([lockedUni]);
              }
            }
          }
        }
      } catch {
        console.error('Failed to check user role');
      }
    }
    checkRole();
  }, []);

  // Load universities for super admins
  useEffect(() => {
    if (!isSuperAdmin) return; // Already handled by role check above
    async function loadUniversities() {
      try {
        const res = await fetch('/api/admin/universities');
        if (res.ok) {
          const data = await res.json();
          setUniversities(Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));
        }
      } catch {
        console.error('Failed to load universities');
      }
    }
    loadUniversities();
  }, [isSuperAdmin]);

  // Load programmes when institution changes
  useEffect(() => {
    if (!institutionId) {
      setProgrammes([]);
      return;
    }
    async function loadProgrammes() {
      try {
        const res = await fetch(`/api/admin/programmes?institutionId=${institutionId}`);
        if (res.ok) {
          const data = await res.json();
          setProgrammes(Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));
        }
      } catch {
        console.error('Failed to load programmes');
      }
    }
    loadProgrammes();
  }, [institutionId]);

  // Get period options based on selected university's academic system
  const getPeriodOptions = () => {
    const uni = universities.find((u) => u.id === institutionId);
    if (!uni) return [];
    switch (uni.academicSystem) {
      case 'YEARLY':
        return [{ value: '', label: 'Full Year' }];
      case 'SEMESTERLY':
        return [
          { value: '1', label: 'Semester 1' },
          { value: '2', label: 'Semester 2' },
        ];
      case 'TRIMESTERLY':
        return [
          { value: '1', label: 'Trimester 1' },
          { value: '2', label: 'Trimester 2' },
          { value: '3', label: 'Trimester 3' },
        ];
      default:
        return [];
    }
  };

  const [form, setForm] = useState({
    title: '',
    description: '',
    category: 'final_exam',
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setError(null);
    setFileName(file.name);
    setFileSize(file.size);

    // Detect file type
    let detected = 'other';
    if (file.type === 'application/pdf') detected = 'pdf';
    else if (file.type.startsWith('image/')) detected = 'image';
    else if (
      file.type ===
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
      file.type === 'application/msword'
    )
      detected = 'docx';
    setFileType(detected);

    try {
      const fd = new FormData();
      fd.append('file', file);

      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      if (!res.ok) throw new Error('Upload failed');

      const data = await res.json();
      setFileUrl(data.url);
    } catch (err: any) {
      setError(err.message || 'Upload failed');
      setFileName('');
      setFileSize(0);
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!form.title || !fileUrl) {
      setError('Title and file are required');
      return;
    }
    if (courseMode === 'existing' && !courseId) {
      setError('Please select a course');
      return;
    }
    if (courseMode === 'new' && (!newCourseCode || !newCourseTitle)) {
      setError('Please enter course code and title');
      return;
    }

    setLoading(true);
    try {
      // Resolve courseId
      let resolvedCourseId: string | null = null;

      if (courseMode === 'existing' && courseId) {
        resolvedCourseId = courseId;
      } else if (courseMode === 'new' && newCourseCode && newCourseTitle) {
        // Create the course first
        const courseRes = await fetch('/api/courses', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: newCourseCode,
            title: newCourseTitle,
            universityId: institutionId,
            programmeId,
            year,
            period: period || null,
            levelId: levelId || null,
            periodId: periodId || null,
          }),
        });
        if (!courseRes.ok) {
          const err = await courseRes.json();
          setError(err.error || 'Failed to create course');
          setLoading(false);
          return;
        }
        const course = await courseRes.json();
        resolvedCourseId = course.id;
      }

      const res = await fetch('/api/past-papers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          fileUrl,
          fileType,
          fileSize,
          courseId: resolvedCourseId,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Failed');
      }

      router.push('/admin/past-papers');
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getFileIcon = () => {
    if (fileType === 'pdf') return <FileText className="w-5 h-5 text-red-500" />;
    if (fileType === 'image') return <ImageIcon className="w-5 h-5 text-blue-500" />;
    if (fileType === 'docx') return <File className="w-5 h-5 text-indigo-500" />;
    return <File className="w-5 h-5 text-gray-500" />;
  };

  const formatSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="max-w-3xl mx-auto">
      <Link
        href="/admin/past-papers"
        className="inline-flex items-center gap-2 text-gray-600 dark:text-muted-foreground hover:text-gray-900 dark:hover:text-gray-100 text-sm mb-6"
      >
        <ArrowLeft className="w-4 h-4" /> Back to Past Papers
      </Link>

      <div className="bg-card rounded-2xl shadow-sm border border-gray-100 dark:border-border p-6 md:p-8">
        <h1 className="text-2xl font-bold text-foreground mb-6">
          Add Past Paper
        </h1>

        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Category picker */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-2">
              Category *
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.value}
                  type="button"
                  onClick={() => setForm({ ...form, category: cat.value })}
                  className={`p-3 rounded-lg border-2 text-sm font-medium transition ${
                    form.category === cat.value
                      ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400'
                      : 'border-border hover:border-gray-300 text-gray-700 dark:text-foreground'
                  }`}
                >
                  <div className="text-xl mb-1">{cat.icon}</div>
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
              Title *
            </label>
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              required
              className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground"
              placeholder="e.g. ICT411 Final Exam 2024"
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
              Description
            </label>
            <textarea
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              rows={3}
              className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground"
              placeholder="Optional description..."
            />
          </div>

          {/* Institution */}
          <div className="border-t border-border pt-5">
            <h3 className="text-sm font-medium text-gray-700 dark:text-foreground mb-3">
              Academic Details *
            </h3>

            <div className="space-y-4">
              {/* University */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
                  University *
                </label>
                {isSuperAdmin ? (
                  <select
                    value={institutionId}
                    onChange={(e) => {
                      setInstitutionId(e.target.value);
                      setProgrammes([]);
                      setProgrammeId('');
                      setPeriod('');
                    }}
                    required
                    className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                  >
                    <option value="">Select university</option>
                    {universities.map((uni) => (
                      <option key={uni.id} value={uni.id}>
                        {uni.name} ({uni.code})
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-gray-50 dark:bg-neutral-800 text-gray-700 dark:text-gray-300">
                    {lockedUniversityName || 'Loading...'}
                    <input type="hidden" name="institutionId" value={institutionId} />
                  </div>
                )}
              </div>

              {/* Programme */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
                  Programme *
                </label>
                <select
                  value={programmeId}
                  onChange={(e) => setProgrammeId(e.target.value)}
                  required
                  disabled={!institutionId}
                  className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50"
                >
                  <option value="">Select programme</option>
                  {programmes.map((prog) => (
                    <option key={prog.id} value={prog.id}>
                      {prog.shortName || prog.name}
                    </option>
                  ))}
                </select>
                {institutionId && programmes.length > 0 && (
                  <p className="text-xs text-muted-foreground mt-1">
                    Showing programmes for {universities.find((u) => u.id === institutionId)?.name}
                  </p>
                )}
              </div>

              {/* Year */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
                  Year *
                </label>
                <select
                  value={year}
                  onChange={(e) => setYear(parseInt(e.target.value))}
                  required
                  className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20"
                >
                  {[1, 2, 3, 4, 5, 6, 7].map((y) => (
                    <option key={y} value={y}>
                      Year {y}
                    </option>
                  ))}
                </select>
              </div>

              {/* Period */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-1">
                  Period *
                </label>
                <select
                  value={period}
                  onChange={(e) => setPeriod(e.target.value)}
                  required
                  disabled={!institutionId}
                  className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground focus:border-blue-500 focus:ring-2 focus:ring-blue-500/20 disabled:opacity-50"
                >
                  <option value="">Select period</option>
                  {getPeriodOptions().map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Course Selection */}
          <div>
            <h3 className="text-sm font-medium text-gray-700 dark:text-foreground mb-3">
              Course *
            </h3>

            <div className="flex gap-4 mb-3">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="ppCourseMode"
                  value="existing"
                  checked={courseMode === 'existing'}
                  onChange={() => setCourseMode('existing')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm">Attach to existing</span>
              </label>
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="radio"
                  name="ppCourseMode"
                  value="new"
                  checked={courseMode === 'new'}
                  onChange={() => setCourseMode('new')}
                  className="text-blue-600 focus:ring-blue-500"
                />
                <span className="text-sm">Create new</span>
              </label>
            </div>

            {courseMode === 'existing' ? (
              <CourseSelect
                programmeId={programmeId || undefined}
                universityId={institutionId || undefined}
                year={year}
                period={period || undefined}
                value={courseId}
                onChange={(v) => {
                  setCourseId(v);
                  // Auto-infer academic scope from selected course
                  fetch(`/api/courses/${v}`)
                    .then((res) => res.json())
                    .then((data) => {
                      if (data?.universityId) setInstitutionId(data.universityId);
                      if (data?.programmeId) setProgrammeId(data.programmeId);
                      if (data?.year) setYear(data.year);
                      if (data?.period) setPeriod(data.period);
                    })
                    .catch(() => {});
                }}
              />
            ) : (
              <div className="space-y-3">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Course Code
                  </label>
                  <input
                    type="text"
                    value={newCourseCode}
                    onChange={(e) => setNewCourseCode(e.target.value)}
                    required
                    placeholder="e.g. ICT411"
                    className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground"
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">
                    Course Title
                  </label>
                  <input
                    type="text"
                    value={newCourseTitle}
                    onChange={(e) => setNewCourseTitle(e.target.value)}
                    required
                    placeholder="e.g. Advanced Networking"
                    className="w-full border border-gray-300 dark:border-border rounded-lg px-3 py-2 bg-white dark:bg-input text-foreground"
                  />
                </div>
              </div>
            )}
          </div>

          {/* File upload */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-foreground mb-2">
              File (PDF, Image, or DOCX) *
            </label>

            <label className="flex items-center justify-center gap-2 w-full border-2 border-dashed border-gray-300 dark:border-border rounded-lg px-4 py-8 cursor-pointer hover:border-blue-500 transition">
              <Upload className="w-5 h-5 text-gray-400" />
              <span className="text-sm text-gray-600 dark:text-muted-foreground">
                Click to choose a file
              </span>
              <input
                type="file"
                accept=".pdf,.docx,.doc,image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </label>

            {uploading && (
              <p className="text-sm text-blue-600 mt-2 flex items-center gap-1">
                <Loader2 className="w-3 h-3 animate-spin" /> Uploading…
              </p>
            )}

            {fileUrl && !uploading && (
              <div className="mt-3 flex items-center gap-2 p-3 bg-green-50 dark:bg-green-900/20 rounded-lg border border-green-200 dark:border-green-800">
                {getFileIcon()}
                <span className="text-sm text-green-800 dark:text-green-400 flex-1 truncate">
                  {fileName} ({formatSize(fileSize)})
                </span>
                <span className="text-xs text-green-600 dark:text-green-400">
                  ✅ Uploaded
                </span>
              </div>
            )}
          </div>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 text-sm rounded-lg px-3 py-2">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-3 pt-4">
            <Link
              href="/admin/past-papers"
              className="px-5 py-2 rounded-lg bg-gray-200 dark:bg-muted text-gray-800 dark:text-foreground hover:bg-gray-300 dark:hover:bg-muted transition"
            >
              Cancel
            </Link>
            <button
              type="submit"
              disabled={loading || uploading || !fileUrl}
              className="px-5 py-2 rounded-lg bg-blue-600 text-white hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2 transition"
            >
              {loading && <Loader2 className="w-4 h-4 animate-spin" />}
              {loading ? 'Saving…' : 'Save Paper'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
