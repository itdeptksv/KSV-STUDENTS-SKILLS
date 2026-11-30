export const normalizeSubmissionFiles = (submission) => {
  if (!submission) return [];

  const files = Array.isArray(submission.files) && submission.files.length
    ? submission.files
    : [submission.photo || {
      filePath: submission.filePath || submission.photoPath,
      originalName: submission.originalName || submission.photoOriginalName,
      mimeType: submission.mimeType,
      fileSize: submission.fileSize,
    }];

  return files
    .filter((file) => file && (file.filePath || file.photoPath || file.dataUrl || file.id))
    .map((file) => ({
      ...file,
      filePath: file.filePath || file.photoPath || submission.filePath || submission.photoPath,
      originalName: file.originalName || file.fileName || file.name || submission.originalName || submission.photoOriginalName || '',
      mimeType: file.mimeType || file.type || submission.mimeType || '',
      fileSize: file.fileSize ?? file.size ?? submission.fileSize ?? 0,
    }));
};

export const getSubmissionFileType = (file) => {
  const mimeType = file?.mimeType || file?.type || '';
  const name = file?.originalName || file?.fileName || file?.name || '';

  if (mimeType.startsWith('image/') || /\.(jpe?g|png|webp)$/i.test(name)) return 'image';
  if (mimeType === 'application/pdf' || /\.pdf$/i.test(name)) return 'pdf';
  if (mimeType.startsWith('video/') || /\.(mp4|mov)$/i.test(name)) return 'video';
  return 'file';
};

export const getSubmissionFileUrl = (file, baseUrl) => {
  if (!file) return null;
  if (file.dataUrl) return file.dataUrl;

  const path = file.filePath || file.photoPath;
  if (!path) return null;
  if (/^(https?:|blob:|data:)/i.test(path)) return path;

  const normalizedPath = path.replace(/\\/g, '/');
  const origin = new URL(baseUrl, globalThis.location?.origin || 'http://localhost').origin;
  return new URL(normalizedPath.startsWith('/') ? normalizedPath : `/${normalizedPath}`, origin).href;
};
