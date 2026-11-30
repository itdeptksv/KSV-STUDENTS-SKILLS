const { findAll, findById, create, update } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');

exports.myNotifications = async (req, res, next) => {
  try {
    let notifs = await findAll('notifications', { recipient: req.user._id });
    if (req.query.unread === 'true') notifs = notifs.filter((n) => !n.isRead);
    notifs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    ok(res, notifs);
  } catch (err) { next(err); }
};

exports.markRead = async (req, res, next) => {
  try {
    const notifs = await findAll('notifications', { recipient: req.user._id, isRead: false });
    await Promise.all(notifs.map((n) => update('notifications', n._id, { isRead: true })));
    ok(res, null, 'Notifications marked as read');
  } catch (err) { next(err); }
};

exports.linkChild = async (req, res, next) => {
  try {
    const { studentId, relation } = req.body;
    const student = await findById('students', studentId);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    const link = await create('parentStudentLinks', { parent: req.user._id, student: studentId, relation });
    created(res, link, 'Child linked');
  } catch (err) { next(err); }
};

exports.adminLinkChild = async (req, res, next) => {
  try {
    const { parentId, studentId, relation } = req.body;
    const link = await create('parentStudentLinks', {
      parent: parentId, student: studentId, relation,
      verifiedBy: req.user._id, isActive: true,
    });
    ok(res, link, 'Link created');
  } catch (err) { next(err); }
};

exports.myChildren = async (req, res, next) => {
  try {
    const links = await findAll('parentStudentLinks', { parent: req.user._id, isActive: true });
    const children = await Promise.all(links.map((l) => findById('students', l.student)));
    ok(res, children.filter(Boolean));
  } catch (err) { next(err); }
};

exports.getSettings = async (req, res, next) => {
  try {
    const settings = await findAll('appSettings');
    const map = {};
    settings.forEach((s) => { map[s.key] = s.value; });
    if (!map.assessment_approval_required) map.assessment_approval_required = true;
    ok(res, map);
  } catch (err) { next(err); }
};

exports.setSetting = async (req, res, next) => {
  try {
    const { key, value, description } = req.body;
    const existing = (await findAll('appSettings', { key }))[0];
    let setting;
    if (existing) {
      setting = await update('appSettings', existing._id, { value, description, updatedBy: req.user._id });
    } else {
      setting = await create('appSettings', { key, value, description, updatedBy: req.user._id });
    }
    ok(res, setting);
  } catch (err) { next(err); }
};
