'use server';

import { auth } from '@clerk/nextjs/server';
import { randomUUID } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import { headers } from 'next/headers';
import { z } from 'zod';
import { prisma } from '@/lib/prisma';
import { deleteTutorPhoto, uploadTutorPhotoFromUrl } from '@/lib/cloudinary';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { withRetry } from '@/lib/retry';
import {
  fullApplicationSchema,
  approveApplicationSchema,
  rejectApplicationSchema,
  requestInfoSchema,
  listApplicationsSchema,
} from '@/lib/validations/tutor-application';
import {
  sendTutorApplicationEmail,
  createSubmittedEmail,
  createApprovedEmail,
  createRejectedEmail,
} from '@/lib/email';
import { updateUserClerkOrgRole } from '@/lib/clerk-org';
import type { Prisma } from '../../generated/prisma/client';
import { mirrorUserRoleMetadataToClerk } from '@/lib/clerk/safety';
import type { OrgScope } from '@/lib/auth/org-scope';
import {
  PRIVATE_TUTOR_DOCUMENT_STORAGE_FIELDS,
  createTutorAvatarSourceUrl,
  createTutorDocumentAccessUrls,
  isOwnedPrivateTutorDocument,
  type PrivateTutorDocumentType,
  type TutorApplicationDocumentFields,
} from '@/lib/tutor-documents';

// ============================================
// Internal Helpers
// ============================================

function withSanitizedTutorDocuments<T extends TutorApplicationDocumentFields & { id: string }>(
  application: T,
) {
  const documents = createTutorDocumentAccessUrls(application.id, application);
  const sanitized = { ...application } as Omit<
    T,
    (typeof PRIVATE_TUTOR_DOCUMENT_STORAGE_FIELDS)[number]
  >;
  for (const field of PRIVATE_TUTOR_DOCUMENT_STORAGE_FIELDS) {
    delete (sanitized as Record<string, unknown>)[field];
  }
  return {
    ...sanitized,
    documents,
    profilePhotoUrl: documents['profile-photo'],
    cvUrl: documents.cv,
    nrcFrontUrl: documents['nrc-front'],
    nrcBackUrl: documents['nrc-back'],
    grade12ResultsUrl: documents['grade12-results'],
    academicRecordsUrl: documents['academic-records'],
  };
}

async function requireAuth() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) throw new Error('User not found');
  return user;
}

async function requireAdmin() {
  const { userId } = await auth();
  if (!userId) throw new Error('Unauthorized');

  const user = await prisma.user.findUnique({ where: { clerkId: userId } });
  if (!user) throw new Error('User not found');

  if (user.role !== 'ADMIN' && user.role !== 'SUPER_ADMIN') {
    throw new Error('Admin access required');
  }
  if (user.role === 'ADMIN' && !user.institutionId) {
    throw new Error('Admin must be assigned to an institution.');
  }
  return user;
}

async function requireAdminWithOrg(): Promise<{
  admin: Awaited<ReturnType<typeof requireAdmin>>;
  scope: OrgScope;
}> {
  const admin = await requireAdmin();
  if (admin.role === 'SUPER_ADMIN') {
    return {
      admin,
      scope: {
        userId: admin.id,
        clerkUserId: admin.clerkId,
        clerkOrgId: '',
        institutionId: '',
        institutionName: '',
        orgRole: '',
        appRole: 'SUPER_ADMIN',
        isSuperAdmin: true,
        year: null,
        period: null,
      },
    };
  }
  return {
    admin,
    scope: {
      userId: admin.id,
      clerkUserId: admin.clerkId,
      clerkOrgId: admin.clerkOrgId ?? '',
      institutionId: admin.institutionId!,
      institutionName: '',
      orgRole: admin.clerkOrgRole ?? 'org:admin',
      appRole: 'ADMIN',
      isSuperAdmin: false,
      year: admin.year,
      period: admin.period,
    },
  };
}

// ============================================
// Student: Submit Tutor Application
// ============================================

