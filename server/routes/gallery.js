const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/galleryController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadImage, uploadMedia } = require('../utils/upload');

// Public
router.get('/albums', ctrl.listAlbums);
router.get('/albums/:albumId/items', ctrl.listItems);
router.get('/media/:filename', ctrl.serveMedia);

// Authenticated — album management
router.post('/albums', authenticate, authorize('admin', 'class_teacher'), uploadImage('gallery').single('coverImage'), ctrl.createAlbum);
router.put('/albums/:id', authenticate, authorize('admin'), uploadImage('gallery').single('coverImage'), ctrl.updateAlbum);
router.delete('/albums/:id', authenticate, authorize('admin'), ctrl.deleteAlbum);

// Authenticated — item management
router.post('/albums/:albumId/items', authenticate, authorize('admin', 'class_teacher', 'skill_teacher'),
  uploadMedia('gallery').single('file'), ctrl.submitItem);
router.put('/items/:id', authenticate, authorize('admin'), uploadMedia('gallery').single('file'), ctrl.updateItem);
router.delete('/items/:id', authenticate, authorize('admin'), ctrl.deleteItem);

// Moderation
router.get('/pending', authenticate, authorize('admin'), ctrl.pendingItems);
router.post('/items/:id/approve', authenticate, authorize('admin'), ctrl.approveItem);
router.post('/items/:id/reject', authenticate, authorize('admin'), ctrl.rejectItem);

module.exports = router;
