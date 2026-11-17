const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/submissionController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadImage } = require('../utils/upload');

// Public read-only endpoints (Common Page — view only, no auth required)
router.get('/', ctrl.list);
router.get('/:id', ctrl.getById);

// Authorized upload: Class Teachers, Admins, and Skill Teachers only
router.post(
  '/',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadImage('submissions').single('photo'),
  ctrl.create
);

// Authorized update: Class Teachers, Admins, and Skill Teachers only
router.put(
  '/:id',
  authenticate,
  authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadImage('submissions').single('photo'),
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
