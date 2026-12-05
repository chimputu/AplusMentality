import { NextRequest, NextResponse } from 'next/server';
import { applyMaterialScanResult, isMaterialScannerConfigured, verifyMaterialScanSignature } from '@/lib/materials/scanner';

export async function POST(request: NextRequest) {
  const secret = process.env.MATERIAL_SCAN_WEBHOOK_SECRET;
  if (!isMaterialScannerConfigured() || !secret) {
    return NextResponse.json({ error: 'Scanner integration is disabled.' }, { status: 503 });
  }

  const contentLength = Number(request.headers.get('content-length'));
  if (!Number.isSafeInteger(contentLength) || contentLength < 1 || contentLength > 16 * 1024) {
    return NextResponse.json({ error: 'Invalid scanner result size.' }, { status: 413 });
  }

  const rawBody = await request.text();
  if (!verifyMaterialScanSignature(
    rawBody,
    request.headers.get('x-material-timestamp'),
    request.headers.get('x-material-signature'),
    secret,
  )) {
    return NextResponse.json({ error: 'Invalid scanner signature.' }, { status: 401 });
  }

  let body: unknown;
  try {
    body = JSON.parse(rawBody);
  } catch {
    return NextResponse.json({ error: 'Invalid scanner result.' }, { status: 400 });
  }

  try {
    const result = await applyMaterialScanResult(body);
    return NextResponse.json({ received: true, duplicate: result.duplicate }, { status: 200 });
  } catch {
    return NextResponse.json({ error: 'Scanner result could not be applied.' }, { status: 409 });
  }
}