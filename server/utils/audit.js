const { create } = require('../services/firestoreService');

const audit = async (userId, action, resource, resourceId, details, ip) => {
  try {
    await create('auditLogs', {
      user: userId,
      action,
      resource,
      resourceId: resourceId?.toString?.() || resourceId,
      details: details || null,
      ip: ip || null,
    });
  } catch (e) {
    console.error('Audit log error:', e.message);
  }
};

module.exports = audit;
