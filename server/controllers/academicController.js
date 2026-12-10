const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');

// Firestore docs may carry isCurrent as a boolean or, from older/seeded
// records, as the string 'true'. Treat only true/'true' as current so a
// stored 'false' string is never mistaken for the current year.
const isCurrentYear = (year) => !!year && (year.isCurrent === true || year.isCurrent === 'true');
const toBoolean = (value) => value === true || value === 'true';
const normalizeYear = (year) => (year ? { ...year, isCurrent: isCurrentYear(year) } : year);

const clearCurrentYears = async (exceptId) => {
  const years = await findAll('academicYears');
  await Promise.all(
    years
      .filter((y) => String(y._id) !== String(exceptId) && isCurrentYear(y))
      .map((y) => update('academicYears', y._id, { isCurrent: false })),
  );
};

exports.listYears = async (req, res, next) => {
  try {
    const years = await findAll('academicYears');
    years.sort((a, b) => new Date(b.startDate) - new Date(a.startDate));
    ok(res, years.map(normalizeYear));
  } catch (err) { next(err); }
};

exports.createYear = async (req, res, next) => {
  try {
    const { isCurrent, ...rest } = req.body || {};
    const makeCurrent = toBoolean(isCurrent);
    // Keep a single current year: clear the previous one before creating.
    if (makeCurrent) await clearCurrentYears(null);
    const year = await create('academicYears', { ...rest, isCurrent: makeCurrent, createdBy: req.user._id });
    created(res, normalizeYear(year));
  } catch (err) { next(err); }
};

exports.updateYear = async (req, res, next) => {
  try {
    const existing = await findById('academicYears', req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Academic year not found' });
    const payload = { ...req.body };
    if ('isCurrent' in payload) {
      payload.isCurrent = toBoolean(payload.isCurrent);
      if (payload.isCurrent) await clearCurrentYears(req.params.id);
    }
    const year = await update('academicYears', req.params.id, payload);
    if (!year) return res.status(404).json({ success: false, message: 'Academic year not found' });
    ok(res, normalizeYear(year));
  } catch (err) { next(err); }
};

exports.deleteYear = async (req, res, next) => {
  try {
    const year = await findById('academicYears', req.params.id);
    if (!year) return res.status(404).json({ success: false, message: 'Academic year not found' });

    // A blocked delete of the current year is a client/state conflict,
    // not a missing resource: return 400 (the deployed build returned
    // 404 here, which surfaced as "DELETE ... 404 (Not Found)").
    if (isCurrentYear(year)) {
      return res.status(400).json({ success: false, message: 'Cannot delete the current academic year. Set another year as current first.' });
    }

    // Terms may reference the year by id string or as a populated object.
    const allTerms = await findAll('academicTerms');
    const terms = (allTerms || []).filter((t) => {
      const ref = t.academicYear && typeof t.academicYear === 'object' ? t.academicYear._id : t.academicYear;
      return String(ref) === String(req.params.id);
    });
    if (terms.length) {
      return res.status(400).json({ success: false, message: `Cannot delete academic year "${year.label}": ${terms.length} term(s) exist.` });
    }

    await remove('academicYears', req.params.id);
    ok(res, null, 'Academic year deleted successfully');
  } catch (err) { next(err); }
};

exports.setCurrentYear = async (req, res, next) => {
  try {
    // Verify the target exists BEFORE clearing every current flag,
    // otherwise a bad id would leave the system with no current year.
    const target = await findById('academicYears', req.params.id);
    if (!target) return res.status(404).json({ success: false, message: 'Academic year not found' });
    const years = await findAll('academicYears');
    await Promise.all(years.map((y) => update('academicYears', y._id, { isCurrent: String(y._id) === String(req.params.id) })));
    const year = await findById('academicYears', req.params.id);
    ok(res, normalizeYear(year), 'Current year set');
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
