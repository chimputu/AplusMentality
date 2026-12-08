import { describe, expect, it } from 'vitest';
import { canAutoPublishMaterial, type MaterialPublicationCandidate } from './publication-policy';

function candidate(overrides: Partial<MaterialPublicationCandidate> = {}): MaterialPublicationCandidate {
  return {
    status: 'PENDING_REVIEW',
    visibility: 'COURSE',
    institutionId: 'institution-a',
    courseId: 'course-a',
    files: [{ fileState: 'CLEAN', uploadState: 'COMPLETED' }],
    uploader: {
      clerkId: 'clerk-uploader',
      role: 'STUDENT',
      institutionId: 'institution-a',
      isVerifiedTutor: false,
      tutorProfile: null,
    },
    course: { createdBy: 'clerk-lecturer', institutionId: 'institution-a' },
    ...overrides,
  };
}

describe('canAutoPublishMaterial', () => {
  it('keeps student contributions pending and denies missing or non-clean files', () => {
    expect(canAutoPublishMaterial(candidate())).toBe(false);
    expect(canAutoPublishMaterial(candidate({ files: [{ fileState: 'QUARANTINED', uploadState: 'COMPLETED' }] }))).toBe(false);
    expect(canAutoPublishMaterial(candidate({ files: [] }))).toBe(false);
  });

  it('allows authorized institution admins and course-owning lecturers after a clean scan', () => {
    expect(canAutoPublishMaterial(candidate({ uploader: {
      clerkId: 'clerk-admin', role: 'ADMIN', institutionId: 'institution-a', isVerifiedTutor: false, tutorProfile: null,
    } }))).toBe(true);
    expect(canAutoPublishMaterial(candidate({ uploader: {
      clerkId: 'clerk-lecturer', role: 'LECTURER', institutionId: 'institution-a', isVerifiedTutor: false, tutorProfile: null,
    } }))).toBe(true);
    expect(canAutoPublishMaterial(candidate({ uploader: {
      clerkId: 'clerk-other', role: 'LECTURER', institutionId: 'institution-a', isVerifiedTutor: false, tutorProfile: null,
    } }))).toBe(false);
  });

  it('requires a currently verified and course-assigned tutor with matching institution scope', () => {
    const tutor = {
      clerkId: 'clerk-tutor',
      role: 'TUTOR',
      institutionId: 'institution-a',
      isVerifiedTutor: true,
      tutorProfile: { institutionId: 'institution-a', isActive: true, isVerified: true, courseIds: ['course-a'] },
    };
    expect(canAutoPublishMaterial(candidate({ uploader: tutor }))).toBe(true);
    expect(canAutoPublishMaterial(candidate({ uploader: { ...tutor, isVerifiedTutor: false } }))).toBe(false);
    expect(canAutoPublishMaterial(candidate({ uploader: { ...tutor, tutorProfile: { ...tutor.tutorProfile!, courseIds: ['course-b'] } } }))).toBe(false);
    expect(canAutoPublishMaterial(candidate({ uploader: { ...tutor, institutionId: 'institution-b' } }))).toBe(false);
  });
});