import api from './api';
import { isLocalMode } from './localStore';
import { storeFile } from './indexedDb';

export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
export const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska'];
export const ALLOWED_AUDIO_TYPES = [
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
export const ALLOWED_DOC_TYPES = [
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

export const ALL_ALLOWED_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_VIDEO_TYPES,
  ...ALLOWED_AUDIO_TYPES,
  ...ALLOWED_DOC_TYPES,
];

export const DEFAULT_MAX_FILE_BYTES = 50 * 1024 * 1024; // 50MB

export function validateUploadFile(file, { allowedTypes = ALL_ALLOWED_TYPES, maxBytes = DEFAULT_MAX_FILE_BYTES } = {}) {
  if (!file) return 'No file selected';
  if (allowedTypes && !allowedTypes.includes(file.type)) {
    return `Unsupported file type (${file.type || file.name}).`;
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    return `File "${file.name}" exceeds the ${maxMb}MB size limit.`;
  }
  return null;
}

export function getApiOrigin() {
  const base = api.defaults.baseURL || '';
  try {
    return new URL(base, globalThis.location?.origin || 'http://localhost:5000').origin;
  } catch {
    return globalThis.location?.origin || '';
  }
}

export function resolveStorageUrl(urlOrPath) {
  if (!urlOrPath) return '';
  if (/^(https?:|blob:|data:)/i.test(urlOrPath)) return urlOrPath;
  const origin = getApiOrigin();
  const normalized = urlOrPath.startsWith('/') ? urlOrPath : `/${urlOrPath}`;
  return origin ? `${origin}${normalized}` : normalized;
}

/**
 * Upload a file directly to Firebase Storage via the authenticated backend.
 * Reports upload progress via `onProgress(percent)` and returns Firestore-ready metadata
 * (without embedding binary/base64 content).
 */
export async function uploadFileToStorage(
  file,
  { module = 'general', recordId = '', description = '', onProgress, allowedTypes, maxBytes } = {}
) {
  const error = validateUploadFile(file, { allowedTypes, maxBytes });
  if (error) {
    throw new Error(error);
  }

  if (isLocalMode()) {
    if (onProgress) onProgress(50);
    const stored = await storeFile(file, description);
    if (onProgress) onProgress(100);
    return {
      id: stored.id,
      name: stored.name,
      originalName: stored.name,
      type: stored.type,
      mimeType: stored.type,
      size: stored.size,
      fileSize: stored.size,
      description: description?.trim() || stored.name,
      previewUrl: stored.dataUrl,
      dataUrl: stored.dataUrl,
      url: stored.dataUrl,
      downloadUrl: stored.dataUrl,
      createdAt: stored.createdAt,
      uploadedAt: stored.createdAt,
    };
  }

  const fd = new FormData();
  fd.append('module', module);
  if (recordId) fd.append('recordId', String(recordId));
  if (description) fd.append('description', String(description));
  fd.append('file', file);

  const res = await api.post('/files/upload', fd, {
    onUploadProgress: (evt) => {
      if (onProgress && evt.total) {
        onProgress(Math.min(100, Math.round((evt.loaded * 100) / evt.total)));
      }
    },
  });

  const meta = res.data?.data?.file || res.data?.data;
  const resolvedUrl = resolveStorageUrl(meta.url);
  const resolvedDownloadUrl = resolveStorageUrl(meta.downloadUrl || meta.url);

  return {
    id: meta.id,
    fileName: meta.fileName,
    name: meta.originalName,
    originalName: meta.originalName,
    storagePath: meta.storagePath,
    filePath: meta.storagePath,
    bucket: meta.bucket,
    mimeType: meta.mimeType,
    type: meta.mimeType,
    fileSize: meta.fileSize,
    size: meta.fileSize,
    description: description?.trim() || meta.originalName,
    url: resolvedUrl,
    previewUrl: resolvedUrl,
    downloadUrl: resolvedDownloadUrl,
    uploadedAt: meta.uploadedAt,
    uploadedBy: meta.uploadedBy,
    module: meta.module,
    recordId: meta.recordId,
    createdAt: meta.uploadedAt,
  };
}

export async function deleteStorageFile(storagePath) {
  if (!storagePath || isLocalMode()) return;
  await api.delete('/files', { params: { path: storagePath } });
}