export async function submitTutorApplication(rawInput: unknown) {
  try {
    const user = await requireAuth();

    let input: z.infer<typeof fullApplicationSchema>;
    try {
      input = fullApplicationSchema.parse(rawInput);
    } catch (validationErr: unknown) {
      console.error('[submitTutorApplication] Validation failed');
      const issue = validationErr instanceof z.ZodError ? validationErr.issues[0] : null;
      const firstError = issue
        ? issue.path.length > 0
          ? `${issue.path.join('.')}: ${issue.message}`
          : issue.message
        : 'Invalid application data';
      return { success: false, error: firstError };
    }

    const privateDocumentFields = [
      ['profilePhotoUrl', 'profilePhotoPublicId', 'profile-photo'],
      ['cvUrl', 'cvPublicId', 'cv'],
      ['nrcFrontUrl', 'nrcFrontPublicId', 'nrc-front'],
      ['nrcBackUrl', 'nrcBackPublicId', 'nrc-back'],
      ['grade12ResultsUrl', 'grade12ResultsPublicId', 'grade12-results'],
      ['academicRecordsUrl', 'academicRecordsPublicId', 'academic-records'],
    ] as const satisfies readonly (readonly [string, string, PrivateTutorDocumentType])[];
    for (const [urlField, publicIdField, documentType] of privateDocumentFields) {
      const url = input[urlField];
      const publicId = input[publicIdField];
      if (publicId && !isOwnedPrivateTutorDocument(publicId, user.id, documentType)) {
        return { success: false, error: 'Please re-upload your private documents before submitting.' };
      }
      if (url && !publicId) {
        return { success: false, error: 'Please re-upload your private documents before submitting.' };
      }
    }

    // Check if user already has an active application
    const existing = await withRetry(
      async () => prisma.tutorApplication.findUnique({
        where: { userId: user.id },
        include: { references: true, offerings: true },
      }),
      { attempts: 3, delayMs: 500 }
    );

    if (existing && existing.status !== 'REJECTED' && existing.status !== 'WITHDRAWN') {
      return { success: false, error: 'You already have a pending or approved application' };
    }

    let application;

    if (existing) {
      await withRetry(
        async () => prisma.tutorReference.deleteMany({ where: { tutorApplicationId: existing.id } }),
        { attempts: 3, delayMs: 500 }
      );
      await withRetry(
        async () => prisma.tutorOffering.deleteMany({ where: { tutorApplicationId: existing.id } }),
        { attempts: 3, delayMs: 500 }
      );

      application = await withRetry(async () => {
        return prisma.tutorApplication.update({
          where: { id: existing.id },
          data: {
            fullName: input.fullName,
            email: input.email,
            phone: input.phone,
            qualifications: (input.qualifications ?? undefined) as Prisma.InputJsonValue | undefined,
            experienceYears: input.experienceYears,
            cvUrl: null,
            cvPublicId: input.cvPublicId || null,
            teachingPhilosophy: input.teachingPhilosophy,
            institutionId: input.institutionId,
            status: 'PENDING',
            adminNotes: null,
            rejectionReason: null,
            reviewedAt: null,
            decidedAt: null,
            profilePhotoUrl: null,
            profilePhotoPublicId: input.profilePhotoPublicId,
            nrcFrontUrl: null,
            nrcFrontPublicId: input.nrcFrontPublicId,
            nrcBackUrl: null,
            nrcBackPublicId: input.nrcBackPublicId,
            nrcNumber: input.nrcNumber || null,
            grade12School: input.grade12School,
            grade12Year: input.grade12Year,
            grade12ResultsUrl: null,
            grade12ResultsPublicId: input.grade12ResultsPublicId || null,
            grade12Summary: input.grade12Summary,
            currentInstitution: input.currentInstitution,
            currentProgramme: input.currentProgramme,
            currentYear: input.currentYear,
            academicRecordsUrl: null,
            academicRecordsPublicId: input.academicRecordsPublicId || null,
            academicSummary: input.academicSummary,
            teachingModes: input.teachingModes,
            physicalLocation: input.physicalLocation,
            teachingSchedule: (input.teachingSchedule ?? undefined) as Prisma.InputJsonValue | undefined,
            hourlyRateZMW: input.hourlyRateZMW,
            minimumBookingHours: input.minimumBookingHours,
            isReadyToTeach: input.isReadyToTeach,
            references: {
              create: input.references.map((ref) => ({
                fullName: ref.fullName,
                relationship: ref.relationship,
                email: ref.email,
                phone: ref.phone,
                institution: ref.institution,
              })),
            },
            offerings: {
              create: input.offerings.map((off) => ({
                courseId: off.courseId || null,
                title: off.title,
                description: off.description ?? '',
                level: off.level,
                priceZMW: off.priceZMW,
                durationMinutes: off.durationMinutes,
                maxStudentsPerSession: off.maxStudentsPerSession,
                modes: off.modes,
                schedule: (off.schedule ?? undefined) as Prisma.InputJsonValue | undefined,
                prerequisites: off.prerequisites,
                learningOutcomes: off.learningOutcomes,
              })),
            },
          },
          include: { references: true, offerings: true },
        });
      }, { attempts: 3, delayMs: 500 });
    } else {
      application = await withRetry(async () => {
        return prisma.tutorApplication.create({
          data: {
            userId: user.id,
            fullName: input.fullName,
            email: input.email,
            phone: input.phone,
            qualifications: (input.qualifications ?? undefined) as Prisma.InputJsonValue | undefined,
            experienceYears: input.experienceYears,
            cvUrl: null,
            cvPublicId: input.cvPublicId || null,
            teachingPhilosophy: input.teachingPhilosophy,
            institutionId: input.institutionId,
            status: 'PENDING',
            profilePhotoUrl: null,
            profilePhotoPublicId: input.profilePhotoPublicId,
            nrcFrontUrl: null,
            nrcFrontPublicId: input.nrcFrontPublicId,
            nrcBackUrl: null,
            nrcBackPublicId: input.nrcBackPublicId,
            nrcNumber: input.nrcNumber || null,
            grade12School: input.grade12School,
            grade12Year: input.grade12Year,
            grade12ResultsUrl: null,
            grade12ResultsPublicId: input.grade12ResultsPublicId || null,
            grade12Summary: input.grade12Summary,
            currentInstitution: input.currentInstitution,
            currentProgramme: input.currentProgramme,
            currentYear: input.currentYear,
            academicRecordsUrl: null,
            academicRecordsPublicId: input.academicRecordsPublicId || null,
            academicSummary: input.academicSummary,
            teachingModes: input.teachingModes,
            physicalLocation: input.physicalLocation,
            teachingSchedule: (input.teachingSchedule ?? undefined) as Prisma.InputJsonValue | undefined,
            hourlyRateZMW: input.hourlyRateZMW,
            minimumBookingHours: input.minimumBookingHours,
            isReadyToTeach: input.isReadyToTeach,
            references: {
              create: input.references.map((ref) => ({
                fullName: ref.fullName,
                relationship: ref.relationship,
                email: ref.email,
                phone: ref.phone,
                institution: ref.institution,
              })),
            },
            offerings: {
              create: input.offerings.map((off) => ({
                courseId: off.courseId || null,
                title: off.title,
                description: off.description ?? '',
                level: off.level,
                priceZMW: off.priceZMW,
                durationMinutes: off.durationMinutes,
                maxStudentsPerSession: off.maxStudentsPerSession,
                modes: off.modes,
                schedule: (off.schedule ?? undefined) as Prisma.InputJsonValue | undefined,
                prerequisites: off.prerequisites,
                learningOutcomes: off.learningOutcomes,
              })),
            },
          },
          include: { references: true, offerings: true },
        });
      }, { attempts: 3, delayMs: 500 });
    }

    // Send email notification to admins of the application's institution
    // (plus SUPER_ADMINs) — never broadcast applicant PII to unrelated tenants.
    const notifyInstitutionId = application.institutionId ?? input.institutionId;
    const admins = await withRetry(
      async () => prisma.user.findMany({
        where: {
          OR: [
            { role: 'SUPER_ADMIN' },
            ...(notifyInstitutionId
              ? [{ role: 'ADMIN' as const, institutionId: notifyInstitutionId }]
              : []),
          ],
        },
        select: { email: true },
      }),
      { attempts: 3, delayMs: 500 }
    ).catch(() => {
      console.error('[submitTutorApplication] Failed to fetch administrators');
      return [] as Array<{ email: string }>;
    });
    for (const admin of admins) {
      const email = createSubmittedEmail(admin.email, input.fullName, input.email);
      await sendTutorApplicationEmail(email).catch(() =>
        console.error('[submitTutorApplication] Failed to send notification email')
      );
    }

    revalidatePath('/apply-as-tutor');
    revalidatePath('/apply-as-tutor/status');
    revalidatePath('/admin/tutor-applications');
    revalidatePath('/admin');
    return { success: true, applicationId: application.id };
  } catch (err: unknown) {
    const code = typeof err === 'object' && err !== null && 'code' in err && typeof err.code === 'string'
      ? err.code
      : undefined;
    console.error('[submitTutorApplication] Failed to submit application', code ? { code } : {});

    // Handle database errors with user-friendly messages — always RETURN, never throw
    if (code === 'P2021' || code === 'P2025') {
      return { success: false, error: 'Application system is currently being set up. Please try again later.' };
    }
    if (code === 'P1001' || code === 'P1002' || code === 'P1008') {
      return { success: false, error: 'Database connection issue. Please try again in a moment.' };
    }
    // Handle constraint violations (e.g. field too long, not null violation)
    if (code === 'P2002') {
      return { success: false, error: 'A unique constraint was violated. Please check your data and try again.' };
    }
    if (code === 'P2000') {
      return { success: false, error: 'Data constraint violation. Please check your input and try again.' };
    }
    // Handle any other Prisma errors
    if (code?.startsWith('P')) {
      return { success: false, error: 'A database error occurred. Please try again later.' };
    }

    return { success: false, error: 'An unexpected error occurred. Please try again.' };
  }
}

