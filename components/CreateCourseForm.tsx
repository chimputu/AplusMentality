'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { BookOpen, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';
import { MaterialCoverPicker } from '@/components/cover/material-cover-picker';
import {
  WORKLOAD_LEVEL_OPTIONS,
  UNSET_INDIVIDUAL_PRICE_LABEL,
  type TutoringWorkloadLevel,
} from '@/lib/tutoring-pricing';

interface University {
  id: string;
  name: string;
  code?: string | null;
  shortName?: string | null;
  academicSystem?: 'YEARLY' | 'SEMESTERLY' | 'TRIMESTERLY' | null;
  programmes: Programme[];
}

interface Programme {
  id: string;
  name: string;
  shortName: string | null;
  code?: string | null;
}

function formatProgrammeOption(prog: Programme): string {
  const abbr = prog.shortName || prog.code;
  if (abbr && abbr.toLowerCase() !== prog.name.toLowerCase()) {
    return `${prog.name} (${abbr})`;
  }
  return prog.name;
}

// ✅ Define the props interface
interface CreateCourseFormProps {
  initialData?: {
    code: string;
    title: string;
    description: string;
    category: string;
    level: string;
    thumbnail?: string | null;
    tutoringWorkloadLevel?: TutoringWorkloadLevel | null;
  };
  isEditing?: boolean;
  courseId?: string;
  universities?: University[];
}

