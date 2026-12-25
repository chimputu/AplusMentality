'use client';
import type { TutorApplicationFormData } from './tutor-application-wizard';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { Plus, X } from 'lucide-react';
import { ImageUploader } from '@/components/tutor-application/image-uploader';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  formData: TutorApplicationFormData;
  updateField: (field: string, value: unknown) => void;
}

export default function Step3Qualifications({ formData, updateField }: Props) {
  const addQualification = () => {
    const quals = [...(formData.qualifications || []), { degree: '', institution: '', year: new Date().getFullYear() }];
    updateField('qualifications', quals);
  };

  const removeQualification = (index: number) => {
    const quals = formData.qualifications.filter((_: unknown, i: number) => i !== index);
    updateField('qualifications', quals);
  };

  const updateQualification = (index: number, field: string, value: unknown) => {
    const quals = [...formData.qualifications];
    quals[index] = { ...quals[index], [field]: value };
    updateField('qualifications', quals);
  };

  return (
    <div className="space-y-8">
      {/* Academic Qualifications */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold text-foreground">
            Academic Qualifications
          </h3>
          <Button variant="ghost" className="gap-1" type="button" onClick={addQualification}>
            <Plus className="w-4 h-4" />
            Add Qualification
          </Button>
        </div>
        <p className="text-sm text-muted-foreground mb-4">
          Add your academic qualifications (optional)
        </p>

        {formData.qualifications?.map((qual, index) => (
          <div
            key={index}
            className="p-4 rounded-control border border-control-border space-y-3 mb-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-medium text-foreground">
                Qualification {index + 1}
              </span>
              <button
                type="button"
                onClick={() => removeQualification(index)}
                className="text-destructive hover:text-red-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Degree
                </label>
                <Input className="w-full" type="text" value={qual.degree} onChange={(e) => updateQualification(index, 'degree', e.target.value)} placeholder="BSc Computer Science" />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Institution
                </label>
                <Input className="w-full" type="text" value={qual.institution} onChange={(e) => updateQualification(index, 'institution', e.target.value)} placeholder="University of Zambia" />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Year
                </label>
                <Input className="w-full" type="number" value={qual.year} onChange={(e) => updateQualification(index, 'year', parseInt(e.target.value) || 0)} placeholder="2020" />
              </div>
            </div>
          </div>
        ))}

        {formData.qualifications?.length === 0 && (
          <p className="text-sm text-muted-foreground dark:text-muted-foreground text-center py-4">
            No qualifications added. You can add them later.
          </p>
        )}
      </div>

      {/* Grade 12 Results */}
      <div className="border-t border-border pt-6">
        <h3 className="text-base font-semibold text-foreground mb-4">
          Grade 12 Results
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              School Name <span className="text-destructive">*</span>
            </label>
            <Input className="w-full" type="text" value={formData.grade12School || ''} onChange={(e) => updateField('grade12School', e.target.value)} placeholder="Lusaka High School" />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Year Completed <span className="text-destructive">*</span>
            </label>
            <Input className="w-full" type="number" value={formData.grade12Year || ''} onChange={(e) => updateField('grade12Year', parseInt(e.target.value) || 0)} placeholder="2018" min={1990} max={new Date().getFullYear()} />
          </div>
        </div>
        <div className="mt-4">
          <label className="block text-sm font-medium text-foreground mb-1">
            Summary of Results <span className="text-destructive">*</span>
          </label>
          <Textarea className="w-full resize-y" value={formData.grade12Summary || ''} onChange={(e) => updateField('grade12Summary', e.target.value)} rows={3} placeholder="e.g., 8 subjects: Math (A), English (B+), Physics (A-), Chemistry (B), Biology (A), Geography (B+), History (C+), Economics (B)" />
        </div>
        <div className="mt-4">
          <ImageUploader
            label="Grade 12 Results Document"
            description="Upload your Grade 12 certificate or results slip"
            value={formData.grade12ResultsUrl}
            publicId={formData.grade12ResultsPublicId}
            onChange={(url, publicId) => {
              updateField('grade12ResultsUrl', url);
              updateField('grade12ResultsPublicId', publicId);
            }}
            documentType="grade12-results"
            aspectRatio="free"
            maxSizeMB={5}
          />
        </div>
      </div>

      {/* Current Academic Records */}
      <div className="border-t border-border pt-6">
        <h3 className="text-base font-semibold text-foreground mb-4">
            Current Academic Records <span className="text-muted-foreground">(if applicable)</span>
          </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Current Institution
            </label>
            <Input className="w-full" type="text" value={formData.currentInstitution || ''} onChange={(e) => updateField('currentInstitution', e.target.value)} placeholder="University of Zambia" />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Current Programme
            </label>
            <Input className="w-full" type="text" value={formData.currentProgramme || ''} onChange={(e) => updateField('currentProgramme', e.target.value)} placeholder="BSc Computer Science" />
          </div>
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">
              Current Year
            </label>
            <Input className="w-full" type="number" value={formData.currentYear || ''} onChange={(e) => updateField('currentYear', parseInt(e.target.value) || 0)} placeholder="3" min={1} max={10} />
          </div>
        </div>
        <div className="mt-4">
          <label className="block text-sm font-medium text-foreground mb-1">
            Academic Summary
          </label>
          <Textarea className="w-full resize-y" value={formData.academicSummary || ''} onChange={(e) => updateField('academicSummary', e.target.value)} rows={3} placeholder="Brief summary of your current academic standing..." />
        </div>
        <div className="mt-4">
          <ImageUploader
            label="Academic Records Document"
            description="Upload current transcript or academic record (optional)"
            value={formData.academicRecordsUrl}
            publicId={formData.academicRecordsPublicId}
            onChange={(url, publicId) => {
              updateField('academicRecordsUrl', url);
              updateField('academicRecordsPublicId', publicId);
            }}
            documentType="academic-records"
            aspectRatio="free"
            maxSizeMB={5}
          />
        </div>
      </div>
    </div>
  );
}
