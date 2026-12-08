const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created, paginated } = require('../utils/response');
const audit = require('../utils/audit');
const DEMO_USERS = require('../config/demoUsers');
const {
  uploadBuffer,
  deleteFile,
  signFileUrl,
  isValidStoragePath,
  sanitizeSegment,
} = require('../services/storageService');

const isLocalMode = () => process.env.LOCAL_MODE === 'true';

function hydrateUser(user) {
  if (!user) return user;
  const { password, refreshTokens, ...safe } = user;
  if (safe.photoStoragePath && isValidStoragePath(safe.photoStoragePath)) {
    const signed = signFileUrl(safe.photoStoragePath);
    safe.photo = signed;
    safe.profilePhoto = signed;
  }
  return safe;
}

exports.list = async (req, res, next) => {
  try {
    let users = isLocalMode() ? DEMO_USERS : await findAll('users');
    if (req.query.role) users = users.filter((u) => u.role === req.query.role);
    if (req.query.search) {
      const q = req.query.search.toLowerCase();
      users = users.filter((u) => (u.name || '').toLowerCase().includes(q));
    }
    users.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const safe = users.map(hydrateUser);
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 50;
    const start = (page - 1) * limit;
    paginated(res, safe.slice(start, start + limit), { total: safe.length, page, limit, pages: Math.ceil(safe.length / limit) || 1 });
  } catch (err) { next(err); }
};

exports.get = async (req, res, next) => {
  try {
    const user = await findById('users', req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    ok(res, hydrateUser(user));
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { name, email, password, role, phone, photo, profilePhoto, photoStoragePath, photoMeta, assignedClasses, assignedSkillAreas } = req.body;
    if (role === 'admin' && req.user.role !== 'admin')
      return res.status(403).json({ success: false, message: 'Cannot assign admin role' });
    const hashed = await bcrypt.hash(password, 12);
    const userId = uuidv4();

    let resolvedPhoto = photo || profilePhoto || null;
    let resolvedStoragePath = photoStoragePath || null;
    let resolvedMeta = photoMeta || null;

    if (req.file) {
      const meta = await uploadBuffer({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        folder: `staff/${sanitizeSegment(userId)}`,
        module: 'staff',
        recordId: userId,
        uploadedBy: req.user._id,
      });
      resolvedPhoto = meta.url;
      resolvedStoragePath = meta.storagePath;
      resolvedMeta = meta;
    }

    const user = await create('users', {
      name, email: email.toLowerCase(), password: hashed, role,
      phone: phone || null, isActive: true,
      photo: resolvedPhoto,
      ...(resolvedStoragePath ? { photoStoragePath: resolvedStoragePath } : {}),
      ...(resolvedMeta ? { photoMeta: resolvedMeta } : {}),
      assignedClasses: assignedClasses || [],
      assignedSkillAreas: assignedSkillAreas || [],
    }, userId);
    await audit(req.user._id, 'CREATE_USER', 'User', user._id, { role }, req.ip);
    created(res, hydrateUser(user), 'User created');
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const existing = await findById('users', req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'User not found' });

    const { name, email, phone, isActive, photo, profilePhoto, photoStoragePath, photoMeta, assignedClasses, assignedSkillAreas } = req.body;
    const updateData = {
      name, email: email?.toLowerCase(), phone, isActive,
      assignedClasses, assignedSkillAreas,
    };

    let oldPhotoToDelete = null;
    if (req.file) {
      const meta = await uploadBuffer({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        folder: `staff/${sanitizeSegment(req.params.id)}`,
        module: 'staff',
        recordId: req.params.id,
        uploadedBy: req.user._id,
      });
      if (existing.photoStoragePath && isValidStoragePath(existing.photoStoragePath)) {
        oldPhotoToDelete = existing.photoStoragePath;
      }
      updateData.photo = meta.url;
      updateData.photoStoragePath = meta.storagePath;
      updateData.photoMeta = meta;
    } else if (photoStoragePath !== undefined) {
      if (existing.photoStoragePath && existing.photoStoragePath !== photoStoragePath && isValidStoragePath(existing.photoStoragePath)) {
        oldPhotoToDelete = existing.photoStoragePath;
      }
      updateData.photoStoragePath = photoStoragePath;
      updateData.photo = photoStoragePath ? signFileUrl(photoStoragePath) : '';
      if (photoMeta !== undefined) updateData.photoMeta = photoMeta;
    } else if (photo !== undefined || profilePhoto !== undefined) {
      const nextPhoto = photo !== undefined ? photo : profilePhoto;
      updateData.photo = nextPhoto;
      if (nextPhoto === '' && existing.photoStoragePath && isValidStoragePath(existing.photoStoragePath)) {
        oldPhotoToDelete = existing.photoStoragePath;
        updateData.photoStoragePath = '';
        updateData.photoMeta = null;
      }
    }

    const user = await update('users', req.params.id, updateData);
    if (oldPhotoToDelete) await deleteFile(oldPhotoToDelete);
    await audit(req.user._id, 'UPDATE_USER', 'User', user._id, null, req.ip);
    ok(res, hydrateUser(user));
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account' });
    }
    const user = await remove('users', req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    if (user.photoStoragePath && isValidStoragePath(user.photoStoragePath)) {
      await deleteFile(user.photoStoragePath);
    }
    await audit(req.user._id, 'DELETE_USER', 'User', user._id, null, req.ip);
    ok(res, null, 'User permanently deleted');
  } catch (err) { next(err); }
};

exports.changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;
    const user = await findById('users', req.user._id);
    const valid = await bcrypt.compare(currentPassword, user.password);
    if (!valid) return res.status(400).json({ success: false, message: 'Current password incorrect' });
    const hashed = await bcrypt.hash(newPassword, 12);
    await update('users', user._id, { password: hashed });
    ok(res, null, 'Password changed');
  } catch (err) { next(err); }
};

exports.adminResetPassword = async (req, res, next) => {
  try {
    const { newPassword } = req.body;
    const user = await findById('users', req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    const hashed = await bcrypt.hash(newPassword, 12);
    await update('users', user._id, { password: hashed });
    await audit(req.user._id, 'RESET_PASSWORD', 'User', user._id, null, req.ip);
    ok(res, null, 'Password reset');
  } catch (err) { next(err); }
};
