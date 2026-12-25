'use client';
import type { TutorApplicationFormData } from './tutor-application-wizard';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { Plus, X } from 'lucide-react';

interface Props {
  formData: TutorApplicationFormData;
  updateField: (field: string, value: unknown) => void;
}

export default function Step6References({ formData, updateField }: Props) {
  const references = formData.references || [];

  const addReference = () => {
    if (references.length >= 5) return;
    const newRefs = [...references, {
      fullName: '',
      relationship: '',
      email: '',
      phone: '',
      institution: '',
    }];
    updateField('references', newRefs);
  };

  const removeReference = (index: number) => {
    const newRefs = references.filter((_: unknown, i: number) => i !== index);
    updateField('references', newRefs);
  };

  const updateReference = (index: number, field: string, value: unknown) => {
    const newRefs = [...references];
    newRefs[index] = { ...newRefs[index], [field]: value };
    updateField('references', newRefs);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground mb-4">
          Provide 2-5 professional or academic references who can vouch for your teaching ability.
        </p>
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-muted-foreground">
            {references.length}/5 references added
          </span>
          <Button variant="ghost" className="gap-1" type="button" onClick={addReference} disabled={references.length >= 5}>
            <Plus className="w-4 h-4" />
            Add Reference
          </Button>
        </div>
      </div>

      {references.map((ref, index) => (
        <div
          key={index}
          className="p-4 rounded-control border border-control-border space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">
              Reference {index + 1}
            </span>
            <button
              type="button"
              onClick={() => removeReference(index)}
              className="text-destructive hover:text-red-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Full Name <span className="text-destructive">*</span>
              </label>
              <Input className="w-full" type="text" value={ref.fullName || ''} onChange={(e) => updateReference(index, 'fullName', e.target.value)} placeholder="Dr. Jane Smith" />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Relationship <span className="text-destructive">*</span>
              </label>
              <Input className="w-full" type="text" value={ref.relationship || ''} onChange={(e) => updateReference(index, 'relationship', e.target.value)} placeholder="Former supervisor, Professor, etc." />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Email <span className="text-destructive">*</span>
              </label>
              <Input className="w-full" type="email" value={ref.email || ''} onChange={(e) => updateReference(index, 'email', e.target.value)} placeholder="jane@example.com" />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Phone
              </label>
              <Input className="w-full" type="tel" value={ref.phone || ''} onChange={(e) => updateReference(index, 'phone', e.target.value)} placeholder="+260 97 1234567" />
            </div>

            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Institution
              </label>
              <Input className="w-full" type="text" value={ref.institution || ''} onChange={(e) => updateReference(index, 'institution', e.target.value)} placeholder="University of Zambia" />
            </div>
          </div>
        </div>
      ))}

      {references.length === 0 && (
        <p className="text-sm text-muted-foreground dark:text-muted-foreground text-center py-4">
          No references added yet. You need at least 2 references.
        </p>
      )}
    </div>
  );
}
