'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Upload, CheckCircle, XCircle, Film, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { CourseSelect } from '@/components/ui/selects/course-select';
import { appendOriginParam } from '@/lib/youtube-embed';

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

interface VideoUploadFormProps {
  universities?: Array<{ id: string; name: string }>;
}

export default function VideoUploadForm({ universities }: VideoUploadFormProps) {
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [source, setSource] = useState<'upload' | 'youtube'>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [youtubeUrl, setYoutubeUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Academic scoping
  const [universityId, setUniversityId] = useState('');
  const [programmeId, setProgrammeId] = useState('');
  const [year, setYear] = useState(1);
  const [period, setPeriod] = useState('');
  const [courseMode, setCourseMode] = useState<'existing' | 'new'>('new');
  const [courseId, setCourseId] = useState('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseTitle, setNewCourseTitle] = useState('');
  const [order, setOrder] = useState(1);

  // Academic scoping data
  const [universitiesList, setUniversitiesList] = useState<University[]>([]);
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
                setUniversityId(lockedUni.id);
                setUniversitiesList([lockedUni]);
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
          setUniversitiesList(Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));
        }
      } catch {
        console.error('Failed to load universities');
      }
    }
    loadUniversities();
  }, [isSuperAdmin]);

  // Load programmes when university changes
  useEffect(() => {
    if (!universityId) {
      queueMicrotask(() => setProgrammes([]));
      return;
    }
    async function loadProgrammes() {
      try {
        const res = await fetch(`/api/admin/programmes?institutionId=${universityId}`);
        if (res.ok) {
          const data = await res.json();
          setProgrammes(Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));
        }
      } catch {
        console.error('Failed to load programmes');
      }
    }
    loadProgrammes();
  }, [universityId]);

  // Get period options based on selected university's academic system
  const getPeriodOptions = () => {
    const uni = universitiesList.find((u) => u.id === universityId);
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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(false);

    if (source === 'upload' && !file) {
      setError('Please select a video file');
      return;
    }
    if (source === 'youtube' && !youtubeUrl) {
      setError('Please enter a YouTube URL');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a title');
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
    const fd = new FormData();
    fd.append('title', title.trim());
    fd.append('description', description.trim());
    fd.append('source', source);
    fd.append('universityId', universityId);
    fd.append('programmeId', programmeId);
    fd.append('year', String(year));
    fd.append('period', period || '');
    fd.append('courseMode', courseMode);
    fd.append('order', String(order));

    if (courseMode === 'existing') {
      fd.append('courseId', courseId);
    } else {
      fd.append('newCourseCode', newCourseCode);
      fd.append('newCourseTitle', newCourseTitle);
    }

    if (source === 'upload' && file) {
      fd.append('file', file);
    }
    if (source === 'youtube' && youtubeUrl) {
      fd.append('youtubeUrl', youtubeUrl);
    }

    try {
      const res = await fetch('/api/videos', {
        method: 'POST',
        body: fd,
      });

      const data = await res.json();

      if (res.ok) {
        setSuccess(true);
        setTitle('');
        setDescription('');
        setFile(null);
        setYoutubeUrl('');
        setNewCourseCode('');
        setNewCourseTitle('');
        router.refresh();
        setTimeout(() => setSuccess(false), 3000);
      } else {
        setError(data.error || 'Failed to add video');
      }
    } catch (error) {
      console.error('Upload error:', error);
      setError('An error occurred while uploading');
    } finally {
      setLoading(false);
    }
  };

  const getYouTubeId = (url: string) => {
    const patterns = [
      /(?:youtube\.com\/watch\?v=)([\w-]+)/,
      /(?:youtu\.be\/)([\w-]+)/,
      /(?:youtube\.com\/embed\/)([\w-]+)/,
      /(?:youtube\.com\/shorts\/)([\w-]+)/,
    ];
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) return match[1];
    }
    return null;
  };

  const youtubeId = getYouTubeId(youtubeUrl);

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-prose">
      {/* Success Message */}
      {success && (
        <Alert variant="success">
          <CheckCircle aria-hidden="true" />
          <AlertDescription>Video added successfully!</AlertDescription>
        </Alert>
      )}

      {/* Error Message */}
      {error && (
        <Alert variant="destructive">
          <XCircle aria-hidden="true" />
          <AlertDescription className="flex-1">{error}</AlertDescription>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setError(null)}
            className="ml-auto shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
            aria-label="Dismiss error"
          >
            <X />
          </Button>
        </Alert>
      )}

      {/* Title */}
      <div>
        <Label className="mb-1">
          Video Title *
        </Label>
        <Input
          type="text"
          placeholder="Enter video title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          required
        />
      </div>

      {/* Description */}
      <div>
        <Label className="mb-1">
          Description
        </Label>
        <Textarea
          placeholder="Enter video description (optional)"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          rows={3}
        />
      </div>

      {/* Source Selection */}
      <div>
        <Label className="mb-2">
          Video Source *
        </Label>
        <div className="flex gap-4">
          <button
            type="button"
            onClick={() => setSource('upload')}
            className={`flex-1 rounded-control px-4 py-2 transition flex items-center justify-center gap-2 ${
              source === 'upload'
                ? 'bg-primary text-white shadow-md'
                : 'bg-muted text-muted-foreground hover:bg-muted'
            }`}
          >
            <Upload className="w-4 h-4" />
            Upload File
          </button>
          <button
            type="button"
            onClick={() => setSource('youtube')}
            className={`flex-1 rounded-control px-4 py-2 transition flex items-center justify-center gap-2 ${
              source === 'youtube'
                ? 'bg-red-600 text-white shadow-md'
                : 'bg-muted text-muted-foreground hover:bg-muted'
            }`}
          >
            <Film className="w-4 h-4" />
            YouTube Link
          </button>
        </div>
      </div>

      {/* File Upload */}
      {source === 'upload' && (
        <div className="border-2 border-dashed border-border rounded-card p-6 text-center hover:border-primary transition">
          <input
            type="file"
            accept="video/*"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            required
            className="w-full cursor-pointer text-sm text-muted-foreground file:mr-3 file:rounded-control file:border-0 file:bg-primary file:px-3 file:py-2 file:text-sm file:font-semibold file:text-white hover:file:bg-primary-hover"
          />
          <p className="text-sm text-muted-foreground mt-2">
            Max 50MB • MP4, WebM, OGG, MOV
          </p>
          {file && (
            <div className="bg-muted rounded-card p-3 mt-3 text-left">
              <p className="text-sm text-foreground">
                <span className="font-medium">Selected:</span> {file.name}
              </p>
              <p className="text-sm text-muted-foreground">
                Size: {(file.size / (1024 * 1024)).toFixed(2)} MB
              </p>
              <p className="text-sm text-muted-foreground">
                Type: {file.type || 'Unknown'}
              </p>
            </div>
          )}
        </div>
      )}

      {/* YouTube URL */}
      {source === 'youtube' && (
        <div className="bg-muted rounded-card p-4">
          <Label className="mb-2">
            YouTube URL *
          </Label>
          <Input
            type="url"
            placeholder="https://www.youtube.com/watch?v=VIDEO_ID"
            value={youtubeUrl}
            onChange={(e) => setYoutubeUrl(e.target.value)}
            required
            />
          <p className="text-xs text-muted-foreground mt-2">
            Supports: youtube.com/watch?v=... • youtu.be/... • youtube.com/shorts/...
          </p>
          
          {/* YouTube Preview */}
          {youtubeId && (
            <div className="mt-4">
              <p className="text-sm text-muted-foreground font-medium mb-2">Preview:</p>
              <div className="w-full max-w-md aspect-video bg-black rounded-card overflow-hidden shadow-lg">
                <iframe
                  src={appendOriginParam(`https://www.youtube.com/embed/${youtubeId}`)}
                  className="w-full h-full"
                  allowFullScreen
                  title="YouTube video preview"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {/* Academic Details */}
      <div className="border-t border-border pt-4">
        <h3 className="text-sm font-medium text-foreground mb-3">Academic Details *</h3>

        <div className="space-y-3">
          {/* University */}
          <div>
            <Label className="mb-1">
              University *
            </Label>
            {isSuperAdmin ? (
              <select
                value={universityId}
                onChange={(e) => {
                  setUniversityId(e.target.value);
                  setProgrammes([]);
                  setProgrammeId('');
                  setPeriod('');
                }}
                required
              >
                <option value="">Select university</option>
                {universitiesList.map((uni) => (
                  <option key={uni.id} value={uni.id}>
                    {uni.name} ({uni.code})
                  </option>
                ))}
              </select>
            ) : (
              <div className="w-full rounded-control border border-border bg-muted px-3 py-2 text-foreground">
                {lockedUniversityName || 'Loading...'}
                <input type="hidden" name="universityId" value={universityId} />
              </div>
            )}
          </div>

          {/* Programme */}
          <div>
            <Label className="mb-1">
              Programme *
            </Label>
            <select
              value={programmeId}
              onChange={(e) => setProgrammeId(e.target.value)}
              required
              disabled={!universityId}
              className="w-full rounded-control border border-control-border bg-input px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <option value="">Select programme</option>
              {programmes.map((prog) => (
                <option key={prog.id} value={prog.id}>
                  {prog.shortName && prog.shortName.toLowerCase() !== prog.name.toLowerCase()
                    ? `${prog.name} (${prog.shortName})`
                    : prog.name}
                </option>
              ))}
            </select>
            {universityId && programmes.length > 0 && (
              <p className="text-xs text-muted-foreground mt-1">
                Showing programmes for {universitiesList.find((u) => u.id === universityId)?.name}
              </p>
            )}
          </div>

          {/* Year */}
          <div>
            <Label className="mb-1">
              Year *
            </Label>
            <select
              value={year}
              onChange={(e) => setYear(parseInt(e.target.value))}
              required
              className="w-full rounded-control border border-control-border bg-input px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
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
            <Label className="mb-1">
              Period *
            </Label>
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value)}
              required
              disabled={!universityId}
              className="w-full rounded-control border border-control-border bg-input px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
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
        <h3 className="text-sm font-medium text-foreground mb-3">Course *</h3>

        <div className="flex gap-4 mb-3">
          <Label className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="courseMode"
              value="existing"
              checked={courseMode === 'existing'}
              onChange={() => setCourseMode('existing')}
              className="text-primary focus:ring-ring"
            />
            <span className="text-sm">Attach to existing</span>
          </Label>
          <Label className="flex cursor-pointer items-center gap-2">
            <input
              type="radio"
              name="courseMode"
              value="new"
              checked={courseMode === 'new'}
              onChange={() => setCourseMode('new')}
              className="text-primary focus:ring-ring"
            />
            <span className="text-sm">Create new</span>
          </Label>
        </div>

        {courseMode === 'existing' ? (
          <CourseSelect
            programmeId={programmeId || undefined}
            universityId={universityId || undefined}
            year={year}
            period={period || undefined}
            value={courseId}
            onChange={(v) => {
              setCourseId(v);
              // Auto-infer academic scope from selected course
              fetch(`/api/courses/${v}`)
                .then((res) => res.json())
                .then((data) => {
                  if (data?.universityId) setUniversityId(data.universityId);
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
              <Label className="mb-1 text-xs font-normal text-muted-foreground">
                Course Code
              </Label>
              <Input
                type="text"
                value={newCourseCode}
                onChange={(e) => setNewCourseCode(e.target.value)}
                required
                placeholder="e.g. CS 101"
              />
            </div>
            <div>
              <Label className="mb-1 text-xs font-normal text-muted-foreground">
                Course Title
              </Label>
              <Input
                type="text"
                value={newCourseTitle}
                onChange={(e) => setNewCourseTitle(e.target.value)}
                required
                placeholder="e.g. Intro to Programming"
              />
            </div>
          </div>
        )}

        {/* Order */}
        <div className="mt-3">
          <Label className="mb-1">
            Order / Number
          </Label>
          <Input
            type="number"
            value={order}
            onChange={(e) => setOrder(parseInt(e.target.value) || 0)}
            min={0}
            className="w-full rounded-control border border-control-border bg-input px-3 py-2 text-sm text-foreground transition-colors focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 disabled:cursor-not-allowed disabled:opacity-50"
          />
        </div>
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        size="lg"
        variant={source === 'youtube' ? 'destructive' : 'default'}
        loading={loading}
        className="w-full"
      >
        {loading ? (
          source === 'youtube' ? 'Adding YouTube Video...' : 'Uploading Video...'
        ) : source === 'youtube' ? (
          <>
            <Film />
            Add YouTube Video
          </>
        ) : (
          <>
            <Upload />
            Upload Video
          </>
        )}
      </Button>
    </form>
  );
}