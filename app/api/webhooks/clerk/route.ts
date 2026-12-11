import { randomUUID } from 'node:crypto';
import { Webhook } from 'svix';
import { headers } from 'next/headers';
import { WebhookEvent } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import cloudinary from '@/lib/cloudinary';
import { Prisma } from '@/generated/prisma/client';
import { AppRole } from '@/lib/clerk-org';
import { writeSecurityAuditEvent } from '@/lib/security/audit';
import { releaseMaterialStorage } from '@/lib/rate-limit';
import { abortPrivateMultipartUpload, deletePrivateObject } from '@/lib/materials/storage';

// SECURITY: Only allow these roles to be synced from Clerk org memberships.
// ADMIN and SUPER_ADMIN must be granted server-side only (via promote endpoint).
const ALLOWED_CLERK_SYNC_ROLES: Set<AppRole> = new Set(['STUDENT', 'TUTOR', 'LECTURER']);

/**
 * Map Clerk org roles to app roles, but never allow ADMIN or SUPER_ADMIN
 * from Clerk — those must be granted server-side only.
 */
function safeClerkToAppRole(clerkRole: string, currentRole: AppRole): AppRole {
  // Never override DB-authoritative ADMIN or SUPER_ADMIN roles from Clerk webhooks
  if (currentRole === 'SUPER_ADMIN' || currentRole === 'ADMIN') return currentRole;

  const mapped: Record<string, AppRole> = {
    'org:super_admin': 'SUPER_ADMIN',
    'org:admin': 'ADMIN',
    'org:tutor': 'TUTOR',
    'org:lecturer': 'LECTURER',
    'org:member': 'STUDENT',
  };
  const appRole = mapped[clerkRole] || currentRole;

  // SECURITY: Only allow STUDENT, TUTOR, LECTURER from Clerk
  if (ALLOWED_CLERK_SYNC_ROLES.has(appRole)) return appRole;

  // For ADMIN/SUPER_ADMIN from Clerk, keep the current role
  console.warn(
    `[Webhook] Clerk role ${clerkRole} maps to ${appRole}, but only STUDENT/TUTOR/LECTURER can be synced from Clerk. Keeping current role: ${currentRole}`
  );
  return currentRole;
}

async function deleteTutorAsset(publicId: string, type: 'authenticated' | 'upload') {
  const result = await cloudinary.uploader.destroy(publicId, {
    resource_type: 'image',
    type,
    invalidate: true,
  });

  if (result.result !== 'ok' && result.result !== 'not found') {
    throw new Error('Cloudinary asset deletion failed');
  }
}

