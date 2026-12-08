const fs = require('fs');
const path = require('path');
const { Readable } = require('stream');
const {
  UPLOAD_DIR,
  STORAGE_PROVIDER,
  STORAGE_BUCKET,
  STORAGE_REGION,
  STORAGE_ENDPOINT,
  STORAGE_FORCE_PATH_STYLE,
  STORAGE_ACCESS_KEY_ID,
  STORAGE_SECRET_ACCESS_KEY,
  STORAGE_CDN_BASE_URL,
  STORAGE_SIGNED_URL_TTL_SEC,
} = require('../utils/constants');

const LOCAL_ASSET_ROOT = path.join(UPLOAD_DIR, 'assets');
if (!fs.existsSync(LOCAL_ASSET_ROOT)) fs.mkdirSync(LOCAL_ASSET_ROOT, { recursive: true });

let S3Client;
let PutObjectCommand;
let GetObjectCommand;
let HeadObjectCommand;
let ListObjectsV2Command;
let DeleteObjectsCommand;
let DeleteObjectCommand;
let getSignedUrl;

let s3Enabled = STORAGE_PROVIDER === 's3'
  && STORAGE_BUCKET;

if (s3Enabled) {
  try {
    ({
      S3Client,
      PutObjectCommand,
      GetObjectCommand,
      HeadObjectCommand,
      ListObjectsV2Command,
      DeleteObjectsCommand,
      DeleteObjectCommand,
    } = require('@aws-sdk/client-s3'));
    ({ getSignedUrl } = require('@aws-sdk/s3-request-presigner'));
  } catch (error) {
    // Keep API booting even when S3 deps are not installed yet.
    s3Enabled = false;
    console.warn(`[storage] S3 SDK unavailable, falling back to local storage: ${error.message}`);
  }
}

const hasStaticCredentials = !!(STORAGE_ACCESS_KEY_ID && STORAGE_SECRET_ACCESS_KEY);

const s3Client = s3Enabled
  ? new S3Client({
    region: STORAGE_REGION,
    endpoint: STORAGE_ENDPOINT || undefined,
    forcePathStyle: STORAGE_FORCE_PATH_STYLE,
    // If static keys are omitted, AWS SDK falls back to default provider chain
    // (IAM role on EC2/ECS/EKS, shared credentials, environment, etc.).
    ...(hasStaticCredentials
      ? {
        credentials: {
          accessKeyId: STORAGE_ACCESS_KEY_ID,
          secretAccessKey: STORAGE_SECRET_ACCESS_KEY,
        },
      }
      : {}),
  })
  : null;

function toLocalPath(key) {
  return path.join(LOCAL_ASSET_ROOT, key);
}

async function streamToBuffer(stream) {
  if (!stream) return Buffer.alloc(0);
  if (Buffer.isBuffer(stream)) return stream;
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  return Buffer.concat(chunks);
}

async function exists(key) {
  if (s3Enabled) {
    try {
      await s3Client.send(new HeadObjectCommand({ Bucket: STORAGE_BUCKET, Key: key }));
      return true;
    } catch {
      return false;
    }
  }
  return fs.existsSync(toLocalPath(key));
}

async function getBuffer(key) {
  if (s3Enabled) {
    const out = await s3Client.send(new GetObjectCommand({ Bucket: STORAGE_BUCKET, Key: key }));
    return streamToBuffer(out.Body instanceof Readable ? out.Body : out.Body);
  }
  return fs.readFileSync(toLocalPath(key));
}

async function putBuffer(key, buffer, opts = {}) {
  const contentType = opts.contentType || 'application/octet-stream';
  const cacheControl = opts.cacheControl || undefined;
  if (s3Enabled) {
    await s3Client.send(new PutObjectCommand({
      Bucket: STORAGE_BUCKET,
      Key: key,
      Body: buffer,
      ContentType: contentType,
      CacheControl: cacheControl,
    }));
    return;
  }
  const p = toLocalPath(key);
  const dir = path.dirname(p);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(p, buffer);
}

async function deletePrefix(prefix) {
  if (s3Enabled) {
    let token;
    do {
      const list = await s3Client.send(new ListObjectsV2Command({
        Bucket: STORAGE_BUCKET,
        Prefix: prefix,
        ContinuationToken: token,
      }));
      token = list.NextContinuationToken;
      if (Array.isArray(list.Contents) && list.Contents.length) {
        await s3Client.send(new DeleteObjectsCommand({
          Bucket: STORAGE_BUCKET,
          Delete: {
            Objects: list.Contents.map((x) => ({ Key: x.Key })),
            Quiet: true,
          },
        }));
      }
    } while (token);
    return;
  }
  const p = toLocalPath(prefix);
  if (fs.existsSync(p)) fs.rmSync(p, { recursive: true, force: true });
}

async function deleteKey(key) {
  if (s3Enabled) {
    await s3Client.send(new DeleteObjectCommand({ Bucket: STORAGE_BUCKET, Key: key }));
    return;
  }
  const p = toLocalPath(key);
  if (fs.existsSync(p)) fs.rmSync(p, { force: true });
}

async function getSignedReadUrl(key, ttlSec = STORAGE_SIGNED_URL_TTL_SEC) {
  if (s3Enabled) {
    const cmd = new GetObjectCommand({ Bucket: STORAGE_BUCKET, Key: key });
    return getSignedUrl(s3Client, cmd, { expiresIn: Math.max(30, parseInt(ttlSec, 10) || 300) });
  }
  if (STORAGE_CDN_BASE_URL) {
    return `${STORAGE_CDN_BASE_URL.replace(/\/+$/, '')}/${key.replace(/^\/+/, '')}`;
  }
  return null;
}

module.exports = {
  s3Enabled,
  exists,
  getBuffer,
  putBuffer,
  deleteKey,
  deletePrefix,
  getSignedReadUrl,
};
