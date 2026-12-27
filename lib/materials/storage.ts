import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
  UploadPartCommand,
  type CompletedPart,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { MATERIAL_UPLOAD_PART_SIZE } from './schemas';

export { MATERIAL_UPLOAD_PART_SIZE } from './schemas';
const SIGNED_PART_TTL_SECONDS = 15 * 60;

interface R2Config {
  accountId: string;
  accessKeyId: string;
  secretAccessKey: string;
  bucket: string;
}

function getR2Config(): R2Config {
  const { CLOUDFLARE_R2_ACCOUNT_ID, CLOUDFLARE_R2_ACCESS_KEY_ID, CLOUDFLARE_R2_SECRET_ACCESS_KEY, CLOUDFLARE_R2_BUCKET } = process.env;
  if (!CLOUDFLARE_R2_ACCOUNT_ID || !CLOUDFLARE_R2_ACCESS_KEY_ID || !CLOUDFLARE_R2_SECRET_ACCESS_KEY || !CLOUDFLARE_R2_BUCKET) {
    throw new Error('Private materials storage is not configured.');
  }

  return {
    accountId: CLOUDFLARE_R2_ACCOUNT_ID,
    accessKeyId: CLOUDFLARE_R2_ACCESS_KEY_ID,
    secretAccessKey: CLOUDFLARE_R2_SECRET_ACCESS_KEY,
    bucket: CLOUDFLARE_R2_BUCKET,
  };
}

let cachedR2Client: { key: string; client: S3Client } | null = null;

function getR2Client(config: R2Config): S3Client {
  const key = `${config.accountId}:${config.accessKeyId}:${config.secretAccessKey}`;
  if (cachedR2Client && cachedR2Client.key === key) {
    return cachedR2Client.client;
  }

  const client = new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  cachedR2Client = { key, client };
  return client;
}

export async function createPrivateMultipartUpload(objectKey: string, mimeType: string) {
  const config = getR2Config();
  const client = getR2Client(config);
  const response = await client.send(new CreateMultipartUploadCommand({
    Bucket: config.bucket,
    Key: objectKey,
    ContentType: mimeType,
    Metadata: { 'upload-purpose': 'learning-material-quarantine' },
  }));

  if (!response.UploadId) throw new Error('Storage did not create an upload session.');
  return response.UploadId;
}

export async function createPrivatePartUrl(
  objectKey: string,
  uploadId: string,
  partNumber: number,
  contentLength: number,
): Promise<string> {
  const config = getR2Config();
  const client = getR2Client(config);
  return getSignedUrl(client, new UploadPartCommand({
    Bucket: config.bucket,
    Key: objectKey,
    UploadId: uploadId,
    PartNumber: partNumber,
    ContentLength: contentLength,
  }), { expiresIn: SIGNED_PART_TTL_SECONDS });
}

export async function createPrivateDownloadUrl(
  objectKey: string,
  mimeType: string,
  fileName: string,
  disposition: 'inline' | 'attachment',
): Promise<string> {
  const config = getR2Config();
  const client = getR2Client(config);
  const asciiName = fileName.replace(/[^\x20-\x7e]/g, '_').replace(/["\\;]/g, '_').slice(0, 150) || 'learning-material';
  const encodedName = encodeURIComponent(fileName).replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
  return getSignedUrl(client, new GetObjectCommand({
    Bucket: config.bucket,
    Key: objectKey,
    ResponseContentType: mimeType,
    ResponseContentDisposition: `${disposition}; filename="${asciiName}"; filename*=UTF-8''${encodedName}`,
    ResponseCacheControl: 'private, no-store, max-age=0',
  }), { expiresIn: 5 * 60 });
}

export async function createPrivateUploadUrl(
  objectKey: string,
  mimeType: string,
  contentLength: number,
  expiresInSeconds = 300,
): Promise<string> {
  const config = getR2Config();
  const client = getR2Client(config);
  return getSignedUrl(
    client,
    new PutObjectCommand({
      Bucket: config.bucket,
      Key: objectKey,
      ContentType: mimeType,
      ContentLength: contentLength,
    }),
    { expiresIn: expiresInSeconds },
  );
}

export async function completePrivateMultipartUpload(objectKey: string, uploadId: string, parts: CompletedPart[]) {
  const config = getR2Config();
  const client = getR2Client(config);
  return client.send(new CompleteMultipartUploadCommand({
    Bucket: config.bucket,
    Key: objectKey,
    UploadId: uploadId,
    MultipartUpload: { Parts: parts },
  }));
}

export async function getPrivateObjectSize(objectKey: string): Promise<number | null> {
  const config = getR2Config();
  const client = getR2Client(config);
  try {
    const result = await client.send(new HeadObjectCommand({ Bucket: config.bucket, Key: objectKey }));
    return typeof result.ContentLength === 'number' ? result.ContentLength : null;
  } catch (error) {
    if (typeof error === 'object' && error !== null && '$metadata' in error) {
      const metadata = error.$metadata;
      if (typeof metadata === 'object' && metadata !== null && 'httpStatusCode' in metadata && metadata.httpStatusCode === 404) {
        return null;
      }
    }
    throw error;
  }
}

export async function getPrivateObjectPrefix(objectKey: string, length = 32): Promise<Uint8Array> {
  const config = getR2Config();
  const client = getR2Client(config);
  const response = await client.send(new GetObjectCommand({
    Bucket: config.bucket,
    Key: objectKey,
    Range: `bytes=0-${Math.max(0, length - 1)}`,
  }));
  if (!response.Body) return new Uint8Array();
  const bytes = await response.Body.transformToByteArray();
  return bytes.subarray(0, length);
}

export async function abortPrivateMultipartUpload(objectKey: string, uploadId: string): Promise<void> {
  const config = getR2Config();
  const client = getR2Client(config);
  try {
    await client.send(new AbortMultipartUploadCommand({ Bucket: config.bucket, Key: objectKey, UploadId: uploadId }));
  } catch (error) {
    const name = typeof error === 'object' && error !== null && 'name' in error ? error.name : undefined;
    const status = typeof error === 'object' && error !== null && '$metadata' in error
      && typeof error.$metadata === 'object' && error.$metadata !== null && 'httpStatusCode' in error.$metadata
      ? error.$metadata.httpStatusCode
      : undefined;
    if (name === 'NoSuchUpload' || status === 404) return;
    throw error;
  }
}

export async function putPrivateObject(
  objectKey: string,
  body: Buffer,
  mimeType: string,
  purpose = 'uploaded-paper-assessment',
): Promise<void> {
  const config = getR2Config();
  const client = getR2Client(config);
  await client.send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: objectKey,
    Body: body,
    ContentType: mimeType,
    CacheControl: 'private, no-store, max-age=0',
    Metadata: { 'upload-purpose': purpose },
  }));
}

export async function deletePrivateObject(objectKey: string): Promise<void> {
  const config = getR2Config();
  const client = getR2Client(config);
  await client.send(new DeleteObjectCommand({ Bucket: config.bucket, Key: objectKey }));
}

export function expectedUploadPartCount(sizeBytes: number): number {
  return Math.ceil(sizeBytes / MATERIAL_UPLOAD_PART_SIZE);
}

export function expectedUploadPartSize(sizeBytes: number, partNumber: number): number {
  const start = (partNumber - 1) * MATERIAL_UPLOAD_PART_SIZE;
  return Math.min(MATERIAL_UPLOAD_PART_SIZE, sizeBytes - start);
}