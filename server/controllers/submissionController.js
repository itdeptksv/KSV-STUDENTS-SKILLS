const crypto = require('crypto');
const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');

const MANAGE_ROLES = ['admin', 'class_teacher', 'skill_teacher'];
const isManageAuthorized = (user) => MANAGE_ROLES.includes(user.role);
const classTeacherScopeOk = (user, classId) => {
  if (user.role === 'admin' || user.role === 'skill_teacher') return true;
  if (!classId) return false;
  return (user.assignedClasses || []).map(String).includes(String(classId));
};

exports.list = async (req, res, next) => {
  try {
    let submissions = await findAll('submissions');
    if (req.query.class) submissions = submissions.filter((s) => s.class === req.query.class);
    if (req.query.student) submissions = submissions.filter((s) => s.student === req.query.student);
    if (req.query.academicYear) submissions = submissions.filter((s) => s.academicYear === req.query.academicYear);
    if (req.query.month) submissions = submissions.filter((s) => Number(s.month) === Number(req.query.month));
    if (req.user?.role === 'class_teacher') {
      const assigned = (req.user.assignedClasses || []).map(String);
      submissions = submissions.filter((s) => !s.class || assigned.includes(String(s.class)));
    }
    submissions.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    ok(res, submissions);
  } catch (err) { next(err); }
};

exports.getById = async (req, res, next) => {
  try {
    const submission = await findById('submissions', req.params.id);
    if (!submission) return res.status(404).json({ success: false, message: 'Submission not found' });
    ok(res, submission);
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { student, class: classId, section } = req.body;
    const studentDoc = await findById('students', student);
    if (!studentDoc) return res.status(404).json({ success: false, message: 'Student not found' });
    const submission = await create('submissions', {
      student, class: classId, section: section || studentDoc.section || 'A',
      submittedBy: req.user._id,
    });
    created(res, submission, 'Submission uploaded successfully');
  } catch (err) { next(err); }
};

exports.createBatch = async (req, res, next) => {
  try {
    const academicYearId = req.body.academicYear;
    const month = Number(req.body.month);
    if (!academicYearId || !Number.isInteger(month) || month < 1 || month > 12)
      return res.status(400).json({ success: false, message: 'A valid academic year and month are required' });

    const academicYear = await findById('academicYears', academicYearId);
    if (!academicYear) return res.status(404).json({ success: false, message: 'Academic year not found' });

    let batchId = req.body.batchId;
    if (batchId) {
      if (req.user.role !== 'admin')
        return res.status(403).json({ success: false, message: 'Only Admins can update an existing upload batch' });
      const existing = await findAll('submissions', { batchId, academicYear: academicYearId });
      if (!existing.length)
        return res.status(404).json({ success: false, message: 'Upload batch not found for the selected year and month' });
    } else {
      batchId = `batch_${crypto.randomBytes(16).toString('hex')}`;
    }

    let assignments;
    try { assignments = JSON.parse(req.body.assignments || '[]'); }
    catch { return res.status(400).json({ success: false, message: 'File assignments must be valid JSON' }); }

    const files = req.files || [];
    if (!files.length) return res.status(400).json({ success: false, message: 'At least one file is required' });

    const unassigned = assignments.length === 0;
    if (!unassigned && assignments.length !== files.length)
      return res.status(400).json({ success: false, message: 'Every file must have a student and class assignment' });

    const records = [];
    if (unassigned) {
      for (const file of files) {
        records.push({ academicYear: academicYearId, month, batchId,
          files: [{ fileName: file.filename, originalName: file.originalname, mimeType: file.mimetype, fileSize: file.size }],
          submittedBy: req.user._id });
      }
    } else {
      const assignedIndexes = new Set();
      for (const assignment of assignments) {
        const fileIndex = Number(assignment.fileIndex);
        if (!Number.isInteger(fileIndex) || assignedIndexes.has(fileIndex))
          return res.status(400).json({ success: false, message: 'File assignments are invalid' });
        assignedIndexes.add(fileIndex);
        if (!classTeacherScopeOk(req.user, assignment.class))
          return res.status(403).json({ success: false, message: 'Not assigned to one or more selected classes' });
        const studentDoc = await findById('students', assignment.student);
        if (!studentDoc) return res.status(404).json({ success: false, message: 'A selected student was not found' });
        const file = files[fileIndex];
        records.push({
          student: studentDoc._id, class: studentDoc.class, section: studentDoc.section,
          academicYear: academicYearId, month, batchId,
          files: [{ fileName: file.filename, originalName: file.originalname, mimeType: file.mimetype, fileSize: file.size }],
          submittedBy: req.user._id,
        });
      }
    }

    const created_records = await Promise.all(records.map((r) => create('submissions', r)));
    created(res, created_records, 'Monthly student work uploaded successfully');
  } catch (err) { next(err); }
};

