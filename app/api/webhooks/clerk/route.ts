import { randomUUID } from 'node:crypto';
import { Webhook } from 'svix';
import { headers } from 'next/headers';
import { WebhookEvent } from '@clerk/nextjs/server';
import { prisma } from '@/lib/prisma';
import cloudinary from '@/lib/cloudinary';
import { Prisma } from '@/generated/prisma/client';
import { writeAuditLog, writeSecurityAuditEvent } from '@/lib/security/audit';
import { releaseMaterialStorage } from '@/lib/rate-limit';
import { abortPrivateMultipartUpload, deletePrivateObject } from '@/lib/materials/storage';
import {
  resolveEventTimestamp,
  syncOrganizationCreatedFromWebhook,
  syncOrganizationDeletedFromWebhook,
  syncOrganizationUpdatedFromWebhook,
  type ClerkOrganizationPayload,
} from '@/lib/clerk/organization-sync';
import { syncUserFromClerkWebhook, type ClerkUserPayload } from '@/lib/clerk/user-sync';
import { recordActivityLog } from '@/lib/audit-logger';
import type { LogCategory } from '@/generated/prisma/client';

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
  let evt: WebhookEvent & { timestamp?: number };

  try {
    evt = wh.verify(payload, {
      'svix-id': svixId,
      'svix-timestamp': svixTimestamp,
      'svix-signature': svixSignature,
    }) as unknown as WebhookEvent & { timestamp?: number };
  } catch {
    console.error('Webhook verification failed');
    return new Response('Webhook verification failed', { status: 400 });
  }

  const { type, data } = evt;
  const requestId = svixId ?? req.headers.get('x-request-id');
  const rawEvtTimestamp =
    (typeof data === 'object' && data !== null && 'updated_at' in data
      ? (data as { updated_at?: number | string | null }).updated_at
      : undefined) ??
    evt.timestamp ??
    svixTimestamp;
  const eventTimestamp = resolveEventTimestamp(rawEvtTimestamp);

  // 4. Handle user.created / user.updated — full Clerk identity sync + invitation-only role elevation
  if (type === 'user.created' || type === 'user.updated') {
    try {
      const result = await syncUserFromClerkWebhook(
        data as unknown as ClerkUserPayload,
        eventTimestamp,
        requestId,
      );
      if (result.status === 'no_email') {
        return new Response('No email found', { status: 400 });
      }
      return new Response('Webhook received', { status: 200 });
    } catch {
      console.error('Error processing user webhook');
      return new Response('Error processing user', { status: 500 });
    }
  }

  // 5. Handle user.deleted — idempotent GDPR anonymization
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
        user.tutorApplication?.nrcFrontPublicId,
        user.tutorApplication?.nrcBackPublicId,
        user.tutorApplication?.grade12ResultsPublicId,
        user.tutorApplication?.academicRecordsPublicId,
      ].filter((publicId): publicId is string => Boolean(publicId));

      // Avatars (application profile photo + approved tutor profile image) are
      // deliberately public `upload` assets, unlike authenticated private docs.
      const publicAvatarIds = [
        user.tutorApplication?.profilePhotoPublicId,
        user.tutorProfile?.profileImagePublicId,
      ].filter((publicId): publicId is string => Boolean(publicId));

      await Promise.all([
        ...[...new Set(privateDocumentIds)].map((publicId) =>
          deleteTutorAsset(publicId, 'authenticated')
        ),
        ...[...new Set(publicAvatarIds)].map((publicId) =>
          deleteTutorAsset(publicId, 'upload')
        ),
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
            emailVerified: false,
            phone: null,
            username: null,
            firstName: null,
            lastName: null,
            name: null,
            imageUrl: null,
            banned: true,
            locked: true,
            lastSyncedAt: eventTimestamp,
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
              requestId,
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
          requestId,
        });
        await writeAuditLog(transaction, {
          actorId: 'system:clerk-webhook',
          action: 'user.deleted',
          targetType: 'user',
          targetId: user.id,
          metadata: { previousClerkId: data.id, anonymizedClerkId },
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

  // 6. Handle organization.created — upsert University by clerkOrgId (new ones start unverified)
  if (type === 'organization.created') {
    await syncOrganizationCreatedFromWebhook(
      data as unknown as ClerkOrganizationPayload,
      eventTimestamp,
      requestId,
    );
  }

  // 7. Handle organization.updated — write only if Clerk-owned values differ (no sync loops)
  if (type === 'organization.updated') {
    await syncOrganizationUpdatedFromWebhook(
      data as unknown as ClerkOrganizationPayload,
      eventTimestamp,
      requestId,
    );
  }

  // 8. Handle organization.deleted — soft-archive (set archivedAt), never hard-delete
  if (type === 'organization.deleted') {
    if (data.id) {
      await syncOrganizationDeletedFromWebhook(data.id, eventTimestamp, requestId);
    }
  }

  // 9. Handle organizationMembership.created — sync into OrganizationMembership for display ONLY.
  // SECURITY: Adding someone to a Clerk organization must NEVER grant or change User.role!
  if (type === 'organizationMembership.created') {
    const { organization, public_user_data, role } = data;
    const clerkUserId = public_user_data.user_id;
    const user = await prisma.user.findUnique({
      where: { clerkId: clerkUserId },
      select: { id: true, role: true, institutionId: true },
    });
    if (!user) {
      console.warn('Membership event received for an unknown account');
    } else if (user.role === 'SUPER_ADMIN') {
      // SUPER_ADMIN belongs to no organization
      console.warn('[Webhook] Ignoring organizationMembership.created for SUPER_ADMIN');
    } else {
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
        await writeSecurityAuditEvent(transaction, {
          actorId: 'system:clerk-webhook',
          tenantId: user.institutionId,
          action: 'user.organization_membership.created',
          entityType: 'organization_membership',
          entityId: `${user.id}:${organization.id}`,
          requestId,
        });
      });
    }
  }

  // 10. Handle organizationMembership.updated — display-only sync; NEVER alters User.role!
  if (type === 'organizationMembership.updated') {
    const { organization, public_user_data, role } = data;
    const clerkUserId = public_user_data.user_id;
    const user = await prisma.user.findUnique({
      where: { clerkId: clerkUserId },
      select: { id: true, role: true, institutionId: true },
    });
    if (!user || user.role === 'SUPER_ADMIN') {
      return new Response('Webhook received', { status: 200 });
    }
    await prisma.$transaction(async (transaction) => {
      const membership = await transaction.organizationMembership.updateMany({
        where: {
          userId: user.id,
          clerkOrgId: organization.id,
        },
        data: { role },
      });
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
    });
  }

  // 11. Handle organizationMembership.deleted — revoke display membership; NEVER alters User.role!
  if (type === 'organizationMembership.deleted') {
    const { organization, public_user_data } = data;
    const clerkUserId = public_user_data.user_id;
    const user = await prisma.user.findUnique({
      where: { clerkId: clerkUserId },
      select: { id: true, institutionId: true },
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
          requestId,
        });
      }
    });
  }

  // 12. Handle session lifecycle events — login tracking / activity monitoring.
  // NOTE: Clerk webhook payloads carry no end-user IP/user-agent (the request
  // headers here belong to Svix/Clerk), so those fields stay null for
  // webhook-sourced rows rather than recording the webhook sender's network.
  if (
    type === 'session.created' ||
    type === 'session.ended' ||
    type === 'session.revoked' ||
    type === 'session.removed'
  ) {
    const sessionData = data as unknown as {
      user_id?: string;
      status?: string;
      actor?: { user_id?: string };
    };
    const clerkUserId = sessionData.user_id ?? sessionData.actor?.user_id;
    if (clerkUserId) {
      const user = await prisma.user.findUnique({
        where: { clerkId: clerkUserId },
        select: { id: true, role: true, institutionId: true },
      });
      if (user) {
        const categoryByEvent: Record<string, { category: LogCategory; action: string }> = {
          'session.created': { category: 'AUTH_LOGIN', action: 'Signed in' },
          'session.ended': { category: 'AUTH_LOGOUT', action: 'Signed out' },
          'session.revoked': { category: 'SESSION_REVOKED', action: 'Session revoked' },
          'session.removed': { category: 'SESSION_REVOKED', action: 'Session removed' },
        };
        const mapped = categoryByEvent[type];
        // Dedupe Svix redeliveries of the same event id.
        const existing = await prisma.userActivityLog.findFirst({
          where: {
            userId: user.id,
            category: mapped.category,
            metadata: { path: ['webhookId'], equals: requestId },
          },
          select: { id: true },
        });
        if (!existing) {
          await recordActivityLog({
            userId: user.id,
            universityId: user.institutionId,
            userRole: user.role,
            category: mapped.category,
            action: mapped.action,
            status: mapped.category === 'SESSION_REVOKED' ? 'WARNING' : 'SUCCESS',
            resourceType: 'Session',
            metadata: {
              webhookId: requestId,
              eventType: type,
              ...(sessionData.status ? { sessionStatus: sessionData.status } : {}),
              source: 'clerk-webhook',
            },
          });
        }
      }
    }
    return new Response('Webhook received', { status: 200 });
  }

  return new Response('Webhook received', { status: 200 });
}
