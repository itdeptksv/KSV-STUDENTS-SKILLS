const { findAll, findById, create, update } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');

exports.listYears = async (req, res, next) => {
  try {
    const years = await findAll('academicYears');
    years.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
    ok(res, years);
  } catch (err) { next(err); }
};

exports.createYear = async (req, res, next) => {
  try {
    const year = await create('academicYears', { ...req.body, createdBy: req.user._id });
    created(res, year);
  } catch (err) { next(err); }
};

exports.updateYear = async (req, res, next) => {
  try {
    const year = await update('academicYears', req.params.id, req.body);
    if (!year) return res.status(404).json({ success: false, message: 'Academic year not found' });
    ok(res, year);
  } catch (err) { next(err); }
};

exports.setCurrentYear = async (req, res, next) => {
  try {
    const years = await findAll('academicYears');
    await Promise.all(years.map((y) => update('academicYears', y._id, { isCurrent: y._id === req.params.id })));
    const year = await findById('academicYears', req.params.id);
    if (!year) return res.status(404).json({ success: false, message: 'Academic year not found' });
    ok(res, year, 'Current year set');
  } catch (err) { next(err); }
};

exports.listTerms = async (req, res, next) => {
  try {
    let terms = await findAll('academicTerms');
    if (req.query.academicYear) terms = terms.filter((t) => t.academicYear === req.query.academicYear);
    terms.sort((a, b) => (a.termNumber || 0) - (b.termNumber || 0));
    ok(res, terms);
  } catch (err) { next(err); }
};

exports.createTerm = async (req, res, next) => {
  try {
    const term = await create('academicTerms', { ...req.body, isLocked: false, createdBy: req.user._id });
    created(res, term);
  } catch (err) { next(err); }
};

exports.updateTerm = async (req, res, next) => {
  try {
    const term = await update('academicTerms', req.params.id, req.body);
    if (!term) return res.status(404).json({ success: false, message: 'Term not found' });
    ok(res, term);
  } catch (err) { next(err); }
};

exports.lockTerm = async (req, res, next) => {
  try {
    const term = await update('academicTerms', req.params.id, {
      isLocked: true, lockedBy: req.user._id, lockedAt: new Date().toISOString(),
    });
    if (!term) return res.status(404).json({ success: false, message: 'Term not found' });
    ok(res, term, 'Term locked');
  } catch (err) { next(err); }
};

exports.unlockTerm = async (req, res, next) => {
  try {
    const term = await update('academicTerms', req.params.id, {
      isLocked: false, lockedBy: null, lockedAt: null,
    });
    if (!term) return res.status(404).json({ success: false, message: 'Term not found' });
    ok(res, term, 'Term unlocked');
  } catch (err) { next(err); }
};