exports.removeBatch = async (req, res, next) => {
  try {
    if (req.user.role !== 'admin')
      return res.status(403).json({ success: false, message: 'Only Admins can delete upload batches' });
    const { batchId } = req.params;
    const submissions = await findAll('submissions', { batchId });
    if (!submissions.length)
      return res.status(404).json({ success: false, message: 'Upload batch not found' });
    await Promise.all(submissions.map((s) => remove('submissions', s._id)));
    ok(res, null, 'Monthly upload batch deleted successfully');
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const submission = await findById('submissions', req.params.id);
    if (!submission) return res.status(404).json({ success: false, message: 'Submission not found' });
    if (!isManageAuthorized(req.user))
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });
    if (req.user.role === 'class_teacher' && !classTeacherScopeOk(req.user, submission.class))
      return res.status(403).json({ success: false, message: 'Not assigned to this class' });
    const updated = await update('submissions', req.params.id, req.body);
    ok(res, updated, 'Submission updated successfully');
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    const submission = await findById('submissions', req.params.id);
    if (!submission) return res.status(404).json({ success: false, message: 'Submission not found' });
    if (!isManageAuthorized(req.user))
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });
    if (req.user.role === 'class_teacher' && !classTeacherScopeOk(req.user, submission.class))
      return res.status(403).json({ success: false, message: 'Not assigned to this class' });
    await remove('submissions', req.params.id);
    ok(res, null, 'Submission deleted successfully');
  } catch (err) { next(err); }
};

// Replace a single file inside a submission, keeping the same submission,
// month and batch (no new submission/batch is created).
exports.replaceFile = async (req, res, next) => {
  try {
    const submission = await findById('submissions', req.params.id);
    if (!submission) return res.status(404).json({ success: false, message: 'Submission not found' });
    if (!isManageAuthorized(req.user))
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });
    if (req.user.role === 'class_teacher' && !classTeacherScopeOk(req.user, submission.class))
      return res.status(403).json({ success: false, message: 'Not assigned to this class' });

    const files = submission.files || [];
    const fileIndex = files.findIndex(
      (f) => f.id === req.params.fileId || f.fileName === req.params.fileId
    );
    if (fileIndex === -1) return res.status(404).json({ success: false, message: 'File not found' });

    const file = (req.files || [])[0];
    if (!file) return res.status(400).json({ success: false, message: 'A replacement file is required' });

    const newFile = {
      fileName: file.filename,
      originalName: file.originalname,
      mimeType: file.mimetype,
      fileSize: file.size,
    };
    const newFiles = files.slice();
    newFiles[fileIndex] = newFile;
    const updated = await update('submissions', req.params.id, { files: newFiles });
    ok(res, updated, 'File replaced');
  } catch (err) { next(err); }
};

// Delete a single file from a submission. Removes the submission only when its
// last file is removed; other files and batches are untouched.
exports.removeFile = async (req, res, next) => {
  try {
    const submission = await findById('submissions', req.params.id);
    if (!submission) return res.status(404).json({ success: false, message: 'Submission not found' });
    if (!isManageAuthorized(req.user))
      return res.status(403).json({ success: false, message: 'Insufficient permissions' });
    if (req.user.role === 'class_teacher' && !classTeacherScopeOk(req.user, submission.class))
      return res.status(403).json({ success: false, message: 'Not assigned to this class' });

    const files = submission.files || [];
    const fileIndex = files.findIndex(
      (f) => f.id === req.params.fileId || f.fileName === req.params.fileId
    );
    if (fileIndex === -1) return res.status(404).json({ success: false, message: 'File not found' });

    const newFiles = files.filter((_, i) => i !== fileIndex);
    if (newFiles.length === 0) {
      await remove('submissions', req.params.id);
      return ok(res, null, 'File deleted');
    }
    const updated = await update('submissions', req.params.id, { files: newFiles });
    ok(res, updated, 'File deleted');
  } catch (err) { next(err); }
};
