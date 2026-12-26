'use client';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, BookOpen } from 'lucide-react';
import { toast } from 'sonner';
import { Textarea } from '@/components/ui/textarea';

interface CreateModuleFormProps {
  courseId: string;
  moduleId?: string;
  initialData?: {
    title: string;
    description: string | null;
    order: number;
  };
  isEditing?: boolean;
  /** Route prefix to redirect back to after saving (default '/admin') */
  basePath?: string;
}

export default function CreateModuleForm({
  courseId,
  moduleId,
  initialData,
  isEditing = false,
  basePath = '/admin',
}: CreateModuleFormProps) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    title: initialData?.title || '',
    description: initialData?.description || '',
    order: initialData?.order || 0,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const url = '/api/modules';
      const method = isEditing ? 'PUT' : 'POST';

      const payload = isEditing
        ? { id: moduleId, ...formData }
        : { ...formData, courseId };

      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        router.push(`${basePath}/courses/${courseId}`);
        router.refresh();
      } else {
        const error = await res.json();
        toast.error(error.error || `Failed to ${isEditing ? 'update' : 'create'} module`);
      }
    } catch (error) {
      console.error('Error:', error);
      toast.error('An error occurred');
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4 max-w-prose">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Module Title *
        </label>
        <Input className="w-full" type="text" placeholder="e.g., Introduction to Programming" value={formData.title} onChange={(e) => setFormData({ ...formData, title: e.target.value })} required />
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Description
        </label>
        <Textarea className="w-full resize-none" placeholder="Module description" value={formData.description} onChange={(e) => setFormData({ ...formData, description: e.target.value })} rows={4} />
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Module Order
        </label>
        <Input className="w-full" type="number" min="0" placeholder="0" value={formData.order} onChange={(e) => setFormData({ ...formData, order: parseInt(e.target.value) || 0 })} />
        <p className="text-xs text-muted-foreground mt-1">
          Modules are displayed in ascending order (0, 1, 2, ...)
        </p>
      </div>

      <Button variant="default" size="lg" className="w-full" type="submit" disabled={loading}>
        {loading ? (
          <>
            <Loader2 className="w-5 h-5 animate-spin" />
            {isEditing ? 'Updating Module...' : 'Creating Module...'}
          </>
        ) : (
          <>
            <BookOpen className="w-5 h-5" />
            {isEditing ? 'Update Module' : 'Create Module'}
          </>
        )}
      </Button>
    </form>
  );
}