const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/galleryController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadImage, uploadMedia } = require('../utils/upload');

const uploadItemMedia = (req, res, next) => {
  uploadMedia().fields([
    { name: 'file', maxCount: 1 },
    { name: 'thumbnail', maxCount: 1 },
  ])(req, res, (err) => {
    if (err) return next(err);
    if (req.files) {
      req.file = req.files.file?.[0] || null;
      req.thumbnailFile = req.files.thumbnail?.[0] || null;
    }
    next();
  });
};

// Public
router.get('/albums', ctrl.listAlbums);
router.get('/albums/:albumId/items', ctrl.listItems);
router.get('/media/:filename', ctrl.serveMedia);

// Authenticated — album management
router.post('/albums', authenticate, authorize('admin', 'class_teacher'), uploadImage().single('coverImage'), ctrl.createAlbum);
router.put('/albums/:id', authenticate, authorize('admin'), uploadImage().single('coverImage'), ctrl.updateAlbum);
router.delete('/albums/:id', authenticate, authorize('admin'), ctrl.deleteAlbum);

// Authenticated — item management
router.post('/albums/:albumId/items', authenticate, authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadItemMedia, ctrl.submitItem);
router.put('/items/:id', authenticate, authorize('admin'), uploadItemMedia, ctrl.updateItem);
router.delete('/items/:id', authenticate, authorize('admin'), ctrl.deleteItem);

// Moderation
router.get('/pending', authenticate, authorize('admin'), ctrl.pendingItems);
router.post('/items/:id/approve', authenticate, authorize('admin'), ctrl.approveItem);
router.post('/items/:id/reject', authenticate, authorize('admin'), ctrl.rejectItem);

module.exports = router;