// ============================================
// Student: Get My Application
// ============================================

export async function getMyTutorApplication() {
  const user = await requireAuth();

  const application = await prisma.tutorApplication.findUnique({
    where: { userId: user.id },
    include: {
      institution: { select: { id: true, name: true, shortName: true } },
    },
  });

  if (!application) return null;

  const sanitized = withSanitizedTutorDocuments(application);

  return {
    id: sanitized.id,
    fullName: sanitized.fullName,
    email: sanitized.email,
    phone: sanitized.phone,
    qualifications: sanitized.qualifications,
    experienceYears: sanitized.experienceYears,
    documents: sanitized.documents,
    profilePhotoUrl: sanitized.profilePhotoUrl,
    cvUrl: sanitized.cvUrl,
    nrcFrontUrl: sanitized.nrcFrontUrl,
    nrcBackUrl: sanitized.nrcBackUrl,
    grade12ResultsUrl: sanitized.grade12ResultsUrl,
    academicRecordsUrl: sanitized.academicRecordsUrl,
    teachingPhilosophy: sanitized.teachingPhilosophy,
    status: sanitized.status,
    rejectionReason: sanitized.rejectionReason,
    adminNotes: sanitized.adminNotes,
    submittedAt: sanitized.submittedAt,
    reviewedAt: sanitized.reviewedAt,
    decidedAt: sanitized.decidedAt,
    institution: sanitized.institution,
  };
}

