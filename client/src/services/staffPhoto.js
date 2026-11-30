const MAX_SIZE = 2 * 1024 * 1024; // 2MB source limit
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const MAX_DIM = 256; // resized avatar dimension
const QUALITY = 0.82;

export function validatePhotoFile(file) {
  if (!file) return null;
  if (!ALLOWED.includes(file.type)) return 'Only JPG, JPEG, PNG and WEBP images are allowed';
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

/**
 * Produce a compact, square avatar data URL from the selected image.
 * The image is center-cropped and resized so it can be stored directly on the
 * staff record (no network upload / no CORS dependency) and shown in the navbar.
 */
export async function uploadStaffPhoto(file) {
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

  const url = canvas.toDataURL('image/jpeg', QUALITY);
  return { url, fallback: false };
}