export const normalizeSubmissionFiles = (submission) => {
  if (!submission) return [];

  const files = Array.isArray(submission.files) && submission.files.length
    ? submission.files
    : [submission.photo || {
      filePath: submission.filePath || submission.photoPath || submission.storagePath,
      originalName: submission.originalName || submission.photoOriginalName,
      mimeType: submission.mimeType,
      fileSize: submission.fileSize,
    }];

  return files
    .filter((file) => file && (file.url || file.filePath || file.storagePath || file.photoPath || file.dataUrl || file.id || file.fileName || file.originalName))
    .map((file) => ({
      ...file,
      filePath: file.filePath || file.storagePath || file.photoPath || submission.filePath || submission.photoPath,
      originalName: file.originalName || file.fileName || file.name || submission.originalName || submission.photoOriginalName || '',
      mimeType: file.mimeType || file.type || submission.mimeType || '',
      fileSize: file.fileSize ?? file.size ?? submission.fileSize ?? 0,
    }));
};

export const getSubmissionFileType = (file) => {
  const mimeType = file?.mimeType || file?.type || '';
  const name = file?.originalName || file?.fileName || file?.name || '';

  if (mimeType.startsWith('image/') || /\.(jpe?g|png|webp|gif)$/i.test(name)) return 'image';
  if (mimeType === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  if (mimeType.startsWith('video/') || /\.(mp4|mov|webm|mkv)$/i.test(name)) return 'video';
  if (mimeType.startsWith('audio/') || /\.(mp3|wav|ogg|m4a|aac)$/i.test(name)) return 'audio';
  return 'file';
};

export const getSubmissionFileUrl = (file, baseUrl, { download = false } = {}) => {
  if (!file) return null;
  if (file.dataUrl) return file.dataUrl;

  const direct = download ? (file.downloadUrl || file.url) : (file.url || file.downloadUrl);
  if (direct) {
    if (/^(https?:|blob:|data:)/i.test(direct)) return direct;
    const origin = new URL(baseUrl, globalThis.location?.origin || 'http://localhost').origin;
    return new URL(direct.startsWith('/') ? direct : `/${direct}`, origin).href;
  }

  const path = file.filePath || file.storagePath || file.photoPath;
  if (!path) return null;
  if (/^(https?:|blob:|data:)/i.test(path)) return path;

  const normalizedPath = path.replace(/\\/g, '/');
  const origin = new URL(baseUrl, globalThis.location?.origin || 'http://localhost').origin;
  return new URL(normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`, origin).href;
};
