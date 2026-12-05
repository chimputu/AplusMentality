import {
  AbortMultipartUploadCommand,
  CompleteMultipartUploadCommand,
  CreateMultipartUploadCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  S3Client,
  UploadPartCommand,
  type CompletedPart,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export const MATERIAL_UPLOAD_PART_SIZE = 8 * 1024 * 1024;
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

function getR2Client(config: R2Config): S3Client {
  return new S3Client({
    region: 'auto',
    endpoint: `https://${config.accountId}.r2.cloudflarestorage.com`,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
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

export async function abortPrivateMultipartUpload(objectKey: string, uploadId: string): Promise<void> {
  const config = getR2Config();
  const client = getR2Client(config);
  await client.send(new AbortMultipartUploadCommand({ Bucket: config.bucket, Key: objectKey, UploadId: uploadId }));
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