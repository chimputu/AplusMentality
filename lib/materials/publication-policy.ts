export interface MaterialPublicationCandidate {
  status: string;
  visibility: string;
  institutionId: string | null;
  courseId: string | null;
  files: Array<{ fileState: string; uploadState: string }>;
  uploader: {
    clerkId: string;
    role: string;
    institutionId: string | null;
    isVerifiedTutor: boolean;
    tutorProfile: {
      institutionId: string | null;
      isActive: boolean;
      isVerified: boolean;
      courseIds: string[];
    } | null;
  } | null;
  course: { createdBy: string; institutionId: string | null } | null;
}

export function canAutoPublishMaterial(material: MaterialPublicationCandidate): boolean {
  if (material.status !== 'PENDING_REVIEW'
    || !material.files.some((file) => file.fileState === 'CLEAN' && file.uploadState === 'COMPLETED')
    || !material.uploader) return false;

  const uploader = material.uploader;
  if (uploader.role === 'SUPER_ADMIN') {
    return material.institutionId === null && material.visibility === 'PUBLIC';
  }
  if (!material.institutionId || uploader.institutionId !== material.institutionId) return false;
  if (uploader.role === 'ADMIN') return true;
  if (!material.courseId || !material.course || material.course.institutionId !== material.institutionId) return false;
  if (uploader.role === 'LECTURER') return material.course.createdBy === uploader.clerkId;
  if (uploader.role !== 'TUTOR' || !uploader.isVerifiedTutor) return false;

  const tutor = uploader.tutorProfile;
  return Boolean(tutor
    && tutor.isActive
    && tutor.isVerified
    && tutor.institutionId === material.institutionId
    && tutor.courseIds.includes(material.courseId));
}