// ============================================
// Student: Withdraw Application
// ============================================

export async function withdrawTutorApplication() {
  const user = await requireAuth();

  const application = await prisma.tutorApplication.findUnique({
    where: { userId: user.id },
  });

  if (!application) throw new Error('No application found');
  if (application.status === 'APPROVED') throw new Error('Cannot withdraw an approved application');
  if (application.status === 'WITHDRAWN') throw new Error('Application already withdrawn');

  await prisma.tutorApplication.update({
    where: { id: application.id },
    data: { status: 'WITHDRAWN' },
  });

  revalidatePath('/apply-as-tutor');
  return { success: true };
}

// ============================================
// Admin: List Applications
// ============================================

export async function listTutorApplications(rawInput?: unknown) {
  const { scope } = await requireAdminWithOrg();

  const input = listApplicationsSchema.parse(rawInput || {});
  const skip = (input.page - 1) * input.limit;

  const where: Prisma.TutorApplicationWhereInput = scope.isSuperAdmin ? {} : { institutionId: scope.institutionId };
  if (scope.isSuperAdmin && input.institutionId) where.institutionId = input.institutionId;
  if (input.status) where.status = input.status;

  const [total, applications] = await Promise.all([
    prisma.tutorApplication.count({ where }),
    prisma.tutorApplication.findMany({
      where,
      skip,
      take: input.limit,
      orderBy: { submittedAt: 'desc' },
      include: {
        user: {
          select: {
            id: true,
            firstName: true,
            lastName: true,
            email: true,
            imageUrl: true,
            role: true,
          },
        },
        institution: { select: { id: true, name: true, shortName: true } },
      },
    }),
  ]);

  const items = applications.map((a) => ({
    id: a.id,
    userId: a.userId,
    fullName: a.fullName,
    email: a.email,
    phone: a.phone,
    experienceYears: a.experienceYears,
    status: a.status,
    adminNotes: a.adminNotes,
    rejectionReason: a.rejectionReason,
    submittedAt: a.submittedAt,
    reviewedAt: a.reviewedAt,
    decidedAt: a.decidedAt,
    user: a.user,
    institution: a.institution,
  }));

  return {
    applications: items,
    total,
    page: input.page,
    limit: input.limit,
    totalPages: Math.ceil(total / input.limit),
  };
}

