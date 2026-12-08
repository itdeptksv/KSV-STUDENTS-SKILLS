const { findAll, findById, create, update } = require('../services/firestoreService');
const { ok, created, paginated } = require('../utils/response');
const audit = require('../utils/audit');
const { hydrateFileUrls } = require('../services/storageService');

function hydrateAssessment(a) {
  if (!a || !Array.isArray(a.evidence)) return a;
  return { ...a, evidence: a.evidence.map(hydrateFileUrls) };
}

exports.list = async (req, res, next) => {
  try {
    let list = await findAll('assessments');

    if (req.user.role === 'class_teacher') {
      const assigned = (req.user.assignedClasses || []).map(String);
      list = list.filter((a) => assigned.includes(String(a.class)));
    } else if (req.user.role === 'skill_teacher') {
      const assigned = (req.user.assignedSkillAreas || []).map(String);
      list = list.filter((a) => assigned.includes(String(a.skillArea)));
    }

    if (req.query.student) list = list.filter((a) => a.student === req.query.student);
    if (req.query.class) list = list.filter((a) => a.class === req.query.class);
    if (req.query.skillArea) list = list.filter((a) => a.skillArea === req.query.skillArea);
    if (req.query.subSkill) list = list.filter((a) => a.subSkill === req.query.subSkill);
    if (req.query.term) list = list.filter((a) => a.term === req.query.term);
    if (req.query.academicYear) list = list.filter((a) => a.academicYear === req.query.academicYear);
    if (req.query.status) list = list.filter((a) => a.status === req.query.status);

    list.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const start = (page - 1) * limit;
    paginated(res, list.slice(start, start + limit).map(hydrateAssessment), { total: list.length, page, limit, pages: Math.ceil(list.length / limit) || 1 });
  } catch (err) { next(err); }
};

exports.get = async (req, res, next) => {
  try {
    const a = await findById('assessments', req.params.id);
    if (!a) return res.status(404).json({ success: false, message: 'Assessment not found' });
    ok(res, hydrateAssessment(a));
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    if (req.user.role === 'class_teacher') {
      const assigned = (req.user.assignedClasses || []).map(String);
      if (!assigned.includes(String(req.body.class)))
        return res.status(403).json({ success: false, message: 'Not assigned to this class' });
    }
    const assessment = await create('assessments', { ...req.body, status: 'draft', createdBy: req.user._id });
    await audit(req.user._id, 'CREATE_ASSESSMENT', 'Assessment', assessment._id, null, req.ip);
    created(res, assessment);
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const existing = await findById('assessments', req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Assessment not found' });
    if (existing.status === 'approved')
      return res.status(403).json({ success: false, message: 'Cannot edit approved assessment' });
    const updated = await update('assessments', req.params.id, { ...req.body, updatedBy: req.user._id });
    ok(res, updated);
  } catch (err) { next(err); }
};

exports.submit = async (req, res, next) => {
  try {
    const a = await findById('assessments', req.params.id);
    if (!a) return res.status(404).json({ success: false, message: 'Assessment not found' });
    if (a.status !== 'draft') return res.status(400).json({ success: false, message: 'Only drafts can be submitted' });
    const updated = await update('assessments', req.params.id, { status: 'submitted', updatedBy: req.user._id });
    ok(res, updated, 'Assessment submitted for review');
  } catch (err) { next(err); }
};

exports.approve = async (req, res, next) => {
  try {
    const a = await findById('assessments', req.params.id);
    if (!a) return res.status(404).json({ success: false, message: 'Assessment not found' });
    if (a.status !== 'submitted') return res.status(400).json({ success: false, message: 'Only submitted assessments can be approved' });
    const updated = await update('assessments', req.params.id, {
      status: 'approved', reviewedBy: req.user._id,
      reviewedAt: new Date().toISOString(), reviewNote: req.body.note || '',
    });
    await audit(req.user._id, 'APPROVE_ASSESSMENT', 'Assessment', a._id, null, req.ip);
    ok(res, updated, 'Assessment approved');
  } catch (err) { next(err); }
};

exports.reject = async (req, res, next) => {
  try {
    const a = await findById('assessments', req.params.id);
    if (!a) return res.status(404).json({ success: false, message: 'Assessment not found' });
    const updated = await update('assessments', req.params.id, {
      status: 'rejected', reviewedBy: req.user._id,
      reviewedAt: new Date().toISOString(), reviewNote: req.body.note || '',
    });
    ok(res, updated, 'Assessment rejected');
  } catch (err) { next(err); }
};

exports.bulkCreate = async (req, res, next) => {
  try {
    const { assessments } = req.body;
    if (!Array.isArray(assessments) || !assessments.length)
      return res.status(400).json({ success: false, message: 'assessments array required' });
    const results = { created: 0, errors: [] };
    for (const a of assessments) {
      try {
        await create('assessments', { ...a, createdBy: req.user._id, status: 'draft' });
        results.created++;
      } catch (e) {
        results.errors.push({ student: a.student, message: e.message });
      }
    }
    ok(res, results, 'Bulk assessment complete');
  } catch (err) { next(err); }
};

exports.importExcel = async (req, res, next) => {
  try {
    ok(res, { created: 0, errors: [] }, 'Import not yet implemented');
  } catch (err) { next(err); }
};

exports.notAssessed = async (req, res, next) => {
  try {
    const { classId, termId } = req.query;
    if (!classId || !termId) return res.status(400).json({ success: false, message: 'classId and termId required' });
    const [students, assessed] = await Promise.all([
      findAll('students', { class: classId, isActive: true }),
      findAll('assessments', { class: classId, term: termId }),
    ]);
    const assessedIds = new Set(assessed.map((a) => a.student));
    ok(res, students.filter((s) => !assessedIds.has(s._id)));
  } catch (err) { next(err); }
};
