const crypto = require('crypto');
const path = require('path');
const { v4: uuidv4 } = require('uuid');
const { getBucket, getStorageBucketName } = require('../config/firebaseAdmin');

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'];
const ALLOWED_AUDIO_TYPES = [
  'audio/mpeg',
  'audio/mp3',
  'audio/wav',
  'audio/x-wav',
  'audio/ogg',
  'audio/aac',
  'audio/mp4',
  'audio/x-m4a',
  'audio/webm',
];
const ALLOWED_DOC_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'text/csv',
];

const ALL_ALLOWED_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_VIDEO_TYPES,
  ...ALLOWED_AUDIO_TYPES,
  ...ALLOWED_DOC_TYPES,
];

const DEFAULT_URL_TTL_SECONDS = 60 * 60 * 6; // 6 hours
let ephemeralTestSecret;

function getSigningSecret() {
  if (process.env.JWT_SECRET) return process.env.JWT_SECRET;
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET environment variable is required to sign file URLs in production.');
  }
  if (!ephemeralTestSecret) {
    ephemeralTestSecret = crypto.randomBytes(48).toString('hex');
  }
  return ephemeralTestSecret;
}

function sanitizeSegment(value, fallback = 'general') {
  const cleaned = String(value || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '_');
  return cleaned || fallback;
}

function buildStoragePath(folder, originalName = 'file') {
  const ext = path.extname(originalName).toLowerCase().replace(/[^a-z0-9.]/g, '');
  const id = uuidv4().replace(/-/g, '').slice(0, 12);
  const safeFolder = String(folder || 'uploads')
    .replace(/\\/g, '/')
    .replace(/^\/+|\/+$/g, '')
    .replace(/\.\./g, '_');
  return `${safeFolder}/${Date.now()}-${id}${ext}`;
}

function isValidStoragePath(storagePath) {
  if (!storagePath || typeof storagePath !== 'string') return false;
  if (storagePath.includes('..') || storagePath.startsWith('/')) return false;
  if (/^(https?:|data:|blob:)/i.test(storagePath)) return false;
  return /^[a-zA-Z0-9/_.-]+$/.test(storagePath);
}

function isPublicStoragePath(storagePath) {
  if (!isValidStoragePath(storagePath)) return false;
  return storagePath.startsWith('submissions/') || storagePath.startsWith('gallery/');
}

function computeSignature(storagePath, exp, download) {
  const payload = `${storagePath}|${exp}|${download ? '1' : '0'}`;
  return crypto.createHmac('sha256', getSigningSecret()).update(payload).digest('hex');
}

function signFileUrl(storagePath, { download = false, ttlSeconds = DEFAULT_URL_TTL_SECONDS } = {}) {
  if (!isValidStoragePath(storagePath)) return '';
  const exp = Date.now() + ttlSeconds * 1000;
  const sig = computeSignature(storagePath, exp, download);
  const params = new URLSearchParams({
    path: storagePath,
    exp: String(exp),
    sig,
  });
  if (download) params.set('download', '1');
  return `/api/v1/files/stream?${params.toString()}`;
}