// ============================================
// Admin: Get Single Application
// ============================================

export async function getTutorApplication(applicationId: string) {
  const { scope } = await requireAdminWithOrg();

  const application = await prisma.tutorApplication.findUnique({
    where: { id: applicationId },
    include: {
      user: {
        select: {
          id: true,
          clerkId: true,
          firstName: true,
          lastName: true,
          email: true,
          imageUrl: true,
          role: true,
          institutionId: true,
        },
      },
      institution: { select: { id: true, name: true, shortName: true } },
      references: true,
      offerings: {
        include: {
          course: { select: { id: true, code: true, title: true, tutorId: true } },
        },
      },
    },
  });

  if (!application) return null;

  // Multi-tenant isolation: only allow access to applications from the admin's institution
  if (!scope.isSuperAdmin && application.institutionId !== scope.institutionId) {
    return null;
  }

  return withSanitizedTutorDocuments(application);
}

// ============================================
// Admin: Approve Application
// ============================================

export async function approveTutorApplication(rawInput: unknown) {
  const { admin, scope } = await requireAdminWithOrg();

  const input = approveApplicationSchema.parse(rawInput);

  const application = await prisma.tutorApplication.findUnique({
    where: { id: input.applicationId },
  });

  if (!application) throw new Error('Application not found');

  // Multi-tenant isolation: only allow approving applications from the admin's institution (SUPER_ADMIN has global access)
  if (!scope.isSuperAdmin && application.institutionId !== scope.institutionId) {
    throw new Error('Application not found');
  }

  if (application.status !== 'PENDING' && application.status !== 'UNDER_REVIEW') {
    throw new Error('Only pending or under-review applications can be approved');
  }

  // Fetch application with user, institution, and offerings for email, Clerk org, and Tutor creation
  const fullApplication = await prisma.tutorApplication.findUnique({
    where: { id: input.applicationId },
    include: {
      user: { select: { id: true, clerkId: true, email: true } },
      institution: { select: { id: true, name: true, shortName: true, clerkOrgId: true } },
      offerings: true,
    },
  });

  if (!fullApplication) throw new Error('Application not found');

  // Promote a resized public derivative of the private application photo for
  // the tutor's public profile. Never reuse the private authenticated URL and
  // never mutate the source application asset.
  let publicAvatar: { secure_url: string; public_id: string } | null = null;
  if (application.profilePhotoPublicId || application.profilePhotoUrl) {
    const sourceUrl = createTutorAvatarSourceUrl(
      application.userId,
      application.profilePhotoPublicId,
      application.profilePhotoUrl,
    );
    if (!sourceUrl) {
      throw new Error('Application profile photo must be re-uploaded before approval');
    }
    try {
      publicAvatar = await uploadTutorPhotoFromUrl(sourceUrl, randomUUID());
    } catch {
      console.error('[approveTutorApplication] Failed to create public avatar derivative');
      throw new Error('Failed to prepare tutor profile photo');
    }
  }

  const requestId = (await headers()).get('x-request-id');
  try {
    await prisma.$transaction(async (tx) => {
      // Update application status
      await tx.tutorApplication.update({
        where: { id: input.applicationId },
        data: {
          status: 'APPROVED',
          adminNotes: input.adminNotes,
          reviewedAt: new Date(),
          decidedAt: new Date(),
        },
      });

      // Mark user as verified tutor, update role to TUTOR, and promote the public avatar derivative
      await tx.user.update({
        where: { id: application.userId },
        data: {
          role: 'TUTOR',
          clerkOrgRole: 'org:tutor',
          isVerifiedTutor: true,
          ...(publicAvatar ? { imageUrl: publicAvatar.secure_url } : {}),
        },
      });

      // Auto-create Tutor record if one doesn't already exist for this user
      const existingTutor = await tx.tutor.findUnique({
        where: { userId: application.userId },
      });

      if (!existingTutor) {
        // Derive mode from the first offering's modes, defaulting to 'online'
        const firstOffering = fullApplication.offerings[0];
        const mode = (firstOffering?.modes?.[0] ?? 'online').toLowerCase();

        const createdTutor = await tx.tutor.create({
          data: {
            userId: application.userId,
            fullName: application.fullName,
            email: application.email,
            phone: application.phone,
            bio: application.teachingPhilosophy,
            avatarUrl: publicAvatar?.secure_url ?? null,
            profileImagePublicId: publicAvatar?.public_id ?? null,
            yearsExperience: application.experienceYears,
            mode,
            isVerified: true,
            isActive: true,
          },
        });

        // Create TutorSpecialty records from the application's course offerings.
        // SECURITY: only offerings whose course belongs to the application's own
        // institution are honored — applicants cannot attach to foreign courses.
        const appInstitutionId = fullApplication.institutionId ?? application.institutionId;
        const candidateOfferings = fullApplication.offerings.filter(
          (offering) => offering.courseId != null
        );
        const inScopeCourses = candidateOfferings.length
          ? await tx.course.findMany({
              where: { id: { in: candidateOfferings.map((o) => o.courseId!) } },
              select: { id: true, programme: { select: { institutionId: true } } },
            })
          : [];
        const inScopeCourseIds = new Set(
          inScopeCourses
            .filter((c) => !appInstitutionId || c.programme?.institutionId === appInstitutionId)
            .map((c) => c.id)
        );
        const validOfferings = candidateOfferings.filter((o) => inScopeCourseIds.has(o.courseId!));

        if (validOfferings.length > 0) {
          const specialtyData = validOfferings.map((offering) => ({
            tutorId: createdTutor.id,
            courseId: offering.courseId!,
            personalRate: offering.priceZMW ? parseFloat(String(offering.priceZMW)) : undefined,
            groupEnabled: offering.maxStudentsPerSession > 1,
            groupRate:
              offering.maxStudentsPerSession > 1 && offering.priceZMW
                ? parseFloat(String(offering.priceZMW))
                : undefined,
            groupMaxSize: offering.maxStudentsPerSession > 1 ? offering.maxStudentsPerSession : undefined,
          }));

          await tx.tutorSpecialty.createMany({
            data: specialtyData,
            skipDuplicates: true,
          });

          // Auto-assign the tutor as the primary tutor for each selected course.
          // Course.tutorId references Tutor.id — not User.id.
          const courseIds = validOfferings.map((o) => o.courseId!);
          await tx.course.updateMany({
            where: { id: { in: courseIds }, tutorId: null },
            data: { tutorId: createdTutor.id },
          });
        }
      } else if (publicAvatar) {
        await tx.tutor.update({
          where: { id: existingTutor.id },
          data: {
            avatarUrl: publicAvatar.secure_url,
            profileImagePublicId: publicAvatar.public_id,
          },
        });
      }

      await writeSecurityAuditEvent(tx, {
        actorId: admin.id,
        tenantId: application.institutionId,
        action: 'tutor.application.approved',
        entityType: 'tutor_application',
        entityId: application.id,
        requestId,
      });
    });
  } catch (error) {
    if (publicAvatar) {
      await deleteTutorPhoto(publicAvatar.public_id);
    }
    throw error;
  }

  // Mirror the new TUTOR role (Prisma is the source of truth) into Clerk
  // publicMetadata so the applicant sees their tutor dashboard on refresh.
  const approvedUser = await prisma.user.findUnique({
    where: { id: application.userId },
    select: { clerkId: true, role: true, institutionId: true },
  });
  if (approvedUser) {
    await mirrorUserRoleMetadataToClerk(
      approvedUser.clerkId,
      approvedUser.role,
      approvedUser.institutionId
    );
  }

  // Send approval email to the applicant
  const instName = fullApplication.institution?.shortName || fullApplication.institution?.name;
  const approvedEmail = createApprovedEmail(
    fullApplication.user.email,
    fullApplication.fullName,
    instName
  );
  await sendTutorApplicationEmail(approvedEmail).catch(console.error);

  // Update user's Clerk organization role to tutor if institution has one
  if (fullApplication.institution?.clerkOrgId && fullApplication.user.clerkId) {
    await updateUserClerkOrgRole(
      fullApplication.user.clerkId,
      fullApplication.institution.clerkOrgId,
      'org:tutor'
    ).catch(console.error);
  }

  revalidatePath('/admin/tutor-applications');
  revalidatePath('/admin');
  revalidatePath('/apply-as-tutor/status');
  revalidatePath('/api/student/tutors');
  return { success: true };
}

