import { uploadFileToStorage, ALLOWED_IMAGE_TYPES } from './storageUpload';

const MAX_SIZE = 2 * 1024 * 1024; // 2MB source limit
const MAX_DIM = 256; // resized avatar dimension
const QUALITY = 0.82;

export function validatePhotoFile(file) {
  if (!file) return null;
  if (!ALLOWED_IMAGE_TYPES.slice(0, 3).includes(file.type)) {
    return 'Only JPG, JPEG, PNG and WEBP images are allowed';
  }
  if (file.size > MAX_SIZE) return 'Image must be 2MB or smaller';
  return null;
}

function loadImage(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Could not read image')); };
    img.src = url;
  });
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('Failed to encode avatar image'))),
      type,
      quality
    );
  });
}

/**
 * Center-crop & resize a staff avatar image and upload it to Firebase Storage
 * via the authenticated backend (falling back to local store only in LOCAL_MODE).
 */
export async function uploadStaffPhoto(file, recordId = '', onProgress) {
  const img = await loadImage(file);

  const side = Math.min(img.width, img.height);
  const sx = (img.width - side) / 2;
  const sy = (img.height - side) / 2;

  const canvas = document.createElement('canvas');
  canvas.width = MAX_DIM;
  canvas.height = MAX_DIM;
  const ctx = canvas.getContext('2d');

  // White background so transparent PNGs don't turn black as JPEG
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, MAX_DIM, MAX_DIM);
  ctx.drawImage(img, sx, sy, side, side, 0, 0, MAX_DIM, MAX_DIM);

  const blob = await canvasToBlob(canvas, 'image/jpeg', QUALITY);
  const avatarName = (file.name || 'staff-avatar').replace(/\.[^.]+$/, '') + '.jpg';
  const avatarFile = new File([blob], avatarName, { type: 'image/jpeg' });

  const uploaded = await uploadFileToStorage(avatarFile, {
    module: 'staff',
    recordId,
    description: `Staff profile photo (${avatarName})`,
    onProgress,
    allowedTypes: ALLOWED_IMAGE_TYPES,
    maxBytes: MAX_SIZE,
  });

  return {
    url: uploaded.url,
    storagePath: uploaded.storagePath || '',
    meta: uploaded,
    fallback: false,
  };
}
