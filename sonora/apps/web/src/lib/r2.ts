import { S3Client, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

/**
 * Lưu trữ đối tượng S3-compatible — bucket riêng tư, URL ký sẵn (mục 6, 12).
 * Mặc định: Cloudflare R2. Phương án KHÔNG cần thẻ tín dụng: Supabase Storage (S3 protocol) —
 * chỉ cần đổi R2_ENDPOINT/R2_REGION/R2_ACCESS_KEY_ID/R2_SECRET_ACCESS_KEY, code giữ nguyên.
 * File không đi qua server Next.js.
 */
function storageEndpoint() {
  if (process.env.R2_ENDPOINT) return process.env.R2_ENDPOINT;
  if (process.env.R2_ACCOUNT_ID) return `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`;
  return undefined;
}

export function r2Client() {
  const endpoint = storageEndpoint();
  const forcePathStyle =
    process.env.S3_FORCE_PATH_STYLE === 'true' ||
    Boolean(endpoint && endpoint.includes('supabase.co'));
  return new S3Client({
    region: process.env.R2_REGION || 'auto',
    endpoint,
    forcePathStyle,
    credentials: {
      accessKeyId: process.env.R2_ACCESS_KEY_ID!,
      secretAccessKey: process.env.R2_SECRET_ACCESS_KEY!,
    },
  });
}

export const hasR2 = Boolean(
  process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY
  && !String(process.env.R2_ACCESS_KEY_ID).includes('your-')
  && !String(process.env.R2_SECRET_ACCESS_KEY).includes('your-')
  && (process.env.R2_ENDPOINT || process.env.R2_ACCOUNT_ID),
);
export const R2_BUCKET = () => process.env.R2_BUCKET_NAME || 'sonora-private';
export const SIGNED_TTL = () => Number(process.env.SIGNED_URL_TTL_SECONDS || 7200); // 2 giờ (mục 8)

export async function signedGetUrl(storageKey: string, ttl = SIGNED_TTL()) {
  const cmd = new GetObjectCommand({ Bucket: R2_BUCKET(), Key: storageKey });
  return getSignedUrl(r2Client(), cmd, { expiresIn: ttl });
}

export async function signedPutUrl(storageKey: string, contentType: string, ttl = 3600) {
  const cmd = new PutObjectCommand({ Bucket: R2_BUCKET(), Key: storageKey, ContentType: contentType });
  return getSignedUrl(r2Client(), cmd, { expiresIn: ttl });
}
