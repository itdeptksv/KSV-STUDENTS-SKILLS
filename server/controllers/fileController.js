const jwt = require('jsonwebtoken');
const { findAll, findById, create, remove } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');
const {
  sanitizeSegment,
  isValidStoragePath,
  isPublicStoragePath,
  verifyFileSignature,
  uploadBuffer,
  deleteFile,
  streamFromStorage,
  signFileUrl,
} = require('../services/storageService');
const DEMO_USERS = require('../config/demoUsers');

const isLocalMode = () => process.env.LOCAL_MODE === 'true';

function resolveFolder(moduleName, body = {}, userId = '') {
  const mod = sanitizeSegment(moduleName || 'general');
  const recordId = sanitizeSegment(body.recordId || body.studentId || body.userId || '', 'general');

  switch (mod) {
    case 'staff':
      return `staff/${sanitizeSegment(body.recordId || userId, 'general')}`;
    case 'students':
      return `students/${recordId}`;
    case 'assessments':
      return `assessments/${recordId}`;
    case 'classroom-performances':
      return `classroom-performances/${recordId}`;
    case 'competition-performances':
      return `competition-performances/${recordId}`;
    case 'gallery':
      return `gallery/items/${recordId}`;
    case 'submissions': {
      const yr = sanitizeSegment(body.academicYear || 'general');
      const mo = body.month ? String(Number(body.month)).padStart(2, '0') : '00';
      return `submissions/${yr}/${mo}`;
    }
    default:
      return `uploads/${mod}`;
  }
}

async function hasValidBearerAuth(req) {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return false;
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (isLocalMode()) {
      return Boolean(DEMO_USERS.find((u) => u._id === decoded.id && u.isActive));
    }
    const user = await findById('users', decoded.id);
    return Boolean(user && user.isActive);
  } catch {
    return false;
  }
}

exports.upload = async (req, res, next) => {
  try {
    const incoming = [
      ...(Array.isArray(req.files) ? req.files : []),
      ...(req.file ? [req.file] : []),
    ];
    if (!incoming.length) {
      return res.status(400).json({ success: false, message: 'No file provided' });
    }

    const moduleName = req.body.module || 'general';
    const recordId = req.body.recordId || req.body.studentId || null;
    const description = req.body.description ? String(req.body.description).trim() : '';
    const folder = resolveFolder(moduleName, req.body, req.user._id);

    const uploaded = [];
    for (const file of incoming) {
      const meta = await uploadBuffer({
        buffer: file.buffer,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        folder,
        module: moduleName,
        recordId,
        uploadedBy: req.user._id,
      });
      if (description) meta.description = description;
      await create('fileMetadata', {
        ...meta,
        description: description || meta.originalName,
      }, meta.id);
      uploaded.push(meta);
    }

    created(
      res,
      { file: uploaded[0], files: uploaded },
      uploaded.length === 1 ? 'File uploaded to Firebase Storage' : `${uploaded.length} files uploaded to Firebase Storage`
    );
  } catch (err) {
    next(err);
  }
};

exports.stream = async (req, res, next) => {
  try {
    const storagePath = req.query.path;
    const download = req.query.download === '1' || req.query.download === 'true';
    const { exp, sig } = req.query;

    if (!isValidStoragePath(storagePath)) {
      return res.status(400).json({ success: false, message: 'Invalid storage path' });
    }

    const sigValid = verifyFileSignature(storagePath, exp, sig, download);
    if (!sigValid) {
      const authed = await hasValidBearerAuth(req);
      if (!authed && !isPublicStoragePath(storagePath)) {
        return res.status(401).json({ success: false, message: 'Authentication required to access this file' });
      }
    }

    await streamFromStorage(storagePath, req, res, { download });
  } catch (err) {
    next(err);
  }
};

exports.getSignedUrl = async (req, res, next) => {
  try {
    const storagePath = req.query.path;
    const download = req.query.download === '1' || req.query.download === 'true';
    if (!isValidStoragePath(storagePath)) {
      return res.status(400).json({ success: false, message: 'Invalid storage path' });
    }
    const url = signFileUrl(storagePath, { download });
    ok(res, { url, storagePath });
  } catch (err) {
    next(err);
  }
};

exports.remove = async (req, res, next) => {
  try {
    const storagePath = req.query.path || req.body?.storagePath;
    if (!isValidStoragePath(storagePath)) {
      return res.status(400).json({ success: false, message: 'Invalid storage path' });
    }
    await deleteFile(storagePath);
    const matches = await findAll('fileMetadata', { storagePath });
    await Promise.all(matches.map((doc) => remove('fileMetadata', doc._id)));
    ok(res, null, 'File deleted from Firebase Storage');
  } catch (err) {
    next(err);
  }
};