export async function POST(req: Request) {
  // 1. Pull svix headers
  const headerPayload = await headers();
  const svixId = headerPayload.get('svix-id');
  const svixTimestamp = headerPayload.get('svix-timestamp');
  const svixSignature = headerPayload.get('svix-signature');

  if (!svixId || !svixTimestamp || !svixSignature) {
    return new Response('Missing svix headers', { status: 400 });
  }

  // 2. Read raw payload
  const payload = await req.text();
  const webhookSecret = process.env.CLERK_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return new Response('Webhook secret not configured', { status: 500 });
  }

  // 3. Verify signature
  const wh = new Webhook(webhookSecret);
  let evt: WebhookEvent;

  try {
    evt = wh.verify(payload, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as unknown as WebhookEvent;
  } catch {
    console.error('Webhook verification failed');
    return new Response('Webhook verification failed', { status: 400 });
  }

  const { type, data } = evt;

  // 4. Handle user.created / user.updated
  if (type === 'user.created' || type === 'user.updated') {
    const {
      id,
      email_addresses,
      primary_email_address_id,
      username,
      first_name,
      last_name,
      image_url,
    } = data;

    // SECURITY (C5): Require a Clerk-verified email address before provisioning/linking
    const primaryEmailObj =
      email_addresses.find((e) => e.id === primary_email_address_id) ?? email_addresses[0];
    const primaryEmail = primaryEmailObj?.email_address;
    const isEmailVerified = primaryEmailObj?.verification?.status === 'verified';

    if (!primaryEmail) {
      return new Response('No email found', { status: 400 });
    }

    if (!isEmailVerified) {
      console.warn('[Webhook] Skipping user sync for unverified email address');
      return new Response('Webhook received', { status: 200 });
    }

    const fullName =
      `${first_name || ''} ${last_name || ''}`.trim() || null;

    // Normalize: strip leading @, lowercase; fall back to email if username is not set
    const normalizedUsername = username
      ? username.replace(/^@/, '').toLowerCase()
      : primaryEmail;

    try {
      const existingByClerkId = await prisma.user.findUnique({
        where: { clerkId: id },
        select: { id: true },
      });

      if (existingByClerkId) {
        await prisma.user.update({
          where: { clerkId: id },
          data: {
            email: primaryEmail,
            username: normalizedUsername,
            firstName: first_name || null,
            lastName: last_name || null,
            name: fullName,
            imageUrl: image_url || null,
          },
        });
      } else {
        // SECURITY (C5): Email-based account linking is restricted to STUDENT accounts only.
        // Never allow email matching to link or take over TUTOR, LECTURER, ADMIN, or SUPER_ADMIN accounts.
        const existingByEmail = await prisma.user.findUnique({
          where: { email: primaryEmail },
          select: { id: true, role: true },
        });

        if (existingByEmail) {
          if (existingByEmail.role !== 'STUDENT') {
            console.warn('[Webhook] Blocked email-based account linking for non-STUDENT role');
            return new Response('Webhook received', { status: 200 });
          }

          await prisma.user.update({
            where: { id: existingByEmail.id },
            data: {
              clerkId: id,
              username: normalizedUsername,
              firstName: first_name || null,
              lastName: last_name || null,
              name: fullName,
              imageUrl: image_url || null,
            },
          });
        } else {
          await prisma.user.create({
            data: {
              clerkId: id,
              email: primaryEmail,
              username: normalizedUsername,
              firstName: first_name || null,
              lastName: last_name || null,
              name: fullName,
              imageUrl: image_url || null,
              role: 'STUDENT',
            },
          });
        }
      }

      // User synced successfully
    } catch {
      console.error('Error processing user webhook');
      return new Response('Error processing user', { status: 500 });
    }
  }

  // 5. Handle user.deleted
  if (type === 'user.deleted') {
    if (!data.id) {
      return new Response('Missing deleted user id', { status: 400 });
    }

    try {
      const user = await prisma.user.findUnique({
        where: { clerkId: data.id },
        include: {
          tutorApplication: {
            select: {
              id: true,
              cvPublicId: true,
              profilePhotoPublicId: true,
              nrcFrontPublicId: true,
              nrcBackPublicId: true,
              grade12ResultsPublicId: true,
              academicRecordsPublicId: true,
            },
          },
          tutorProfile: {
            select: { id: true, profileImagePublicId: true },
          },
        },
      });

      if (!user) {
        return new Response('Webhook received', { status: 200 });
      }

      const privateDocumentIds = [
        user.tutorApplication?.cvPublicId,
        user.tutorApplication?.profilePhotoPublicId,
        user.tutorApplication?.nrcFrontPublicId,
        user.tutorApplication?.nrcBackPublicId,
        user.tutorApplication?.grade12ResultsPublicId,
        user.tutorApplication?.academicRecordsPublicId,
      ].filter((publicId): publicId is string => Boolean(publicId));

      await Promise.all([
        ...[...new Set(privateDocumentIds)].map((publicId) =>
          deleteTutorAsset(publicId, 'authenticated')
        ),
        ...(user.tutorProfile?.profileImagePublicId
          ? [deleteTutorAsset(user.tutorProfile.profileImagePublicId, 'upload')]
          : []),
      ]);

      const ownedMaterials = await prisma.material.findMany({
        where: { uploaderId: data.id },
        select: {
          id: true,
          status: true,
          visibility: true,
          institutionId: true,
          deletedAt: true,
          files: { select: { objectKey: true, multipartUploadId: true, uploadState: true } },
        },
      });
      const retainedMaterials = ownedMaterials.filter((material) =>
        material.status === 'PUBLISHED' && material.visibility !== 'PRIVATE' && material.deletedAt === null,
      );
      const materialsToDelete = ownedMaterials.filter((material) => !retainedMaterials.includes(material));
      const r2AccountId = process.env.CLOUDFLARE_R2_ACCOUNT_ID;
      for (const material of materialsToDelete) {
        for (const file of material.files) {
          if (file.uploadState === 'INITIATED' && file.multipartUploadId) {
            await abortPrivateMultipartUpload(file.objectKey, file.multipartUploadId);
          } else if (file.uploadState === 'COMPLETED') {
            await deletePrivateObject(file.objectKey);
          }
          if (r2AccountId && file.uploadState !== 'ABORTED') {
            await releaseMaterialStorage(r2AccountId, file.objectKey);
          }
        }
      }

      const anonymizedId = randomUUID();
      const anonymizedClerkId = `deleted_${anonymizedId}`;
      const anonymizedEmail = `deleted+${anonymizedId}@account-deleted.invalid`;

      await prisma.$transaction(async (transaction) => {
        const anonymized = await transaction.user.updateMany({
          where: { id: user.id, clerkId: data.id },
          data: {
            clerkId: anonymizedClerkId,
            email: anonymizedEmail,
            username: null,
            firstName: null,
            lastName: null,
            name: null,
            imageUrl: null,
            role: 'STUDENT',
            isSuperAdmin: false,
            isVerifiedTutor: false,
            institutionId: null,
            programmeId: null,
            branchId: null,
            year: null,
            period: null,
            onboarded: false,
            theme: null,
            clerkOrgId: null,
            clerkOrgRole: null,
          },
        });

        if (anonymized.count === 0) return;

        const retainedIds = retainedMaterials.map((material) => material.id);
        const deletedIds = materialsToDelete.map((material) => material.id);
        if (retainedIds.length > 0) {
          await transaction.material.updateMany({
            where: { id: { in: retainedIds }, uploaderId: anonymizedClerkId },
            data: { uploaderId: null },
          });
        }
        if (deletedIds.length > 0) {
          await transaction.material.deleteMany({ where: { id: { in: deletedIds }, uploaderId: anonymizedClerkId } });
          for (const material of materialsToDelete) {
            await writeSecurityAuditEvent(transaction, {
              actorId: 'system:clerk-webhook',
              tenantId: material.institutionId,
              action: 'material.deleted',
              entityType: 'material',
              entityId: material.id,
              requestId: req.headers.get('svix-id') ?? req.headers.get('x-request-id'),
            });
          }
        }
        await transaction.material.updateMany({ where: { reviewedById: anonymizedClerkId }, data: { reviewedById: null } });
        await transaction.materialReport.deleteMany({ where: { reporterId: anonymizedClerkId } });
        await transaction.materialReport.updateMany({ where: { reviewerId: anonymizedClerkId }, data: { reviewerId: null } });
        await transaction.materialBookmark.deleteMany({ where: { userId: anonymizedClerkId } });
        await transaction.materialProgress.deleteMany({ where: { userId: anonymizedClerkId } });
        await transaction.materialSelectedStudent.deleteMany({ where: { studentId: anonymizedClerkId } });

        await transaction.organizationMembership.updateMany({
          where: { userId: user.id, status: 'active' },
          data: { status: 'revoked', revokedAt: new Date() },
        });
        await transaction.notification.deleteMany({ where: { userId: anonymizedClerkId } });
        await transaction.savedBook.deleteMany({ where: { userId: anonymizedClerkId } });
        await transaction.chatConversation.deleteMany({ where: { userId: user.id } });
        await transaction.tutorRequest.deleteMany({ where: { studentId: user.id } });

        await transaction.institutionChangeRequest.updateMany({
          where: { userId: user.id },
          data: {
            currentInstitutionId: null,
            currentProgrammeId: null,
            currentYear: null,
            currentPeriod: null,
            newInstitutionId: null,
            newProgrammeId: null,
            newYear: null,
            newPeriod: null,
            reason: null,
            adminNotes: null,
            reviewedBy: null,
          },
        });
        await transaction.institutionChangeRequest.updateMany({
          where: { reviewedBy: data.id },
          data: { reviewedBy: anonymizedClerkId },
        });
        await transaction.pendingUpload.updateMany({
          where: { uploadedBy: data.id },
          data: {
            uploadedBy: anonymizedClerkId,
            filename: 'Deleted upload',
            originalName: 'Deleted upload',
          },
        });

        await transaction.quizSubmission.updateMany({
          where: { gradedBy: data.id },
          data: { gradedBy: anonymizedClerkId },
        });
        await transaction.testSubmission.updateMany({
          where: { gradedBy: data.id },
          data: { gradedBy: anonymizedClerkId },
        });
        await transaction.assignmentSubmission.updateMany({
          where: { gradedBy: data.id },
          data: { gradedBy: anonymizedClerkId },
        });
        await transaction.assessmentAttempt.updateMany({
          where: { gradedBy: data.id },
          data: { gradedBy: anonymizedClerkId },
        });
        await transaction.formResponse.updateMany({
          where: { gradedBy: data.id },
          data: { gradedBy: anonymizedClerkId },
        });

        if (user.tutorApplication) {
          await transaction.tutorReference.deleteMany({
            where: { tutorApplicationId: user.tutorApplication.id },
          });
          await transaction.tutorOffering.deleteMany({
            where: { tutorApplicationId: user.tutorApplication.id },
          });
          await transaction.tutorApplication.updateMany({
            where: { id: user.tutorApplication.id, userId: user.id },
            data: {
              institutionId: null,
              fullName: 'Deleted user',
              email: anonymizedEmail,
              phone: null,
              qualifications: Prisma.DbNull,
              experienceYears: 0,
              cvUrl: null,
              cvPublicId: null,
              teachingPhilosophy: null,
              adminNotes: null,
              rejectionReason: null,
              profilePhotoUrl: null,
              profilePhotoPublicId: null,
              nrcFrontUrl: null,
              nrcFrontPublicId: null,
              nrcBackUrl: null,
              nrcBackPublicId: null,
              nrcNumber: null,
              grade12School: null,
              grade12Year: null,
              grade12ResultsUrl: null,
              grade12ResultsPublicId: null,
              grade12Summary: null,
              currentInstitution: null,
              currentProgramme: null,
              currentYear: null,
              academicRecordsUrl: null,
              academicRecordsPublicId: null,
              academicSummary: null,
              teachingModes: [],
              physicalLocation: null,
              teachingSchedule: Prisma.DbNull,
              hourlyRateZMW: null,
              minimumBookingHours: null,
              isReadyToTeach: false,
            },
          });
        }

        if (user.tutorProfile) {
          await transaction.tutorSpecialty.deleteMany({
            where: { tutorId: user.tutorProfile.id },
          });
          await transaction.course.updateMany({
            where: { tutorId: user.tutorProfile.id },
            data: { tutorId: null },
          });
          await transaction.tutor.updateMany({
            where: { id: user.tutorProfile.id, userId: user.id },
            data: {
              fullName: 'Deleted user',
              email: anonymizedEmail,
              phone: null,
              bio: null,
              avatarUrl: null,
              profileImagePublicId: null,
              institutionId: null,
              programmeId: null,
              branchId: null,
              yearsExperience: 0,
              availability: null,
              isVerified: false,
              isActive: false,
            },
          });
        }

        await writeSecurityAuditEvent(transaction, {
          actorId: 'system:clerk-webhook',
          tenantId: user.institutionId,
          action: 'account.anonymized',
          entityType: 'user',
          entityId: user.id,
          requestId: req.headers.get('svix-id') ?? req.headers.get('x-request-id'),
        });
      });
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error &&
        typeof error.code === 'string'
          ? error.code
          : undefined;
      console.error('User deletion anonymization failed', code ? { code } : {});
      return new Response('User deletion cleanup failed', { status: 500 });
    }
  }

  // 6. Handle organization.created — link org to institution by slug
  if (type === 'organization.created') {
    const { id, slug } = data;
    const institution = await prisma.university.findUnique({
      where: { slug },
    });
    if (institution) {
      await prisma.university.update({
        where: { id: institution.id },
        data: { clerkOrgId: id, clerkOrgSlug: slug },
      });
      // Organization linked to institution
    } else {
      // Organization created without matching institution — skip
    }
  }

  // 7. Handle organization.updated — update slug
  if (type === 'organization.updated') {
    const { id, slug } = data;
    await prisma.university.updateMany({
      where: { clerkOrgId: id },
      data: { clerkOrgSlug: slug },
    });
  }

  // 8. Handle organization.deleted — nullify links, revoke memberships
  if (type === 'organization.deleted') {
    const { id } = data;
    await prisma.university.updateMany({
      where: { clerkOrgId: id },
      data: { clerkOrgId: null, clerkOrgSlug: null },
    });
    await prisma.organizationMembership.updateMany({
      where: { clerkOrgId: id, status: 'active' },
      data: { status: 'revoked', revokedAt: new Date() },
    });
    // Organization deleted — links nullified, memberships revoked
  }

  // 9. Handle organizationMembership.created — upsert membership record
  if (type === 'organizationMembership.created') {
    const { organization, public_user_data, role } = data;
    const clerkUserId = public_user_data.user_id;
    const user = await prisma.user.findUnique({
      where: { clerkId: clerkUserId },
    });
    if (!user) {
      console.warn('Membership event received for an unknown account');
    } else {
      // Sync user's active org fields AND the main role enum from Clerk → DB
      // SECURITY: Only allow STUDENT/TUTOR/LECTURER from Clerk. ADMIN/SUPER_ADMIN
      // must be granted server-side only via the promote endpoint.
      const appRole: AppRole = safeClerkToAppRole(role ?? '', user.role);
      await prisma.$transaction(async (transaction) => {
        await transaction.organizationMembership.upsert({
          where: {
            userId_clerkOrgId: {
              userId: user.id,
              clerkOrgId: organization.id,
            },
          },
          update: {
            role,
            status: 'active',
            revokedAt: null,
          },
          create: {
            userId: user.id,
            clerkOrgId: organization.id,
            clerkOrgSlug: organization.slug,
            role,
            status: 'active',
          },
        });
        await transaction.user.update({
          where: { id: user.id },
          data: { clerkOrgId: organization.id, clerkOrgRole: role, role: appRole },
        });
        const requestId = req.headers.get('svix-id') ?? req.headers.get('x-request-id');
        await writeSecurityAuditEvent(transaction, {
          actorId: 'system:clerk-webhook',
          tenantId: user.institutionId,
          action: 'user.organization_membership.created',
          entityType: 'organization_membership',
          entityId: `${user.id}:${organization.id}`,
          requestId,
        });
        if (appRole !== user.role) {
          await writeSecurityAuditEvent(transaction, {
            actorId: 'system:clerk-webhook',
            tenantId: user.institutionId,
            action: 'user.role.changed',
            entityType: 'user',
            entityId: user.id,
            requestId,
          });
        }
      });
      // Membership created and role synced
    }
  }

  // 10. Handle organizationMembership.updated — update role in membership, user clerkOrgRole, AND user role enum
  if (type === 'organizationMembership.updated') {
    const { organization, public_user_data, role } = data;
    const clerkUserId = public_user_data.user_id;
    const user = await prisma.user.findUnique({
      where: { clerkId: clerkUserId },
    });
    if (!user) return new Response('Webhook received', { status: 200 });
    // Sync BOTH clerkOrgRole AND the main role enum from Clerk → DB
    // SECURITY: Only allow STUDENT/TUTOR/LECTURER from Clerk. ADMIN/SUPER_ADMIN
    // must be granted server-side only via the promote endpoint.
    const appRole: AppRole = safeClerkToAppRole(role ?? '', user.role);
    await prisma.$transaction(async (transaction) => {
      const membership = await transaction.organizationMembership.updateMany({
        where: {
          userId: user.id,
          clerkOrgId: organization.id,
        },
        data: { role },
      });
      await transaction.user.update({
        where: { id: user.id },
        data: { clerkOrgRole: role, role: appRole },
      });
      const requestId = req.headers.get('svix-id') ?? req.headers.get('x-request-id');
      if (membership.count > 0) {
        await writeSecurityAuditEvent(transaction, {
          actorId: 'system:clerk-webhook',
          tenantId: user.institutionId,
          action: 'user.organization_membership.updated',
          entityType: 'organization_membership',
          entityId: `${user.id}:${organization.id}`,
          requestId,
        });
      }
      if (appRole !== user.role) {
        await writeSecurityAuditEvent(transaction, {
          actorId: 'system:clerk-webhook',
          tenantId: user.institutionId,
          action: 'user.role.changed',
          entityType: 'user',
          entityId: user.id,
          requestId,
        });
      }
    });
    // Membership updated and role synced
  }

  // 11. Handle organizationMembership.deleted — revoke membership
  if (type === 'organizationMembership.deleted') {
    const { organization, public_user_data } = data;
    const clerkUserId = public_user_data.user_id;
    const user = await prisma.user.findUnique({
      where: { clerkId: clerkUserId },
    });
    if (!user) return new Response('Webhook received', { status: 200 });
    await prisma.$transaction(async (transaction) => {
      const membership = await transaction.organizationMembership.updateMany({
        where: {
          userId: user.id,
          clerkOrgId: organization.id,
        },
        data: { status: 'revoked', revokedAt: new Date() },
      });
      if (membership.count > 0) {
        await writeSecurityAuditEvent(transaction, {
          actorId: 'system:clerk-webhook',
          tenantId: user.institutionId,
          action: 'user.organization_membership.revoked',
          entityType: 'organization_membership',
          entityId: `${user.id}:${organization.id}`,
          requestId: req.headers.get('svix-id') ?? req.headers.get('x-request-id'),
        });
      }
    });
  }

  return new Response('Webhook received', { status: 200 });
}