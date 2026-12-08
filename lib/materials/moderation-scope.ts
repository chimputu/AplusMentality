import type { Prisma } from '@/generated/prisma/client';

export interface MaterialModerator {
  clerkId: string;
  role: string;
  institutionId: string | null;
}

export function resolveMaterialModerationScope(
  moderator: MaterialModerator,
  scope?: string | null,
  institutionId?: string | null,
): { scope?: 'global' | 'institution'; institutionId?: string } | null {
  if (moderator.role === 'SUPER_ADMIN') {
    if (scope === 'global' && !institutionId) return { scope: 'global' };
    if (scope === 'institution' && institutionId) return { scope: 'institution', institutionId };
    return null;
  }
  if (!['ADMIN', 'LECTURER'].includes(moderator.role) || !moderator.institutionId || scope || institutionId) return null;
  return {};
}

export function buildMaterialModerationWhere(
  moderator: MaterialModerator,
  scope?: 'global' | 'institution',
  institutionId?: string,
): Prisma.MaterialWhereInput {
  if (moderator.role === 'SUPER_ADMIN') {
    if (scope === 'global') return {};
    if (scope === 'institution' && institutionId) return { institutionId };
    return { id: { in: [] } };
  }

  if (!moderator.institutionId) return { id: { in: [] } };
  if (moderator.role === 'ADMIN') return { institutionId: moderator.institutionId };
  if (moderator.role === 'LECTURER') {
    return {
      institutionId: moderator.institutionId,
      course: { is: { createdBy: moderator.clerkId } },
    };
  }

  return { id: { in: [] } };
}