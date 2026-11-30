const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/submissionController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadSubmission } = require('../utils/upload');

const uploadMultiple = uploadSubmission('submissions').array('files', 200);

// Public read-only endpoints (Common Page — view only, no auth required)
router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);

router.post(
  '/bulk',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadMultiple,
  ctrl.createBatch
);

router.delete(
  '/batch/:batchId',
  authenticate,
  authorize('admin'),
  ctrl.removeBatch
);

// Replace or delete a single file within a submission (keeps month/submission/batch)
router.put(
  '/:id/files/:fileId',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadMultiple,
  ctrl.replaceFile
);

router.delete(
  '/:id/files/:fileId',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  ctrl.removeFile
);

// Authorized upload: Class Teachers, Admins, and Skill Teachers only
router.post(
  '/',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadMultiple,
  ctrl.create
);

// Authorized update: Class Teachers, Admins, and Skill Teachers only
router.put(
  '/:id',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadMultiple,
  ctrl.update
);

// Authorized delete: Class Teachers, Admins, and Skill Teachers only
router.delete(
  '/:id',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  ctrl.remove
);

module.exports = router;
