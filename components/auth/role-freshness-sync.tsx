'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '@clerk/nextjs';

interface RoleFreshnessSyncProps {
  /** Server-rendered role (always read fresh from Prisma). */
  role: string;
  /** Server-rendered institution id, when the caller provides it. */
  institutionId?: string | null;
}

type RoleMetadata = { role?: unknown; institutionId?: unknown };

function readRole(metadata: RoleMetadata | undefined | null): string | undefined {
  return typeof metadata?.role === 'string' ? metadata.role : undefined;
}

function readInstitutionId(
  metadata: RoleMetadata | undefined | null
): string | null | undefined {
  if (!metadata || !('institutionId' in metadata)) return undefined;
  return typeof metadata.institutionId === 'string' ? metadata.institutionId : null;
}

/**
 * Keeps the rendered dashboard in sync with an admin role change without a
 * sign-out. On mount it reloads the Clerk user (picking up the publicMetadata
 * mirrored by the role-assignment APIs); if that fresh metadata disagrees
 * with the role this layout was server-rendered with, it refreshes the
 * router so the server re-renders with the new Prisma role/permissions.
 * Guards per metadata tuple ensure this refreshes at most once per change.
 */
export function RoleFreshnessSync({ role, institutionId }: RoleFreshnessSyncProps) {
  const router = useRouter();
  const { user, isLoaded } = useUser();

  const attemptedForRef = useRef<string | null>(null);
  const refreshedForRef = useRef<string | null>(null);

  const publicRole = readRole(user?.publicMetadata as RoleMetadata | undefined);
  const publicInstitutionId = readInstitutionId(
    user?.publicMetadata as RoleMetadata | undefined
  );

  useEffect(() => {
    if (!isLoaded || !user) return;

    const attemptKey = `${user.id}:${publicRole ?? ''}:${publicInstitutionId ?? ''}:`;
    if (attemptedForRef.current === attemptKey) return;
    attemptedForRef.current = attemptKey;

    let cancelled = false;
    void (async () => {
      let freshRole = publicRole;
      let freshInstitutionId = publicInstitutionId;
      try {
        const freshUser = await user.reload?.();
        if (freshUser) {
          const freshMetadata = freshUser.publicMetadata as RoleMetadata | undefined;
          freshRole = readRole(freshMetadata) ?? freshRole;
          freshInstitutionId = readInstitutionId(freshMetadata) ?? freshInstitutionId;
        }
      } catch {
        // Offline/transient Clerk failure — the next navigation re-reads Prisma.
      }
      if (cancelled) return;

      const tuple = `${freshRole ?? ''}::${freshInstitutionId ?? ''}`;
      if (refreshedForRef.current === tuple) return;

      const roleMismatch = Boolean(freshRole) && freshRole !== role;
      const institutionMismatch =
        institutionId !== undefined &&
        freshInstitutionId !== undefined &&
        freshInstitutionId !== institutionId;

      if (roleMismatch || institutionMismatch) {
        refreshedForRef.current = tuple;
        router.refresh();
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoaded, user, publicRole, publicInstitutionId, role, institutionId, router]);

  return null;
}