// ============================================
// Admin: Reject Application
// ============================================

export async function rejectTutorApplication(rawInput: unknown) {
  const { admin, scope } = await requireAdminWithOrg();

  const input = rejectApplicationSchema.parse(rawInput);

  const application = await prisma.tutorApplication.findUnique({
    where: { id: input.applicationId },
    include: {
      user: { select: { id: true, email: true } },
    },
  });

  if (!application) throw new Error('Application not found');

  // Multi-tenant isolation: only allow rejecting applications from the admin's institution (SUPER_ADMIN has global access)
  if (!scope.isSuperAdmin && application.institutionId !== scope.institutionId) {
    throw new Error('Application not found');
  }

  if (application.status !== 'PENDING' && application.status !== 'UNDER_REVIEW') {
    throw new Error('Only pending or under-review applications can be rejected');
  }

  const requestId = (await headers()).get('x-request-id');
  await prisma.$transaction(async (transaction) => {
    await transaction.tutorApplication.update({
      where: { id: input.applicationId },
      data: {
        status: 'REJECTED',
        rejectionReason: input.rejectionReason,
        adminNotes: input.adminNotes,
        reviewedAt: new Date(),
        decidedAt: new Date(),
      },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: admin.id,
      tenantId: application.institutionId,
      action: 'tutor.application.rejected',
      entityType: 'tutor_application',
      entityId: application.id,
      requestId,
    });
  });

  // Send rejection email to the applicant
  const rejectedEmail = createRejectedEmail(
    application.user.email,
    application.fullName,
    input.rejectionReason
  );
  await sendTutorApplicationEmail(rejectedEmail).catch(console.error);

  revalidatePath('/admin/tutor-applications');
  revalidatePath('/admin');
  revalidatePath('/apply-as-tutor/status');
  return { success: true };
}

