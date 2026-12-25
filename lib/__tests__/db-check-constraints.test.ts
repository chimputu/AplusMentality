import { config as loadDotenv } from 'dotenv';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '@/generated/prisma/client';
import { describe, expect, it } from 'vitest';

loadDotenv({ path: '.env.local', quiet: true });
loadDotenv({ quiet: true });

function getLocalDatabaseUrl(): string | null {
  if (process.env.CI === 'true') return null;
  const raw = process.env.DATABASE_URL?.trim();
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (['localhost', '127.0.0.1', '::1', '[::1]'].includes(parsed.hostname.toLowerCase())) {
      return raw;
    }
  } catch {
    return null;
  }
  return null;
}

const localDbUrl = getLocalDatabaseUrl();

describe.skipIf(!localDbUrl)('Stage 2 PostgreSQL CHECK constraints (localhost DB)', () => {
  it('enforces User_role_institution_check and Invitation_role_institution_check on writes', async () => {
    const prisma = new PrismaClient({
      adapter: new PrismaPg({ connectionString: localDbUrl! }),
    });

    try {
      const existingInst = await prisma.university.findFirst({ select: { id: true } });
      const existingUser = await prisma.user.findFirst({ select: { id: true } });
      expect(existingInst).toBeTruthy();
      expect(existingUser).toBeTruthy();

      const instId = existingInst!.id;
      const actorId = existingUser!.id;
      const suffix = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      // 1. SUPER_ADMIN with non-null institutionId -> REJECTED by User_role_institution_check
      await expect(
        prisma.$executeRawUnsafe(
          `INSERT INTO "User" ("id","clerkId","email","role","institutionId","onboarded","updatedAt")
           VALUES ($1,$2,$3,'SUPER_ADMIN',$4,true,NOW())`,
          `chk_u1_${suffix}`,
          `clerk_chk_u1_${suffix}`,
          `chk_u1_${suffix}@test.invalid`,
          instId,
        ),
      ).rejects.toThrow(/User_role_institution_check/);

      // 2. ADMIN with null institutionId -> REJECTED by User_role_institution_check
      await expect(
        prisma.$executeRawUnsafe(
          `INSERT INTO "User" ("id","clerkId","email","role","institutionId","onboarded","updatedAt")
           VALUES ($1,$2,$3,'ADMIN',NULL,true,NOW())`,
          `chk_u2_${suffix}`,
          `clerk_chk_u2_${suffix}`,
          `chk_u2_${suffix}@test.invalid`,
        ),
      ).rejects.toThrow(/User_role_institution_check/);

      // 3. Onboarded STUDENT with null institutionId -> REJECTED by User_role_institution_check
      await expect(
        prisma.$executeRawUnsafe(
          `INSERT INTO "User" ("id","clerkId","email","role","institutionId","onboarded","updatedAt")
           VALUES ($1,$2,$3,'STUDENT',NULL,true,NOW())`,
          `chk_u3_${suffix}`,
          `clerk_chk_u3_${suffix}`,
          `chk_u3_${suffix}@test.invalid`,
        ),
      ).rejects.toThrow(/User_role_institution_check/);

      // 4. Invitation for SUPER_ADMIN with non-null institutionId -> REJECTED by Invitation_role_institution_check
      await expect(
        prisma.$executeRawUnsafe(
          `INSERT INTO "Invitation" ("id","clerkInvitationId","email","role","institutionId","invitedById","expiresAt")
           VALUES ($1,$2,$3,'SUPER_ADMIN',$4,$5,NOW() + INTERVAL '7 days')`,
          `chk_i1_${suffix}`,
          `inv_chk_1_${suffix}`,
          `chk_i1_${suffix}@test.invalid`,
          instId,
          actorId,
        ),
      ).rejects.toThrow(/Invitation_role_institution_check/);

      // 5. Invitation for ADMIN with null institutionId -> REJECTED by Invitation_role_institution_check
      await expect(
        prisma.$executeRawUnsafe(
          `INSERT INTO "Invitation" ("id","clerkInvitationId","email","role","institutionId","invitedById","expiresAt")
           VALUES ($1,$2,$3,'ADMIN',NULL,$4,NOW() + INTERVAL '7 days')`,
          `chk_i2_${suffix}`,
          `inv_chk_2_${suffix}`,
          `chk_i2_${suffix}@test.invalid`,
          actorId,
        ),
      ).rejects.toThrow(/Invitation_role_institution_check/);
    } finally {
      await prisma.$disconnect();
    }
  });
});
