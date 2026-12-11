// Cleanup expired/abandoned multipart material uploads.
// Run: npx tsx scripts/cleanup-expired-material-uploads.ts
// Scheduled daily by .github/workflows/material-cleanup.yml.

import 'dotenv/config';
import { cleanupExpiredMaterialUploads } from '@/lib/materials/cleanup-expired-uploads';
import { prisma } from '@/lib/prisma';

async function main() {
  const result = await cleanupExpiredMaterialUploads();
  console.log(`[material-cleanup] scanned=${result.scanned} aborted=${result.aborted} failed=${result.failed}`);
  await prisma.$disconnect();
  if (result.failed > 0) process.exitCode = 1;
}

main().catch(async (err) => {
  console.error('[material-cleanup] Fatal:', err instanceof Error ? err.message : 'unknown');
  await prisma.$disconnect().catch(() => {});
  process.exit(1);
});
