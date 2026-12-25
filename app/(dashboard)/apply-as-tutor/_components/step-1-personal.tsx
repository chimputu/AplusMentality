'use client';
import type { TutorApplicationFormData } from './tutor-application-wizard';
import { Input } from '@/components/ui/input';

interface Props {
  formData: TutorApplicationFormData;
  updateField: (field: string, value: unknown) => void;
}

export default function Step1Personal({ formData, updateField }: Props) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Full Name <span className="text-destructive">*</span>
        </label>
        <Input className="w-full" type="text" value={formData.fullName} onChange={(e) => updateField('fullName', e.target.value)} placeholder="John Doe" />
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Email <span className="text-destructive">*</span>
        </label>
        <Input className="w-full" type="email" value={formData.email} onChange={(e) => updateField('email', e.target.value)} placeholder="john@example.com" />
      </div>

      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Phone Number
        </label>
        <Input className="w-full" type="tel" value={formData.phone || ''} onChange={(e) => updateField('phone', e.target.value)} placeholder="+260 97 1234567" />
      </div>
    </div>
  );
}
