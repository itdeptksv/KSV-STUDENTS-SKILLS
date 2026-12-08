const express = require('express');
const router = express.Router();
const ctrl = require('../controllers/userController');
const { authenticate, authorize } = require('../middleware/auth');
const { uploadImage } = require('../utils/upload');

router.use(authenticate);
router.get('/', authorize('admin'), ctrl.list);
router.post('/', authorize('admin'), uploadImage().single('photo'), ctrl.create);
router.get('/:id', authorize('admin'), ctrl.get);
router.put('/:id', authorize('admin'), uploadImage().single('photo'), ctrl.update);
router.delete('/:id', authorize('admin'), ctrl.remove);
router.post('/:id/reset-password', authorize('admin'), ctrl.adminResetPassword);
router.post('/me/change-password', ctrl.changePassword);

module.exports = router;
