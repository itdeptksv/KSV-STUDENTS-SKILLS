const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/fileController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadGeneral } = require('../utils/upload');

const uploadAny = uploadGeneral().array('files', 20);
const uploadSingleOrMany = (req, res, next) => {
  uploadGeneral().fields([
    { name: 'file', maxCount: 1 },
    { name: 'files', maxCount: 20 },
  ])(req, res, (err) => {
    if (err) return next(err);
    if (req.files) {
      req.files = [
        ...(req.files.file || []),
        ...(req.files.files || []),
      ];
    }
    next();
  });
};

// Stream / download (enforces signed URL, JWT auth, or public-module scope)
router.get('/stream', ctrl.stream);

// Issue short-lived signed URL for authenticated users
router.get('/signed-url', authenticate, ctrl.getSignedUrl);

// Authenticated upload to Firebase Storage
router.post(
  '/upload',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadSingleOrMany,
  ctrl.upload
);

// Authenticated delete from Firebase Storage
router.delete(
  '/',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  ctrl.remove
);

module.exports = router;
