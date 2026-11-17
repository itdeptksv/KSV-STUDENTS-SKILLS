const Submission = require('../models/Submission');
const Student = require('../models/Student');
const { ok, created } = require('../utils/response');

// Authorized users who may manage submissions
const MANAGE_ROLES = ['admin', 'class_teacher', 'skill_teacher'];

const isManageAuthorized = (user) => MANAGE_ROLES.includes(user.role);

// Scope class teachers to their assigned classes
const classTeacherScopeOk = (user, classId) => {
  if (user.role === 'admin' || user.role === 'skill_teacher') return true;
  const assigned = (user.assignedClasses || []).map((c) => c.toString());
  return assigned.includes(classId.toString());
};

// Public: list submissions (used by the Common Page — view only)
exports.list = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.class) filter.class = req.query.class;
    if (req.query.student) filter.student = req.query.student;
    const submissions = await Submission.find(filter)
      .populate('student', 'name admissionNumber photo')
      .populate('class', 'name shortName')
      .populate('submittedBy', 'name role')
      .sort({ createdAt: -1 });
    ok(res, submissions);
  } catch (err) { next(err); }
};

// Public: get a single submission with its uploaded photo
exports.getById = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id)
      .populate('student', 'name admissionNumber photo')
      .populate('class', 'name shortName')
      .populate('submittedBy', 'name role');
    if (!submission)
      return res.status(404).json({ success: false, message: 'Submission not found' });
    ok(res, submission);
  } catch (err) { next(err); }
};

// Authorized upload: Class Teachers, Admins, and Skill Teachers
exports.create = async (req, res, next) => {
  try {
    if (!req.file)
      return res.status(400).json({ success: false, message: 'Work photo is required' });

    const { student, class: classId, section } = req.body;

    const studentDoc = await Student.findById(student);
    if (!studentDoc)
      return res.status(404).json({ success: false, message: 'Student not found' });

    const submission = await Submission.create({
      student,
      class: classId,
      section: section || studentDoc.section || 'A',
      photoFilename: req.file.filename,
      photoOriginalName: req.file.originalname,
      photoPath: req.file.path.replace(/\\/g, '/'), // store forward-slash path for URL use
      submittedBy: req.user._id,
    });

    const populated = await Submission.findById(submission._id)
      .populate('student', 'name admissionNumber photo')
      .populate('class', 'name shortName')
      .populate('submittedBy', 'name role');

    created(res, populated, 'Submission uploaded successfully');
  } catch (err) { next(err); }
};

// Authorized update: Class Teachers, Admins, and Skill Teachers
exports.update = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id);
    if (!submission)
      return res.status(404).json({ success: false, message: 'Submission not found' });

    if (!isManageAuthorized(req.user))
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });

    // Class teachers can only edit submissions for their assigned classes
    if (req.user.role === 'class_teacher' && !classTeacherScopeOk(req.user, submission.class))
      return res.status(403).json({ success: false, message: 'Not assigned to this class' });

    const { student, class: classId, section } = req.body;

    // If student changed, verify it exists
    if (student) {
      const studentDoc = await Student.findById(student);
      if (!studentDoc)
        return res.status(404).json({ success: false, message: 'Student not found' });
    }

    const updateData = {};
    if (student) updateData.student = student;
    if (classId) updateData.class = classId;
    if (section !== undefined) updateData.section = section;

    if (req.file) {
      updateData.photoFilename = req.file.filename;
      updateData.photoOriginalName = req.file.originalname;
      updateData.photoPath = req.file.path.replace(/\\/g, '/');
    }

    const updated = await Submission.findByIdAndUpdate(req.params.id, updateData, {
      new: true,
      runValidators: true,
    })
      .populate('student', 'name admissionNumber photo')
      .populate('class', 'name shortName')
      .populate('submittedBy', 'name role');

    ok(res, updated, 'Submission updated successfully');
  } catch (err) { next(err); }
};

// Authorized delete: Class Teachers, Admins, and Skill Teachers
exports.remove = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id);
    if (!submission)
      return res.status(404).json({ success: false, message: 'Submission not found' });

    if (!isManageAuthorized(req.user))
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });

    // Class teachers can only delete submissions for their assigned classes
    if (req.user.role === 'class_teacher' && !classTeacherScopeOk(req.user, submission.class))
      return res.status(403).json({ success: false, message: 'Not assigned to this class' });

    await Submission.findByIdAndDelete(req.params.id);
    ok(res, null, 'Submission deleted successfully');
  } catch (err) { next(err); }
};