function verifyFileSignature(storagePath, exp, sig, download = false) {
  if (!isValidStoragePath(storagePath) || !exp || !sig) return false;
  const expNum = Number(exp);
  if (!Number.isFinite(expNum) || expNum < Date.now()) return false;
  const expected = computeSignature(storagePath, expNum, download);
  const a = Buffer.from(String(sig));
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function validateFilePayload(file, allowedTypes = ALL_ALLOWED_TYPES, maxBytes = 50 * 1024 * 1024) {
  if (!file || !file.buffer) {
    const err = new Error('No file provided');
    err.statusCode = 400;
    throw err;
  }
  if (allowedTypes && !allowedTypes.includes(file.mimetype)) {
    const err = new Error(`Unsupported file type: ${file.mimetype || 'unknown'}`);
    err.statusCode = 400;
    throw err;
  }
  const size = file.size ?? file.buffer.length;
  if (size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    const err = new Error(`File size exceeds maximum limit of ${maxMb}MB`);
    err.statusCode = 400;
    throw err;
  }
}

async function uploadBuffer({
  buffer,
  originalName = 'file',
  mimeType = 'application/octet-stream',
  size,
  folder = 'uploads',
  module = 'general',
  recordId = null,
  uploadedBy = null,
}) {
  if (!buffer || !Buffer.isBuffer(buffer)) {
    const err = new Error('Invalid file buffer');
    err.statusCode = 400;
    throw err;
  }

  const bucket = getBucket();
  const storagePath = buildStoragePath(folder, originalName);
  const fileRef = bucket.file(storagePath);
  const fileId = uuidv4();
  const uploadedAt = new Date().toISOString();
  const fileSize = Number.isFinite(size) ? size : buffer.length;

  await fileRef.save(buffer, {
    resumable: false,
    contentType: mimeType,
    metadata: {
      contentType: mimeType,
      metadata: {
        fileId,
        originalName: String(originalName || 'file'),
        module: String(module || folder),
        recordId: recordId ? String(recordId) : '',
        uploadedBy: uploadedBy ? String(uploadedBy) : '',
        uploadedAt,
      },
    },
  });

  return {
    id: fileId,
    fileName: path.posix.basename(storagePath),
    originalName: String(originalName || path.posix.basename(storagePath)),
    storagePath,
    filePath: storagePath,
    bucket: getStorageBucketName(),
    mimeType,
    fileSize,
    url: signFileUrl(storagePath, { download: false }),
    downloadUrl: signFileUrl(storagePath, { download: true }),
    uploadedAt,
    uploadedBy: uploadedBy || null,
    module: module || folder,
    recordId: recordId || null,
  };
}

async function deleteFile(storagePath) {
  if (!isValidStoragePath(storagePath)) return false;
  try {
    const bucket = getBucket();
    await bucket.file(storagePath).delete({ ignoreNotFound: true });
    return true;
  } catch (err) {
    console.warn(`Failed to delete Firebase Storage object "${storagePath}":`, err.message);
    return false;
  }
}

async function streamFromStorage(storagePath, req, res, { download = false, fallbackName } = {}) {
  if (!isValidStoragePath(storagePath)) {
    return res.status(400).json({ success: false, message: 'Invalid storage path' });
  }

  const bucket = getBucket();
  const fileRef = bucket.file(storagePath);
  const [exists] = await fileRef.exists();
  if (!exists) {
    return res.status(404).json({ success: false, message: 'File not found' });
  }

  const [metadata] = await fileRef.getMetadata();
  const totalSize = Number(metadata.size || 0);
  const contentType = metadata.contentType || 'application/octet-stream';
  const originalName =
    metadata.metadata?.originalName || fallbackName || path.posix.basename(storagePath);
  const safeName = String(originalName).replace(/["\r\n]/g, '_');

  res.setHeader('Content-Type', contentType);
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader(
    'Content-Disposition',
    `${download ? 'attachment' : 'inline'}; filename="${safeName}"`
  );
  res.setHeader('Cache-Control', 'private, max-age=300');

  const rangeHeader = req.headers.range;
  if (rangeHeader && totalSize > 0) {
    const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader);
    if (!match) {
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      return res.status(416).end();
    }
    const start = match[1] ? parseInt(match[1], 10) : 0;
    const end = match[2] ? Math.min(parseInt(match[2], 10), totalSize - 1) : totalSize - 1;
    if (start > end || start >= totalSize) {
      res.setHeader('Content-Range', `bytes */${totalSize}`);
      return res.status(416).end();
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${totalSize}`);
    res.setHeader('Content-Length', end - start + 1);
    const stream = fileRef.createReadStream({ start, end });
    stream.on('error', (err) => {
      if (!res.headersSent) res.status(500).json({ success: false, message: 'Failed to stream file' });
      else res.destroy(err);
    });
    return stream.pipe(res);
  }

  if (totalSize > 0) res.setHeader('Content-Length', totalSize);
  const stream = fileRef.createReadStream();
  stream.on('error', (err) => {
    if (!res.headersSent) res.status(500).json({ success: false, message: 'Failed to stream file' });
    else res.destroy(err);
  });
  return stream.pipe(res);
}

/**
 * Refresh signed URLs on a file metadata object (or array) so responses
 * always include valid, short-lived stream/download URLs without storing
 * expiring URLs permanently in Firestore.
 */
function hydrateFileUrls(fileMeta) {
  if (!fileMeta || typeof fileMeta !== 'object') return fileMeta;
  const storagePath = fileMeta.storagePath || (isValidStoragePath(fileMeta.filePath) ? fileMeta.filePath : null);
  if (!storagePath) return fileMeta;
  return {
    ...fileMeta,
    storagePath,
    filePath: storagePath,
    url: signFileUrl(storagePath, { download: false }),
    downloadUrl: signFileUrl(storagePath, { download: true }),
  };
}

module.exports = {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  ALLOWED_AUDIO_TYPES,
  ALLOWED_DOC_TYPES,
  ALL_ALLOWED_TYPES,
  sanitizeSegment,
  buildStoragePath,
  isValidStoragePath,
  isPublicStoragePath,
  signFileUrl,
  verifyFileSignature,
  validateFilePayload,
  uploadBuffer,
  deleteFile,
  streamFromStorage,
  hydrateFileUrls,
};