// ============================================
// Admin: Request More Info
// ============================================

export async function requestMoreInfo(rawInput: unknown) {
  const { admin, scope } = await requireAdminWithOrg();

  const input = requestInfoSchema.parse(rawInput);

  const application = await prisma.tutorApplication.findUnique({
    where: { id: input.applicationId },
  });

  if (!application) throw new Error('Application not found');

  // Multi-tenant isolation: only allow requesting info from the admin's institution (SUPER_ADMIN has global access)
  if (!scope.isSuperAdmin && application.institutionId !== scope.institutionId) {
    throw new Error('Application not found');
  }

  const requestId = (await headers()).get('x-request-id');
  await prisma.$transaction(async (transaction) => {
    await transaction.tutorApplication.update({
      where: { id: input.applicationId },
      data: {
        status: 'PENDING',
        adminNotes: input.adminNotes,
      },
    });

    await writeSecurityAuditEvent(transaction, {
      actorId: admin.id,
      tenantId: application.institutionId,
      action: 'tutor.application.info_requested',
      entityType: 'tutor_application',
      entityId: application.id,
      requestId,
    });
  });

  revalidatePath('/admin/tutor-applications');
  revalidatePath('/admin');
  revalidatePath('/apply-as-tutor/status');
  return { success: true };
}

// ============================================
// Admin: Get Application Stats
// ============================================

export async function getApplicationStats() {
  const { scope } = await requireAdminWithOrg();

  const counts = await prisma.tutorApplication.groupBy({
    where: scope.isSuperAdmin ? {} : { institutionId: scope.institutionId },
    by: ['status'],
    _count: { status: true },
  });

  const stats = {
    PENDING: 0,
    UNDER_REVIEW: 0,
    APPROVED: 0,
    REJECTED: 0,
    WITHDRAWN: 0,
    total: 0,
  };

  for (const c of counts) {
    stats[c.status] = c._count.status;
    stats.total += c._count.status;
  }

  return stats;
}
