const multer = require('multer');
const {
  ALLOWED_IMAGE_TYPES,
  ALLOWED_VIDEO_TYPES,
  ALLOWED_AUDIO_TYPES,
  ALLOWED_DOC_TYPES,
  ALL_ALLOWED_TYPES,
} = require('../services/storageService');

const ALLOWED_MEDIA_TYPES = [...ALLOWED_IMAGE_TYPES, ...ALLOWED_VIDEO_TYPES];
const SUBMISSION_ALLOWED_TYPES = [
  ...ALLOWED_IMAGE_TYPES,
  ...ALLOWED_VIDEO_TYPES,
  ...ALLOWED_AUDIO_TYPES,
  ...ALLOWED_DOC_TYPES,
];

const memoryStorage = multer.memoryStorage();

const imageFilter = (req, file, cb) => {
  if (ALLOWED_IMAGE_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Only image files (JPEG, PNG, WebP, GIF) are allowed'), false);
};

const docFilter = (req, file, cb) => {
  if (ALL_ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(new Error('File type not allowed'), false);
};

const excelFilter = (req, file, cb) => {
  const xlsx = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const xls = 'application/vnd.ms-excel';
  if (file.mimetype === xlsx || file.mimetype === xls || /\.(xlsx|xls)$/i.test(file.originalname)) {
    cb(null, true);
  } else {
    cb(new Error('Only .xlsx / .xls files are allowed'), false);
  }
};

const submissionFilter = (req, file, cb) => {
  if (SUBMISSION_ALLOWED_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Unsupported file type. Allowed: Images, PDF, Word, Excel, Audio, Video'), false);
};

const mediaFilter = (req, file, cb) => {
  if (ALLOWED_MEDIA_TYPES.includes(file.mimetype)) cb(null, true);
  else cb(new Error('Unsupported file type. Allowed: JPEG, PNG, WebP, GIF, MP4, WEBM, MOV, MKV'), false);
};

const maxImageBytes = () => (parseInt(process.env.UPLOAD_MAX_SIZE_MB, 10) || 5) * 1024 * 1024;
const maxMediaBytes = () => (parseInt(process.env.UPLOAD_MAX_MEDIA_SIZE_MB, 10) || 50) * 1024 * 1024;

const uploadImage = () =>
  multer({ storage: memoryStorage, fileFilter: imageFilter, limits: { fileSize: maxImageBytes() } });

const uploadMedia = () =>
  multer({ storage: memoryStorage, fileFilter: mediaFilter, limits: { fileSize: maxMediaBytes() } });

const uploadEvidence = () =>
  multer({ storage: memoryStorage, fileFilter: docFilter, limits: { fileSize: maxMediaBytes() } });

const uploadExcel = () =>
  multer({ storage: memoryStorage, fileFilter: excelFilter, limits: { fileSize: 10 * 1024 * 1024 } });

const uploadSubmission = () =>
  multer({ storage: memoryStorage, fileFilter: submissionFilter, limits: { fileSize: maxMediaBytes() } });

const uploadGeneral = () =>
  multer({ storage: memoryStorage, fileFilter: docFilter, limits: { fileSize: maxMediaBytes() } });

module.exports = {
  uploadImage,
  uploadMedia,
  uploadEvidence,
  uploadExcel,
  uploadSubmission,
  uploadGeneral,
};
