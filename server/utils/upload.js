const multer = require('multer');
const path = require('path');
const fs = require('fs');

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const ALLOWED_DOC_TYPES = ['application/pdf', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'];
const ALLOWED_VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm', 'video/x-matroska']; // MP4, MOV, WEBM, MKV

const ALLOWED_MEDIA_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_VIDEO_TYPES,
];

const SUBMISSION_ALLOWED_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_DOC_TYPES.slice(0, 1), // Only PDF from doc types
  ...ALLOWED_VIDEO_TYPES,
];

const ensureDir = (dir) => { if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true }); };

const storage = (subDir, destinationForRequest) =>
  multer.diskStorage({
    destination: (req, file, cb) => {
      const dir = destinationForRequest
        ? destinationForRequest(req)
        : path.join(process.env.UPLOAD_DIR || 'uploads', subDir);
      ensureDir(dir);
      cb(null, dir);
    },
    filename: (req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      cb(null, `${Date.now()}-${Math.random().toString(36).slice(2)}${ext}`);
    },
  });

const imageFilter = (req, file, cb) => {
  if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Only image files are allowed'), false);
};

const docFilter = (req, file, cb) => {
  if ([...ALLOWED_IMAGE_TYPES, ...ALLOWED_DOC_TYPES].includes(file.mimetype)) cb(null, true);
  else cb(new Error('File type not allowed'), false);
};

const excelFilter = (req, file, cb) => {
  if (ALLOWED_DOC_TYPES[1] === file.mimetype || file.originalname.endsWith('.xlsx')) cb(null, true);
  else cb(new Error('Only .xlsx files are allowed'), false);
};

const submissionFilter = (req, file, cb) => {
  if (SUBMISSION_ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Unsupported file type. Allowed: JPEG, PNG, WebP, PDF, MP4, MOV'), false);
};

const maxSize = () => (parseInt(process.env.UPLOAD_MAX_SIZE_MB) || 5) * 1024 * 1024;

const uploadImage = (subDir = 'images') =>
  multer({ storage: storage(subDir), fileFilter: imageFilter, limits: { fileSize: maxSize() } });

const mediaFilter = (req, file, cb) => {
  if (ALLOWED_MEDIA_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Unsupported file type. Allowed: JPEG, PNG, WebP, MP4, WEBM, MOV'), false);
};

const uploadMedia = (subDir = 'gallery') =>
  multer({ storage: storage(subDir), fileFilter: mediaFilter, limits: { fileSize: maxSize() * 2 } });

const uploadEvidence = (subDir = 'evidence') =>
  multer({ storage: storage(subDir), fileFilter: docFilter, limits: { fileSize: maxSize() } });

const uploadExcel = () =>
  multer({ storage: multer.memoryStorage(), fileFilter: excelFilter, limits: { fileSize: 10 * 1024 * 1024 } });

const uploadSubmission = (subDir = 'submissions') =>
  multer({
    storage: storage(subDir, (req) => {
      if (!req.body.academicYear || !req.body.month) {
        return path.join(process.env.UPLOAD_DIR || 'uploads', subDir);
      }
      const year = String(req.body.academicYearLabel || req.body.academicYear).replace(/[^a-zA-Z0-9_-]/g, '_');
      const month = Number(req.body.month);
      if (!Number.isInteger(month) || month < 1 || month > 12) {
        return path.join(process.env.UPLOAD_DIR || 'uploads', subDir);
      }
      return path.join(process.env.UPLOAD_DIR || 'uploads', subDir, year, String(month).padStart(2, '0'));
    }),
    fileFilter: submissionFilter,
    limits: { fileSize: 10 * 1024 * 1024 },
  });

module.exports = { uploadImage, uploadMedia, uploadEvidence, uploadExcel, uploadSubmission };
