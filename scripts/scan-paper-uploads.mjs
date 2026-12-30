#!/usr/bin/env node
// scripts/scan-paper-uploads.mjs
// Free ($0) ClamAV malware scanner worker for private R2 PaperSubmissionFile uploads.
//
// Fail-closed design:
//   - clamscan exit code 0 -> CLEAN
//   - clamscan exit code 1 -> INFECTED (deletes object from R2, blocks download)
//   - any other error      -> ERROR (never marks a file CLEAN)
//
// Required env vars:
//   DATABASE_URL (direct Postgres URL)
//   CLOUDFLARE_R2_ACCOUNT_ID
//   CLOUDFLARE_R2_ACCESS_KEY_ID
//   CLOUDFLARE_R2_SECRET_ACCESS_KEY
//   CLOUDFLARE_R2_BUCKET
//
// Optional flag:
//   --selftest   Verifies local clamscan detects the harmless EICAR test string and passes a clean file.

import { spawnSync } from 'node:child_process';
import { createWriteStream, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { DeleteObjectCommand, GetObjectCommand, S3Client } from '@aws-sdk/client-s3';
import pg from 'pg';

const BATCH_LIMIT = 20;

function runClamScan(filePath) {
  const result = spawnSync('clamscan', ['--no-summary', filePath], {
    encoding: 'utf8',
    timeout: 60_000,
  });

  if (result.error) {
    return { state: 'ERROR', detail: result.error.message };
  }
  if (result.status === 0) {
    return { state: 'CLEAN', detail: 'No malware detected' };
  }
  if (result.status === 1) {
    return { state: 'INFECTED', detail: (result.stdout || 'Threat detected').trim().slice(0, 300) };
  }
  return { state: 'ERROR', detail: (result.stderr || `clamscan exited ${result.status}`).trim().slice(0, 300) };
}

function runSelfTest() {
  const dir = mkdtempSync(join(tmpdir(), 'aplus-clam-selftest-'));
  try {
    const cleanPath = join(dir, 'clean.txt');
    const eicarPath = join(dir, 'eicar.txt');
    // Standard harmless EICAR antivirus test string (assembled dynamically so static scanners don't flag source).
    const eicar = ['X5O!P%@AP[4\\PZX54(P^)7CC)7}$', 'EICAR-STANDARD-ANTIVIRUS-TEST-FILE!$H+H*'].join('');

    writeFileSync(cleanPath, 'A+ Mentality clean test document\n', 'utf8');
    writeFileSync(eicarPath, eicar, 'utf8');

    const cleanRes = runClamScan(cleanPath);
    const eicarRes = runClamScan(eicarPath);

    console.log('[selftest] clean file:', cleanRes.state, '-', cleanRes.detail);
    console.log('[selftest] eicar test:', eicarRes.state, '-', eicarRes.detail);

    if (cleanRes.state !== 'CLEAN' || eicarRes.state !== 'INFECTED') {
      console.error('[selftest] FAILED: expected clean=CLEAN and eicar=INFECTED');
      process.exit(1);
    }
    console.log('[selftest] PASSED');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

async function main() {
  if (process.argv.includes('--selftest')) {
    runSelfTest();
    return;
  }

  const {
    DATABASE_URL,
    CLOUDFLARE_R2_ACCOUNT_ID,
    CLOUDFLARE_R2_ACCESS_KEY_ID,
    CLOUDFLARE_R2_SECRET_ACCESS_KEY,
    CLOUDFLARE_R2_BUCKET,
  } = process.env;

  if (
    !DATABASE_URL ||
    !CLOUDFLARE_R2_ACCOUNT_ID ||
    !CLOUDFLARE_R2_ACCESS_KEY_ID ||
    !CLOUDFLARE_R2_SECRET_ACCESS_KEY ||
    !CLOUDFLARE_R2_BUCKET
  ) {
    console.log('[scanner] Skipping: R2 or DATABASE_URL secrets are not fully configured yet.');
    return;
  }

  const s3 = new S3Client({
    region: 'auto',
    endpoint: `https://${CLOUDFLARE_R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
    credentials: {
      accessKeyId: CLOUDFLARE_R2_ACCESS_KEY_ID,
      secretAccessKey: CLOUDFLARE_R2_SECRET_ACCESS_KEY,
    },
  });

  const client = new pg.Client({ connectionString: DATABASE_URL });
  await client.connect();

  const tempDir = mkdtempSync(join(tmpdir(), 'aplus-paper-scan-'));
  try {
    const { rows } = await client.query(
      `SELECT "id", "objectKey", "fileName"
       FROM "PaperSubmissionFile"
       WHERE "scanState" = 'PENDING'
       ORDER BY "uploadedAt" ASC
       LIMIT $1`,
      [BATCH_LIMIT],
    );

    if (rows.length === 0) {
      console.log('[scanner] No PENDING PaperSubmissionFile rows to scan.');
      return;
    }

    console.log(`[scanner] Scanning ${rows.length} pending upload(s)...`);

    for (const row of rows) {
      const localPath = join(tempDir, `${row.id}.bin`);
      let verdict = 'ERROR';
      try {
        const obj = await s3.send(
          new GetObjectCommand({ Bucket: CLOUDFLARE_R2_BUCKET, Key: row.objectKey }),
        );
        if (!obj.Body) {
          throw new Error('Empty R2 object body');
        }
        await pipeline(obj.Body, createWriteStream(localPath));
        const scan = runClamScan(localPath);
        verdict = scan.state;

        console.log(
          JSON.stringify({
            event: 'paper_file_scanned',
            fileId: row.id,
            verdict: scan.state,
            detail: scan.detail,
            timestamp: new Date().toISOString(),
          }),
        );

        if (verdict === 'INFECTED') {
          await s3.send(
            new DeleteObjectCommand({ Bucket: CLOUDFLARE_R2_BUCKET, Key: row.objectKey }),
          );
          console.warn(`[scanner] Deleted infected object for fileId=${row.id}`);
        }
      } catch (err) {
        verdict = 'ERROR';
        console.error(`[scanner] Error scanning fileId=${row.id}:`, err instanceof Error ? err.message : String(err));
      } finally {
        rmSync(localPath, { force: true });
      }

      await client.query(
        `UPDATE "PaperSubmissionFile"
         SET "scanState" = $1
         WHERE "id" = $2 AND "scanState" = 'PENDING'`,
        [verdict, row.id],
      );
    }
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
    await client.end();
  }
}

main().catch((err) => {
  console.error('[scanner] Fatal error:', err instanceof Error ? err.message : String(err));
  process.exit(1);
});
