import type { Role } from '@/generated/prisma/enums';

const MIB = 1024 * 1024;
const GIB = 1024 * MIB;

export const MATERIAL_ROLE_QUOTAS: Record<Role, { maxFileBytes: number; maxDailyBytes: number; maxDailyFiles: number; maxStorageBytes: number }> = {
  STUDENT: { maxFileBytes: 25 * MIB, maxDailyBytes: 100 * MIB, maxDailyFiles: 4, maxStorageBytes: 500 * MIB },
  TUTOR: { maxFileBytes: 100 * MIB, maxDailyBytes: 250 * MIB, maxDailyFiles: 5, maxStorageBytes: GIB },
  LECTURER: { maxFileBytes: 100 * MIB, maxDailyBytes: 500 * MIB, maxDailyFiles: 10, maxStorageBytes: 2 * GIB },
  ADMIN: { maxFileBytes: 250 * MIB, maxDailyBytes: GIB, maxDailyFiles: 20, maxStorageBytes: 5 * GIB },
  SUPER_ADMIN: { maxFileBytes: 500 * MIB, maxDailyBytes: 2 * GIB, maxDailyFiles: 40, maxStorageBytes: 10 * GIB },
};

export class MaterialStorageUnavailableError extends Error {}

export function getMaterialStorageHeadroom(): number {
  if (process.env.MATERIALS_UPLOADS_ENABLED !== 'true') {
    throw new MaterialStorageUnavailableError('Materials uploads are disabled.');
  }

  const headroomBytes = Number(process.env.MATERIALS_R2_HEADROOM_BYTES);
  if (!Number.isSafeInteger(headroomBytes) || headroomBytes < 1) {
    throw new MaterialStorageUnavailableError('Storage headroom is unavailable.');
  }

  return headroomBytes;
}

export function getMaterialDailyQuota(role: Role) {
  return MATERIAL_ROLE_QUOTAS[role];
}