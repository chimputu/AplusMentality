'use client';
import type { TutorApplicationFormData } from './tutor-application-wizard';

import { Textarea } from '@/components/ui/textarea';

interface Props {
  formData: TutorApplicationFormData;
  updateField: (field: string, value: unknown) => void;
}

export default function Step5Statement({ formData, updateField }: Props) {
  const charCount = formData.teachingPhilosophy?.length || 0;
  const minChars = 50;
  const maxChars = 5000;

  return (
    <div className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-foreground mb-1">
          Teaching Philosophy <span className="text-destructive">*</span>
        </label>
        <p className="text-xs text-muted-foreground mb-2">
          Describe your approach to teaching, what motivates you, and how you help students succeed.
          Minimum {minChars} characters.
        </p>
        <Textarea className="w-full resize-y" value={formData.teachingPhilosophy || ''} onChange={(e) => updateField('teachingPhilosophy', e.target.value)} rows={8} placeholder="I believe that effective teaching involves..." />
        <div className="flex items-center justify-between mt-1">
          <p className="text-xs text-muted-foreground">
            {charCount < minChars
              ? `${minChars - charCount} more characters needed`
              : '✓ Minimum requirement met'}
          </p>
          <p className="text-xs text-muted-foreground">
            {charCount}/{maxChars}
          </p>
        </div>
      </div>

      {/* Ready to Teach Confirmation */}
      <div className="p-4 bg-success-bg border border-success/30 dark:border-success/30 rounded-lg">
        <label className="flex items-start gap-3 cursor-pointer">
          <input
            type="checkbox"
            checked={formData.isReadyToTeach || false}
            onChange={(e) => updateField('isReadyToTeach', e.target.checked)}
            className="mt-0.5 rounded border-control-border text-primary focus:ring-ring"
          />
          <div>
            <span className="text-sm font-medium text-foreground">
              I confirm I am ready to teach
            </span>
            <p className="text-xs text-muted-foreground mt-1">
              By checking this, you confirm that all information provided is accurate and you are prepared to start teaching students on the A+ Mentality platform.
            </p>
          </div>
        </label>
      </div>
    </div>
  );
}
