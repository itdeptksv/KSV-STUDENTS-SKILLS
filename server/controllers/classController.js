const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');

exports.list = async (req, res, next) => {
  try {
    const filters = {};
    if (req.query.includeInactive !== 'true') filters.isActive = true;
    let classes = await findAll('classes', filters);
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

exports.remove = async (req, res, next) => {
  try {
    const cls = await findById('classes', req.params.id);
    if (!cls) return res.status(404).json({ success: false, message: 'Class not found' });

    const students = await findAll('students', { class: req.params.id });
    if (students && students.length) {
      return res.status(400).json({ success: false, message: `Cannot delete class "${cls.name}": ${students.length} student(s) are enrolled.` });
    }
    const assessments = await findAll('skillAssessments', { class: req.params.id });
    if (assessments && assessments.length) {
      return res.status(400).json({ success: false, message: `Cannot delete class "${cls.name}": ${assessments.length} assessment record(s) exist.` });
    }

    await remove('classes', req.params.id);
    ok(res, null, 'Class deleted successfully');
  } catch (err) { next(err); }
};
