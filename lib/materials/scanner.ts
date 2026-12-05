import { createHmac, timingSafeEqual } from 'node:crypto';
import { prisma } from '@/lib/prisma';
import { materialScanResultSchema } from '@/lib/materials/schemas';

const MAX_WEBHOOK_AGE_SECONDS = 5 * 60;

export function isMaterialScannerConfigured(): boolean {
  return Boolean(process.env.MATERIAL_SCAN_PROVIDER && process.env.MATERIAL_SCAN_WEBHOOK_SECRET);
}

export function verifyMaterialScanSignature(
  rawBody: string,
  timestamp: string | null,
  signature: string | null,
  secret: string,
  nowSeconds = Math.floor(Date.now() / 1000),
): boolean {
  if (!timestamp || !signature || !/^\d{10}$/.test(timestamp)) return false;
  const timestampNumber = Number(timestamp);
  if (Math.abs(nowSeconds - timestampNumber) > MAX_WEBHOOK_AGE_SECONDS) return false;

  const expected = createHmac('sha256', secret).update(`${timestamp}.${rawBody}`).digest();
  const providedHex = signature.replace(/^sha256=/, '');
  if (!/^[a-fA-F0-9]{64}$/.test(providedHex)) return false;

  const provided = Buffer.from(providedHex, 'hex');
  return provided.length === expected.length && timingSafeEqual(provided, expected);
}

export async function applyMaterialScanResult(input: unknown) {
  const result = materialScanResultSchema.parse(input);
  const priorResult = await prisma.materialFile.findUnique({
    where: { scanResultId: result.resultId },
    select: { objectKey: true, fileState: true, material: { select: { id: true } } },
  });

  if (priorResult) {
    if (priorResult.objectKey !== result.objectKey || priorResult.fileState !== result.verdict) {
      throw new Error('Conflicting scanner result.');
    }
    if (result.verdict === 'INFECTED' || result.verdict === 'ERROR') {
      await prisma.material.updateMany({
        where: { id: priorResult.material.id, status: { in: ['DRAFT', 'PENDING_REVIEW'] } },
        data: { status: 'REJECTED', rejectionReason: 'The file did not pass security scanning.' },
      });
    }
    return { duplicate: true };
  }

  const file = await prisma.materialFile.findUnique({
    where: { objectKey: result.objectKey },
    select: { id: true, fileState: true, uploadState: true },
  });
  if (!file || file.uploadState !== 'COMPLETED' || !['QUARANTINED', 'SCANNING'].includes(file.fileState)) {
    throw new Error('Material file is not awaiting a scan result.');
  }

  try {
    const updated = await prisma.materialFile.updateMany({
      where: { id: file.id, scanResultId: null, fileState: { in: ['QUARANTINED', 'SCANNING'] } },
      data: {
        scanProvider: process.env.MATERIAL_SCAN_PROVIDER,
        scanResultId: result.resultId,
        scanCompletedAt: new Date(),
        fileState: result.verdict,
      },
    });
    if (updated.count !== 1) throw new Error('Scanner result was already processed.');
  } catch {
    const concurrentResult = await prisma.materialFile.findUnique({
      where: { scanResultId: result.resultId },
      select: { objectKey: true, fileState: true, material: { select: { id: true } } },
    });
    if (concurrentResult?.objectKey === result.objectKey && concurrentResult.fileState === result.verdict) {
      if (result.verdict === 'INFECTED' || result.verdict === 'ERROR') {
        await prisma.material.updateMany({
          where: { id: concurrentResult.material.id, status: { in: ['DRAFT', 'PENDING_REVIEW'] } },
          data: { status: 'REJECTED', rejectionReason: 'The file did not pass security scanning.' },
        });
      }
      return { duplicate: true };
    }
    throw new Error('Scanner result could not be applied.');
  }

  if (result.verdict === 'INFECTED' || result.verdict === 'ERROR') {
    await prisma.material.updateMany({
      where: { files: { some: { id: file.id } }, status: { in: ['DRAFT', 'PENDING_REVIEW'] } },
      data: { status: 'REJECTED', rejectionReason: 'The file did not pass security scanning.' },
    });
  }

  return { duplicate: false };
}