'use client';
import type { TutorApplicationFormData, TeachableCourse } from './tutor-application-wizard';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

import { Plus, X } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';

interface Props {
  formData: TutorApplicationFormData;
  updateField: (field: string, value: unknown) => void;
  courses?: TeachableCourse[];
}

const TEACHING_MODES = ['ONLINE', 'HYBRID', 'PHYSICAL'] as const;
const LEVELS = ['Beginner', 'Intermediate', 'Advanced'] as const;

export default function Step7Offerings({ formData, updateField, courses = [] }: Props) {
  const offerings = formData.offerings || [];
  const availableCourses = courses.filter(
    (c) => !formData.institutionId || !c.institutionId || c.institutionId === formData.institutionId,
  );
  const pickCourse = (index: number, courseId: string) => {
    const course = availableCourses.find((c) => c.id === courseId);
    const next = [...offerings];
    next[index] = { ...next[index], courseId, title: course ? `${course.code} - ${course.title}` : '' };
    updateField('offerings', next);
  };

  const addOffering = () => {
    if (offerings.length >= 20) return;
    const newOfferings = [...offerings, {
      courseId: '',
      title: '',
      description: '',
      level: 'Beginner',
      priceZMW: 0,
      durationMinutes: 60,
      maxStudentsPerSession: 1,
      modes: ['ONLINE'],
      prerequisites: '',
      learningOutcomes: [],
    }];
    updateField('offerings', newOfferings);
  };

  const removeOffering = (index: number) => {
    const newOfferings = offerings.filter((_: unknown, i: number) => i !== index);
    updateField('offerings', newOfferings);
  };

  const updateOffering = (index: number, field: string, value: unknown) => {
    const newOfferings = [...offerings];
    newOfferings[index] = { ...newOfferings[index], [field]: value };
    updateField('offerings', newOfferings);
  };

  const toggleMode = (index: number, mode: string) => {
    const newOfferings = [...offerings];
    const currentModes = newOfferings[index].modes || [];
    if (currentModes.includes(mode)) {
      if (currentModes.length > 1) {
        newOfferings[index].modes = currentModes.filter((m: string) => m !== mode);
      }
    } else {
      newOfferings[index].modes = [...currentModes, mode];
    }
    updateField('offerings', newOfferings);
  };

  const addLearningOutcome = (index: number) => {
    const newOfferings = [...offerings];
    newOfferings[index].learningOutcomes = [...(newOfferings[index].learningOutcomes || []), ''];
    updateField('offerings', newOfferings);
  };

  const removeLearningOutcome = (offeringIndex: number, outcomeIndex: number) => {
    const newOfferings = [...offerings];
    newOfferings[offeringIndex].learningOutcomes = newOfferings[offeringIndex].learningOutcomes.filter(
      (_: string, i: number) => i !== outcomeIndex
    );
    updateField('offerings', newOfferings);
  };

  const updateLearningOutcome = (offeringIndex: number, outcomeIndex: number, value: string) => {
    const newOfferings = [...offerings];
    const outcomes = [...newOfferings[offeringIndex].learningOutcomes];
    outcomes[outcomeIndex] = value;
    newOfferings[offeringIndex].learningOutcomes = outcomes;
    updateField('offerings', newOfferings);
  };

  return (
    <div className="space-y-6">
      <div>
        <p className="text-sm text-muted-foreground mb-4">
          Choose the courses you want to teach from the available courses at your university, with pricing and details. If no courses are listed yet, you can leave this blank and apply for courses once they are published—or type a course title below.
        </p>
        {availableCourses.length === 0 && (
          <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            No unassigned courses are listed for your university right now. You can leave this step blank and continue, or add a course title manually so the admin knows what you teach. Once approved, you can apply for courses as they become available.
          </div>
        )}
        <div className="flex items-center justify-between mb-4">
          <span className="text-sm text-muted-foreground">
            {offerings.length}/20 courses
          </span>
          <Button variant="ghost" className="gap-1" type="button" onClick={addOffering} disabled={offerings.length >= 20}>
            <Plus className="w-4 h-4" />
            Add Course
          </Button>
        </div>
      </div>

      {offerings.map((off, index) => (
        <div
          key={index}
          className="p-4 rounded-control border border-control-border space-y-4"
        >
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-foreground">
              Course {index + 1}
            </span>
            <button
              type="button"
              onClick={() => removeOffering(index)}
              className="text-destructive hover:text-red-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {availableCourses.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Course from catalog (optional)
                </label>
                <select
                  value={off.courseId || ''}
                  onChange={(e) => pickCourse(index, e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-control-border dark:border-gray-600 bg-white dark:bg-card text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                >
                  <option value="">Not listed / enter title manually…</option>
                  {availableCourses
                    .filter((c) => c.id === off.courseId || !offerings.some((o, i) => i !== index && o.courseId === c.id))
                    .map((c) => (
                      <option key={c.id} value={c.id}>{c.code} - {c.title}</option>
                    ))}
                </select>
              </div>
            )}

            {!off.courseId && (
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Course Title <span className="text-destructive">*</span>
                </label>
                <Input
                  className="w-full"
                  type="text"
                  value={off.title || ''}
                  onChange={(e) => updateOffering(index, 'title', e.target.value)}
                  placeholder="e.g. Introduction to Calculus"
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Level <span className="text-destructive">*</span>
              </label>
              <select
                value={off.level || 'Beginner'}
                onChange={(e) => updateOffering(index, 'level', e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-control-border dark:border-gray-600 bg-white dark:bg-card text-foreground text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              >
                {LEVELS.map((level) => (
                  <option key={level} value={level}>{level}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Price (ZMW) <span className="text-destructive">*</span>
              </label>
              <Input className="w-full" type="number" value={off.priceZMW || 0} onChange={(e) => updateOffering(index, 'priceZMW', parseInt(e.target.value) || 0)} min={0} />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Duration (minutes) <span className="text-destructive">*</span>
              </label>
              <Input className="w-full" type="number" value={off.durationMinutes || 60} onChange={(e) => updateOffering(index, 'durationMinutes', parseInt(e.target.value) || 60)} min={15} max={300} />
            </div>

            <div>
              <label className="block text-xs font-medium text-muted-foreground mb-1">
                Max Students Per Session
              </label>
              <Input className="w-full" type="number" value={off.maxStudentsPerSession || 1} onChange={(e) => updateOffering(index, 'maxStudentsPerSession', parseInt(e.target.value) || 1)} min={1} max={100} />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Description <span className="text-destructive">*</span>
            </label>
            <Textarea className="w-full resize-y" value={off.description || ''} onChange={(e) => updateOffering(index, 'description', e.target.value)} rows={3} placeholder="Describe what students will learn in this course..." />
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-2">
              Teaching Modes <span className="text-destructive">*</span>
            </label>
            <div className="flex gap-4">
              {TEACHING_MODES.map((mode) => (
                <label key={mode} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={(off.modes || []).includes(mode)}
                    onChange={() => toggleMode(index, mode)}
                    className="rounded border-control-border text-primary focus:ring-ring"
                  />
                  <span className="text-sm text-foreground">{mode}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-muted-foreground mb-1">
              Prerequisites
            </label>
            <Textarea className="w-full resize-y" value={off.prerequisites || ''} onChange={(e) => updateOffering(index, 'prerequisites', e.target.value)} rows={2} placeholder="Any prerequisites for this course..." />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-muted-foreground">
                Learning Outcomes
              </label>
              <Button variant="ghost" size="sm" className="gap-1" type="button" onClick={() => addLearningOutcome(index)} disabled={(off.learningOutcomes || []).length >= 10}>
                <Plus className="w-3 h-3" />
                Add
              </Button>
            </div>
            {(off.learningOutcomes || []).map((outcome: string, outcomeIndex: number) => (
              <div key={outcomeIndex} className="flex gap-2 mb-2">
                <Input className="flex-1" type="text" value={outcome} onChange={(e) => updateLearningOutcome(index, outcomeIndex, e.target.value)} placeholder="Student will be able to..." />
                <button
                  type="button"
                  onClick={() => removeLearningOutcome(index, outcomeIndex)}
                  className="text-destructive hover:text-red-700"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      ))}

      {offerings.length === 0 && (
        <p className="text-sm text-muted-foreground dark:text-muted-foreground text-center py-4">
          No courses added yet. Add at least 1 course you teach.
        </p>
      )}
    </div>
  );
}