export default function CreateCourseForm({
  initialData,
  isEditing = false,
  courseId,
  universities: initialUniversities,
}: CreateCourseFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [universities, setUniversities] = useState<University[]>(initialUniversities || []);
  const [programmes, setProgrammes] = useState<Programme[]>([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [lockedUniversityName, setLockedUniversityName] = useState<string>('');

  const [formData, setFormData] = useState({
    code: initialData?.code || '',
    title: initialData?.title || '',
    description: initialData?.description || '',
    category: initialData?.category || '',
    level: initialData?.level || 'Beginner',
    thumbnail: initialData?.thumbnail || null as string | null,
    tutoringWorkloadLevel: (initialData?.tutoringWorkloadLevel || '') as '' | TutoringWorkloadLevel,
    universityId: '',
    programmeId: '',
    year: 1,
    period: '',
  });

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
            const uniRes = await fetch(`/api/admin/universities`);
            if (uniRes.ok) {
              const uniData = await uniRes.json();
              const unis = Array.isArray(uniData) ? uniData : (Array.isArray(uniData?.data) ? uniData.data : []);
              const lockedUni = unis.find((u: University) => u.id === institutionId);
              if (lockedUni) {
                setLockedUniversityName(lockedUni.name);
                setFormData((prev) => ({ ...prev, universityId: lockedUni.id }));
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

  // Load universities server-side passed as props, fallback to client-side fetch
  useEffect(() => {
    if (!isSuperAdmin) return; // Already handled by role check above
    if (universities.length > 0) return; // Already loaded from server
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
  }, [universities.length, isSuperAdmin]);

  // Load programmes when university changes, or auto-load for locked admins
  useEffect(() => {
    if (!formData.universityId) {
      queueMicrotask(() => setProgrammes([]));
      return;
    }
    async function loadProgrammes() {
      try {
        // All university IDs are now Institution IDs — use institutionId param
        const res = await fetch(`/api/admin/programmes?institutionId=${formData.universityId}`);
        if (res.ok) {
          const data = await res.json();
          setProgrammes(Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));
        }
      } catch {
        console.error('Failed to load programmes');
      }
    }
    loadProgrammes();
  }, [formData.universityId]);

  // Auto-load programmes for locked admins when they become available
  useEffect(() => {
    if (!isSuperAdmin && formData.universityId && programmes.length === 0) {
      async function loadProgrammes() {
        try {
          const res = await fetch(`/api/admin/programmes?institutionId=${formData.universityId}`);
          if (res.ok) {
            const data = await res.json();
            setProgrammes(Array.isArray(data) ? data : (Array.isArray(data?.data) ? data.data : []));
          }
        } catch {
          console.error('Failed to load programmes');
        }
      }
      loadProgrammes();
    }
  }, [isSuperAdmin, formData.universityId, programmes.length]);

  // Get period options based on selected university's academic system
  const getPeriodOptions = () => {
    const uni = universities.find((u) => u.id === formData.universityId);
    if (!uni) return [];

    switch (uni.academicSystem) {
      case 'YEARLY':
        return [{ value: '', label: 'Full Year' }];
      case 'TRIMESTERLY':
        return [
          { value: '1', label: 'Trimester 1' },
          { value: '2', label: 'Trimester 2' },
          { value: '3', label: 'Trimester 3' },
        ];
      case 'SEMESTERLY':
      default:
        return [
          { value: '1', label: 'Semester 1' },
          { value: '2', label: 'Semester 2' },
        ];
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const url = '/api/courses';
      const method = isEditing ? 'PUT' : 'POST';

      const payload = isEditing
        ? { id: courseId, ...formData }
        : formData;

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        const course = await res.json();
        if (isEditing) {
          router.push(`/admin/courses/${courseId}`);
        } else {
          router.push(`/admin/courses/${course.id}`);
        }
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || `Failed to ${isEditing ? 'update' : 'create'} course`);
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const selectedUni = universities.find((u) => u.id === formData.universityId);

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-prose">
      {/* University */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          University *
        </label>
        {isSuperAdmin ? (
          <select
            value={formData.universityId}
            onChange={(e) => setFormData({ ...formData, universityId: e.target.value, programmeId: '', period: '' })}
            required
            className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
          >
            <option value="">Select university</option>
            {universities.map((uni) => {
              const badge = uni.shortName || uni.code;
              return (
                <option key={uni.id} value={uni.id}>
                  {uni.name}{badge ? ` (${badge})` : ''}
                </option>
              );
            })}
          </select>
        ) : (
          <div className="w-full rounded-control border border-control-border px-4 py-2 bg-muted dark:bg-muted text-foreground">
            {lockedUniversityName || 'Loading...'}
            <input type="hidden" name="universityId" value={formData.universityId} />
          </div>
        )}
      </div>

      {/* Programme */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Programme *
        </label>
        <select
          value={formData.programmeId}
          onChange={(e) => setFormData({ ...formData, programmeId: e.target.value })}
          required
          disabled={!formData.universityId}
          className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition disabled:opacity-50"
        >
          <option value="">Select programme</option>
          {programmes.map((prog) => (
            <option key={prog.id} value={prog.id}>
              {formatProgrammeOption(prog)}
            </option>
          ))}
        </select>
        {formData.universityId && programmes.length > 0 && (
          <p className="text-xs text-muted-foreground mt-1">
            Showing programmes for {selectedUni?.name}
          </p>
        )}
        {formData.universityId && programmes.length === 0 && (
          <p className="text-xs text-muted-foreground mt-1">
            No programmes available for this university yet.{' '}
            <a
              href={`/admin/programmes/new?institutionId=${encodeURIComponent(formData.universityId)}`}
              className="font-medium text-primary hover:underline"
            >
              Create programme
            </a>
          </p>
        )}
      </div>

      {/* Year */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Year *
        </label>
        <select
          value={formData.year}
          onChange={(e) => setFormData({ ...formData, year: parseInt(e.target.value) })}
          required
          className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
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
        <label className="block text-sm font-medium text-foreground mb-1">
          Period *
        </label>
        <select
          value={formData.period}
          onChange={(e) => setFormData({ ...formData, period: e.target.value })}
          required
          disabled={!formData.universityId}
          className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition disabled:opacity-50"
        >
          <option value="">Select period</option>
          {getPeriodOptions().map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      <hr className="border-border" />

      {/* Course Code */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Course Code *
        </label>
        <input
          type="text"
          placeholder="e.g., CS101"
          value={formData.code}
          onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
          required
          disabled={isEditing}
          className={`w-full rounded-control border border-control-border px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition ${
            isEditing ? 'opacity-60 cursor-not-allowed' : ''
          }`}
        />
        {isEditing && (
          <p className="text-xs text-muted-foreground mt-1">
            Course code cannot be changed
          </p>
        )}
      </div>

      {/* Course Title */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Course Title *
        </label>
        <Input className="w-full" type="text" placeholder="e.g., Introduction to Computer Science" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required />
      </div>

      {/* Description */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Description
        </label>
        <Textarea className="w-full resize-none" placeholder="Course description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={4} />
      </div>

      {/* Category */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Category
        </label>
        <Input className="w-full" type="text" placeholder="e.g., Computer Science, Mathematics" value={formData.category} onChange={(e) => setFormData({ ...formData, category: e.target.value })} />
      </div>

      {/* Level */}
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Level
        </label>
        <select
          value={formData.level}
          onChange={(e) => setFormData({ ...formData, level: e.target.value })}
          className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
        >
          <option value="Beginner">Beginner</option>
          <option value="Intermediate">Intermediate</option>
          <option value="Advanced">Advanced</option>
          <option value="Expert">Expert</option>
        </select>
      </div>

      {/* Tutoring Workload Level (admin-controlled pricing tier) */}
      <div>
        <label
          htmlFor="tutoring-workload-level"
          className="block text-sm font-medium text-foreground mb-1"
        >
          Individual Tutoring Workload Level
        </label>
        <select
          id="tutoring-workload-level"
          value={formData.tutoringWorkloadLevel}
          onChange={(e) =>
            setFormData({
              ...formData,
              tutoringWorkloadLevel: e.target.value as '' | TutoringWorkloadLevel,
            })
          }
          className="w-full rounded-control border border-control-border px-4 py-2 bg-card text-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 transition"
        >
          <option value="">Not set — {UNSET_INDIVIDUAL_PRICE_LABEL}</option>
          {WORKLOAD_LEVEL_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label} — {opt.summary}
            </option>
          ))}
        </select>
        <p className="text-xs text-muted-foreground mt-1">
          Only admins can change this. Group tutoring (2+ students) is always from K100 per student per course. Online, Physical, and Hybrid are the same price.
        </p>
      </div>

      {/* Cover Visual (Optional) */}
      <MaterialCoverPicker
        value={formData.thumbnail}
        onChange={(nextValue) => setFormData((prev) => ({ ...prev, thumbnail: nextValue }))}
        courseCode={formData.code}
        title={formData.title}
        fallbackKind="course"
      />

      {/* Submit */}
      <Button variant="default" size="lg" className="w-full" type="submit" disabled={loading}>
        {loading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {isEditing ? 'Updating Course...' : 'Creating Course...'}
          </>
        ) : (
          <>
            <BookOpen className="w-5 h-5" />
            {isEditing ? 'Update Course' : 'Create Course'}
          </>
        )}
      </Button>
    </form>
  );
}