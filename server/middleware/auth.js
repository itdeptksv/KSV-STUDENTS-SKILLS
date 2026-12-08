const jwt = require('jsonwebtoken');
const { findById } = require('../services/firestoreService');
const DEMO_USERS = require('../config/demoUsers');

const isLocalMode = () => process.env.LOCAL_MODE === 'true';

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      return res.status(401).json({ success: false, message: 'No token provided' });
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    if (isLocalMode()) {
      const demoUser = DEMO_USERS.find((u) => u._id === decoded.id);
      if (!demoUser || !demoUser.isActive) {
        return res.status(401).json({ success: false, message: 'User not found or inactive' });
      }
      req.user = {
        _id: demoUser._id,
        name: demoUser.name,
        email: demoUser.email,
        role: demoUser.role,
        assignedClasses: demoUser.assignedClasses || [],
        assignedSkillAreas: demoUser.assignedSkillAreas || [],
        assignedSubSkills: demoUser.assignedSubSkills || [],
      };
      return next();
    }

    const user = await findById('users', decoded.id);
    if (!user || !user.isActive) {
      return res.status(401).json({ success: false, message: 'User not found or inactive' });
    }
    const { password, refreshTokens, ...safeUser } = user;
    req.user = safeUser;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ success: false, message: 'Token expired', code: 'TOKEN_EXPIRED' });
    }
    return res.status(401).json({ success: false, message: 'Invalid token' });
  }
};

const optionalAuthenticate = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader?.startsWith('Bearer ')) return next();
  try {
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    if (isLocalMode()) {
      const demoUser = DEMO_USERS.find((u) => u._id === decoded.id);
      if (demoUser && demoUser.isActive) {
        req.user = {
          _id: demoUser._id,
          name: demoUser.name,
          email: demoUser.email,
          role: demoUser.role,
          assignedClasses: demoUser.assignedClasses || [],
          assignedSkillAreas: demoUser.assignedSkillAreas || [],
          assignedSubSkills: demoUser.assignedSubSkills || [],
        };
      }
      return next();
    }
    const user = await findById('users', decoded.id);
    if (user && user.isActive) {
      const { password, refreshTokens, ...safeUser } = user;
      req.user = safeUser;
    }
  } catch {
    // Public route: ignore invalid/expired optional token
  }
  next();
};

const authorize = (...roles) => (req, res, next) => {
  if (!req.user) {
    return res.status(401).json({ success: false, message: 'Authentication required' });
  }
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ success: false, message: 'Insufficient permissions' });
  }
  next();
};

const requireClassAccess = (req, res, next) => {
  const { user } = req;
  if (!user) return res.status(401).json({ success: false, message: 'Authentication required' });
  if (user.role === 'admin') return next();
  const classId = req.params.classId || req.body.class || req.query.classId;
  if (!classId) return res.status(400).json({ success: false, message: 'Class ID required' });
  const assigned = (user.assignedClasses || []).map(String);
  if (!assigned.includes(String(classId))) {
    return res.status(403).json({ success: false, message: 'Not assigned to this class' });
  }
  next();
};

const requireSkillAccess = (req, res, next) => {
  const { user } = req;
  if (!user) return res.status(401).json({ success: false, message: 'Authentication required' });
  if (user.role === 'admin') return next();
  const skillId = req.params.skillAreaId || req.body.skillArea || req.query.skillArea;
  if (!skillId) return res.status(400).json({ success: false, message: 'Skill Area ID required' });
  const assigned = (user.assignedSkillAreas || []).map(String);
  if (!assigned.includes(String(skillId))) {
    return res.status(403).json({ success: false, message: 'Not assigned to this skill area' });
  }
  next();
};

module.exports = { authenticate, optionalAuthenticate, authorize, requireClassAccess, requireSkillAccess };
