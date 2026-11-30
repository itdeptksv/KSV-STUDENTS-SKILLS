const { findAll, findById, create, update } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');

exports.list = async (req, res, next) => {
  try {
    let classes = await findAll('classes', { isActive: true });
    classes.sort((a, b) => (a.order || 0) - (b.order || 0));
    ok(res, classes);
  } catch (err) { next(err); }
};

exports.get = async (req, res, next) => {
  try {
    const cls = await findById('classes', req.params.id);
    if (!cls) return res.status(404).json({ success: false, message: 'Class not found' });
    ok(res, cls);
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const cls = await create('classes', { ...req.body, isActive: true, createdBy: req.user._id });
    created(res, cls);
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const cls = await update('classes', req.params.id, req.body);
    if (!cls) return res.status(404).json({ success: false, message: 'Class not found' });
    ok(res, cls);
  } catch (err) { next(err); }
};

exports.addSection = async (req, res, next) => {
  try {
    const cls = await findById('classes', req.params.id);
    if (!cls) return res.status(404).json({ success: false, message: 'Class not found' });
    const sections = [...(cls.sections || []), { _id: `sec_${Date.now()}`, ...req.body }];
    const updated = await update('classes', req.params.id, { sections });
    ok(res, updated);
  } catch (err) { next(err); }
};

exports.updateSection = async (req, res, next) => {
  try {
    const cls = await findById('classes', req.params.id);
    if (!cls) return res.status(404).json({ success: false, message: 'Class not found' });
    const sections = (cls.sections || []).map((s) =>
      s._id === req.params.sectionId ? { ...s, ...req.body } : s
    );
    const updated = await update('classes', req.params.id, { sections });
    ok(res, updated);
  } catch (err) { next(err); }
};
