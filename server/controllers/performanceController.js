const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');
const { hydrateFileUrls, deleteFile, isValidStoragePath } = require('../services/storageService');

function hydrateRecord(rec) {
  if (!rec) return rec;
  const out = { ...rec };
  for (const key of ['photos', 'supportingFiles', 'attachments']) {
    if (Array.isArray(out[key])) {
      out[key] = out[key].map(hydrateFileUrls);
    }
  }
  return out;
}

function collectStoragePaths(rec) {
  const paths = new Set();
  for (const key of ['photos', 'supportingFiles', 'attachments']) {
    if (Array.isArray(rec?.[key])) {
      for (const item of rec[key]) {
        const p = item?.storagePath || item?.filePath;
        if (p && isValidStoragePath(p)) paths.add(p);
      }
    }
  }
  return Array.from(paths);
}

function createPerformanceController(collection) {
  return {
    list: async (req, res, next) => {
      try {
        let list = await findAll(collection);
        for (const field of ['student', 'class', 'skillArea', 'subSkill']) {
          if (req.query[field]) list = list.filter((r) => r[field] === req.query[field]);
        }
        list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
        ok(res, list.map(hydrateRecord));
      } catch (err) { next(err); }
    },

    get: async (req, res, next) => {
      try {
        const rec = await findById(collection, req.params.id);
        if (!rec) return res.status(404).json({ success: false, message: 'Record not found' });
        ok(res, hydrateRecord(rec));
      } catch (err) { next(err); }
    },

    create: async (req, res, next) => {
      try {
        const rec = await create(collection, { ...req.body, createdBy: req.user._id });
        created(res, hydrateRecord(rec));
      } catch (err) { next(err); }
    },

    update: async (req, res, next) => {
      try {
        const existing = await findById(collection, req.params.id);
        if (!existing) return res.status(404).json({ success: false, message: 'Record not found' });
        const updated = await update(collection, req.params.id, { ...req.body, updatedBy: req.user._id });
        const oldPaths = collectStoragePaths(existing);
        const newPaths = new Set(collectStoragePaths(updated));
        for (const p of oldPaths) {
          if (!newPaths.has(p)) await deleteFile(p);
        }
        ok(res, hydrateRecord(updated));
      } catch (err) { next(err); }
    },

    remove: async (req, res, next) => {
      try {
        const existing = await remove(collection, req.params.id);
        if (!existing) return res.status(404).json({ success: false, message: 'Record not found' });
        for (const p of collectStoragePaths(existing)) {
          await deleteFile(p);
        }
        ok(res, null, 'Record deleted');
      } catch (err) { next(err); }
    },
  };
}

module.exports = createPerformanceController;
