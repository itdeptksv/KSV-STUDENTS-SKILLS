const bcrypt = require('bcryptjs');
const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created, paginated } = require('../utils/response');
const audit = require('../utils/audit');
const DEMO_USERS = require('../config/demoUsers');

const isLocalMode = () => process.env.LOCAL_MODE === 'true';

exports.list = async (req, res, next) => {
  try {
    let users = isLocalMode() ? DEMO_USERS : await findAll('users');
    if (req.query.role) users = users.filter((u) => u.role === req.query.role);
    if (req.query.search) {
      const q = req.query.search.toLowerCase();
      users = users.filter((u) => (u.name || '').toLowerCase().includes(q));
    }
    users.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const safe = users.map(({ password, refreshTokens, ...u }) => u);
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
    const { password, refreshTokens, ...safe } = user;
    ok(res, safe);
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { name, email, password, role, phone, photo, profilePhoto, assignedClasses, assignedSkillAreas } = req.body;
    if (role === 'admin' && req.user.role !== 'admin')
      return res.status(403).json({ success: false, message: 'Cannot assign admin role' });
    const hashed = await bcrypt.hash(password, 12);
    const user = await create('users', {
      name, email: email.toLowerCase(), password: hashed, role,
      phone: phone || null, isActive: true,
      photo: photo || profilePhoto || null,
      assignedClasses: assignedClasses || [],
      assignedSkillAreas: assignedSkillAreas || [],
    });
    await audit(req.user._id, 'CREATE_USER', 'User', user._id, { role }, req.ip);
    const { password: _p, ...safe } = user;
    created(res, safe, 'User created');
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const { name, email, phone, isActive, photo, profilePhoto, assignedClasses, assignedSkillAreas } = req.body;
    const user = await update('users', req.params.id, {
      name, email: email?.toLowerCase(), phone, isActive,
      ...(photo !== undefined ? { photo } : profilePhoto !== undefined ? { photo: profilePhoto } : {}),
      assignedClasses, assignedSkillAreas,
    });
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
    await audit(req.user._id, 'UPDATE_USER', 'User', user._id, null, req.ip);
    const { password, refreshTokens, ...safe } = user;
    ok(res, safe);
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    if (req.params.id === req.user._id) {
      return res.status(400).json({ success: false, message: 'You cannot delete your own account' });
    }
    const user = await remove('users', req.params.id);
    if (!user) return res.status(404).json({ success: false, message: 'User not found' });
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
