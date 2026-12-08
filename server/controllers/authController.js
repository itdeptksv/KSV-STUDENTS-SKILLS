const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const { getDb } = require('../config/firebaseAdmin');
const { findOne, findById, create, update } = require('../services/firestoreService');
const DEMO_USERS = require('../config/demoUsers');
const { ok } = require('../utils/response');
const audit = require('../utils/audit');
const { signFileUrl, isValidStoragePath } = require('../services/storageService');

function hydrateSafeUser(user) {
  if (!user) return user;
  if (user.photoStoragePath && isValidStoragePath(user.photoStoragePath)) {
    const signed = signFileUrl(user.photoStoragePath);
    return { ...user, photo: signed, profilePhoto: signed };
  }
  return user;
}

const isLocalMode = () => process.env.LOCAL_MODE === 'true';

const signAccess = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '15m' });

const signRefresh = (id) =>
  jwt.sign({ id }, process.env.JWT_REFRESH_SECRET, { expiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '7d' });

exports.login = async (req, res, next) => {
  try {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!rawEmail || !password)
      return res.status(400).json({ success: false, message: 'Email and password required' });

    const normalizedEmail = rawEmail.toLowerCase();

    if (isLocalMode()) {
      const demo = DEMO_USERS.find((u) => u.email.toLowerCase() === normalizedEmail);
      if (!demo || !demo.isActive || password !== demo.password) {
        return res.status(401).json({ success: false, message: 'Invalid credentials' });
      }
      const accessToken = signAccess(demo._id);
      const refreshToken = signRefresh(demo._id);
      await audit(demo._id, 'LOGIN', 'User', demo._id, null, req.ip);
      return ok(res, {
        accessToken, refreshToken,
        user: { _id: demo._id, name: demo.name, email: demo.email, role: demo.role,
          assignedClasses: demo.assignedClasses || [], assignedSkillAreas: demo.assignedSkillAreas || [],
          assignedSubSkills: demo.assignedSubSkills || [] },
      }, 'Login successful');
    }

    const user = await findOne('users', { email: normalizedEmail });
    if (!user || !user.isActive)
      return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const valid = await bcrypt.compare(password, user.password);
    if (!valid)
      return res.status(401).json({ success: false, message: 'Invalid credentials' });

    const accessToken = signAccess(user._id);
    const refreshToken = signRefresh(user._id);

    const tokens = [...((user.refreshTokens || []).slice(-4)), refreshToken];
    await update('users', user._id, { refreshTokens: tokens, lastLogin: new Date().toISOString() });

    await audit(user._id, 'LOGIN', 'User', user._id, null, req.ip);

    const { password: _p, refreshTokens: _rt, ...safeUser } = user;
    ok(res, { accessToken, refreshToken, user: hydrateSafeUser(safeUser) }, 'Login successful');
  } catch (err) { next(err); }
};

exports.refresh = async (req, res, next) => {
  try {
    const { refreshToken } = req.body;
    if (!refreshToken)
      return res.status(401).json({ success: false, message: 'Refresh token required' });

    let decoded;
    try {
      decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
    } catch {
      return res.status(401).json({ success: false, message: 'Invalid or expired refresh token' });
    }

    if (isLocalMode()) {
      const demo = DEMO_USERS.find((u) => u._id === decoded.id);
      if (!demo || !demo.isActive)
        return res.status(401).json({ success: false, message: 'User not found or inactive' });
      return ok(res, { accessToken: signAccess(demo._id), refreshToken: signRefresh(demo._id) });
    }

    const user = await findById('users', decoded.id);
    if (!user || !user.isActive || !(user.refreshTokens || []).includes(refreshToken))
      return res.status(401).json({ success: false, message: 'Refresh token revoked' });

    const newAccess = signAccess(user._id);
    const newRefresh = signRefresh(user._id);
    const tokens = (user.refreshTokens || []).filter((t) => t !== refreshToken).concat(newRefresh);
    await update('users', user._id, { refreshTokens: tokens });

    ok(res, { accessToken: newAccess, refreshToken: newRefresh });
  } catch (err) { next(err); }
};

exports.logout = async (req, res, next) => {
  try {
    if (isLocalMode()) {
      if (req.user?._id) await audit(req.user._id, 'LOGOUT', 'User', req.user._id, null, req.ip);
      return ok(res, null, 'Logged out');
    }
    const { refreshToken } = req.body;
    const user = await findById('users', req.user._id);
    if (user && refreshToken) {
      const tokens = (user.refreshTokens || []).filter((t) => t !== refreshToken);
      await update('users', user._id, { refreshTokens: tokens });
    }
    await audit(req.user._id, 'LOGOUT', 'User', req.user._id, null, req.ip);
    ok(res, null, 'Logged out');
  } catch (err) { next(err); }
};

exports.me = (req, res) => ok(res, hydrateSafeUser(req.user));

exports.setupAdmin = async (req, res, next) => {
  try {
    if (process.env.ADMIN_SETUP_DISABLED === 'true') {
      return res.status(403).json({ success: false, message: 'Admin setup is disabled' });
    }

    const expectedToken = (process.env.ADMIN_SETUP_TOKEN || '').trim();
    const providedToken = typeof req.body?.setupToken === 'string' ? req.body.setupToken.trim() : '';
    const tokenValid = expectedToken.length > 0
      && providedToken.length === expectedToken.length
      && crypto.timingSafeEqual(Buffer.from(providedToken), Buffer.from(expectedToken));
    if (!tokenValid) {
      return res.status(403).json({ success: false, message: 'Invalid setup token' });
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : '';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ success: false, message: 'Valid name and email are required' });
    }
    if (password.length < 8) {
      return res.status(400).json({ success: false, message: 'Password must be at least 8 characters' });
    }

    const hashedPassword = await bcrypt.hash(password, 12);
    const db = getDb();
    const docId = uuidv4();
    const adminDoc = {
      _id: docId,
      name,
      email,
      password: hashedPassword,
      role: 'admin',
      isActive: true,
      assignedClasses: [],
      assignedSkillAreas: [],
      assignedSubSkills: [],
      refreshTokens: [],
      createdAt: new Date().toISOString(),
    };

    try {
      await db.runTransaction(async (tx) => {
        const usersCol = db.collection('users');
        const [adminSnap, emailSnap] = await Promise.all([
          tx.get(usersCol.where('role', '==', 'admin').limit(1)),
          tx.get(usersCol.where('email', '==', email).limit(1)),
        ]);
        if (!adminSnap.empty) {
          const err = new Error('Admin already exists');
          err.status = 409;
          throw err;
        }
        if (!emailSnap.empty) {
          const err = new Error('Email already exists');
          err.status = 409;
          throw err;
        }
        tx.set(usersCol.doc(docId), adminDoc);
      });
    } catch (txErr) {
      if (txErr?.status === 409) {
        return res.status(409).json({ success: false, message: txErr.message });
      }
      throw txErr;
    }

    await audit(adminDoc._id, 'SETUP_ADMIN', 'User', adminDoc._id, { email: adminDoc.email }, req.ip);
    ok(res, { id: adminDoc._id, name: adminDoc.name, email: adminDoc.email, role: adminDoc.role }, 'Admin created', 201);
  } catch (err) { next(err); }
};
