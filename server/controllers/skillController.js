const { findAll, findById, create, update, remove, countDocs } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');

const DISPLAY_ORDER = [
  'Atal Tinkering Lab (ATL)', 'Academic', 'Language Skills', 'Sports',
  'Extracurricular', 'Creative', 'Digital', 'Thinking',
  'Social and Emotional', 'Life Skills', 'Health', 'Values', 'Vocational',
];

const normName = (n) => String(n || '').replace(/\s+/g, ' ').replace(/\s*\(\s*/g, ' (').replace(/\s*\)/g, ')').trim().toLowerCase();

exports.listAreas = async (req, res, next) => {
  try {
    let areas = await findAll('skillAreas');
    if (req.query.active !== 'false') areas = areas.filter((a) => a.isActive !== false);
    if (req.user?.role === 'skill_teacher' && !req.query.all) {
      const assigned = req.user.assignedSkillAreas || [];
      areas = areas.filter((a) => assigned.includes(a._id));
    }
    areas.sort((a, b) => {
      const ai = DISPLAY_ORDER.findIndex((n) => normName(n) === normName(a.name));
      const bi = DISPLAY_ORDER.findIndex((n) => normName(n) === normName(b.name));
      return (ai === -1 ? DISPLAY_ORDER.length : ai) - (bi === -1 ? DISPLAY_ORDER.length : bi);
    });
    ok(res, areas);
  } catch (err) { next(err); }
};

exports.createArea = async (req, res, next) => {
  try {
    const area = await create('skillAreas', { ...req.body, isActive: true, createdBy: req.user._id });
    created(res, area);
  } catch (err) { next(err); }
};

exports.updateArea = async (req, res, next) => {
  try {
    const area = await update('skillAreas', req.params.id, req.body);
    if (!area) return res.status(404).json({ success: false, message: 'Skill area not found' });
    ok(res, area);
  } catch (err) { next(err); }
};

exports.deleteArea = async (req, res, next) => {
  try {
    const area = await findById('skillAreas', req.params.id);
    if (!area) return res.status(404).json({ success: false, message: 'Skill area not found' });
    const subCount = await countDocs('subSkills', { skillArea: req.params.id });
    // Cascade: remove the area's sub-skills so the area can be deleted.
    if (subCount > 0) {
      const subs = await findAll('subSkills', { skillArea: req.params.id });
      await Promise.all(subs.map((s) => remove('subSkills', s._id)));
    }
    await remove('skillAreas', req.params.id);
    ok(res, null, subCount > 0
      ? `Skill area and ${subCount} sub-skill(s) deleted`
      : 'Skill area deleted successfully');
  } catch (err) { next(err); }
};

exports.listSubSkills = async (req, res, next) => {
  try {
    let subs = await findAll('subSkills');
    if (req.query.skillArea) subs = subs.filter((s) => s.skillArea === req.query.skillArea);
    if (req.query.active !== 'false') subs = subs.filter((s) => s.isActive !== false);
    if (req.user?.role === 'skill_teacher' && !req.query.all) {
      const assigned = req.user.assignedSkillAreas || [];
      subs = subs.filter((s) => assigned.includes(s.skillArea));
    }
    subs.sort((a, b) => (a.order || 0) - (b.order || 0));
    ok(res, subs);
  } catch (err) { next(err); }
};

exports.createSubSkill = async (req, res, next) => {
  try {
    const sub = await create('subSkills', { ...req.body, isActive: true, createdBy: req.user._id });
    created(res, sub);
  } catch (err) { next(err); }
};

exports.updateSubSkill = async (req, res, next) => {
  try {
    const sub = await update('subSkills', req.params.id, req.body);
    if (!sub) return res.status(404).json({ success: false, message: 'Sub-skill not found' });
    ok(res, sub);
  } catch (err) { next(err); }
};

exports.deleteSubSkill = async (req, res, next) => {
  try {
    const sub = await remove('subSkills', req.params.id);
    if (!sub) return res.status(404).json({ success: false, message: 'Sub-skill not found' });
    ok(res, null, 'Sub-skill deleted successfully');
  } catch (err) { next(err); }
};
