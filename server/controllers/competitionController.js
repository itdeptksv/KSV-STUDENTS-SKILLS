const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created, paginated } = require('../utils/response');
const audit = require('../utils/audit');

const VALID_TRANSITIONS = {
  draft: ['upcoming', 'cancelled'],
  upcoming: ['open', 'cancelled'],
  open: ['closed', 'cancelled'],
  closed: ['results_out'],
  results_out: [],
  cancelled: [],
};

exports.list = async (req, res, next) => {
  try {
    let comps = await findAll('competitions');
    if (!req.user) comps = comps.filter((c) => ['upcoming', 'open', 'closed', 'results_out'].includes(c.status));
    if (req.query.status) comps = comps.filter((c) => c.status === req.query.status);
    if (req.query.academicYear) comps = comps.filter((c) => c.academicYear === req.query.academicYear);
    comps.sort((a, b) => new Date(b.eventDate || b.createdAt) - new Date(a.eventDate || a.createdAt));
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const start = (page - 1) * limit;
    paginated(res, comps.slice(start, start + limit), { total: comps.length, page, limit, pages: Math.ceil(comps.length / limit) || 1 });
  } catch (err) { next(err); }
};

exports.get = async (req, res, next) => {
  try {
    const comp = await findById('competitions', req.params.id);
    if (!comp) return res.status(404).json({ success: false, message: 'Competition not found' });
    ok(res, comp);
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const comp = await create('competitions', { ...req.body, createdBy: req.user._id });
    created(res, comp);
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const comp = await update('competitions', req.params.id, req.body);
    if (!comp) return res.status(404).json({ success: false, message: 'Competition not found' });
    ok(res, comp);
  } catch (err) { next(err); }
};

exports.updateStatus = async (req, res, next) => {
  try {
    const { status } = req.body;
    const comp = await findById('competitions', req.params.id);
    if (!comp) return res.status(404).json({ success: false, message: 'Competition not found' });
    if (!VALID_TRANSITIONS[comp.status]?.includes(status))
      return res.status(400).json({ success: false, message: `Cannot transition from ${comp.status} to ${status}` });
    const updated = await update('competitions', req.params.id, { status });
    await audit(req.user._id, 'UPDATE_COMPETITION_STATUS', 'Competition', comp._id, { status }, req.ip);
    ok(res, updated);
  } catch (err) { next(err); }
};

exports.register = async (req, res, next) => {
  try {
    const comp = await findById('competitions', req.params.id);
    if (!comp) return res.status(404).json({ success: false, message: 'Competition not found' });
    if (comp.status !== 'open') return res.status(400).json({ success: false, message: 'Registration not open' });
    const { studentId, teamName, teamMembers } = req.body;
    const reg = await create('competitionRegistrations', {
      competition: comp._id, student: studentId, teamName, teamMembers, registeredBy: req.user._id,
    });
    created(res, reg, 'Student registered');
  } catch (err) { next(err); }
};

exports.listRegistrations = async (req, res, next) => {
  try {
    const regs = await findAll('competitionRegistrations', { competition: req.params.id });
    ok(res, regs);
  } catch (err) { next(err); }
};

exports.enterScores = async (req, res, next) => {
  try {
    const { registrationId, scores, remarks } = req.body;
    const reg = await findById('competitionRegistrations', registrationId);
    if (!reg) return res.status(404).json({ success: false, message: 'Registration not found' });
    const totalScore = (scores || []).reduce((sum, s) => sum + (s.score || 0), 0);
    const entry = await create('judgingEntries', {
      competition: reg.competition, registration: reg._id, student: reg.student,
      scores, totalScore, remarks, enteredBy: req.user._id,
    });
    ok(res, entry);
  } catch (err) { next(err); }
};

exports.calculateResults = async (req, res, next) => {
  try {
    const comp = await findById('competitions', req.params.id);
    if (!comp) return res.status(404).json({ success: false, message: 'Competition not found' });
    const entries = await findAll('judgingEntries', { competition: comp._id });
    entries.sort((a, b) => (b.totalScore || 0) - (a.totalScore || 0));
    const prizes = ['1st', '2nd', '3rd'];
    const results = [];
    for (let i = 0; i < entries.length; i++) {
      const result = await create('competitionResults', {
        competition: comp._id, student: entries[i].student,
        rank: i + 1, totalScore: entries[i].totalScore, prize: prizes[i] || 'Participation',
      });
      results.push(result);
    }
    ok(res, results, 'Results calculated');
  } catch (err) { next(err); }
};

exports.getResults = async (req, res, next) => {
  try {
    const comp = await findById('competitions', req.params.id);
    if (!comp) return res.status(404).json({ success: false, message: 'Competition not found' });
    let results = await findAll('competitionResults', { competition: req.params.id });
    const isStaff = req.user && ['admin', 'class_teacher', 'skill_teacher'].includes(req.user.role);
    if (!isStaff) results = results.filter((r) => r.isPublished);
    results.sort((a, b) => (a.rank || 0) - (b.rank || 0));
    ok(res, results);
  } catch (err) { next(err); }
};
