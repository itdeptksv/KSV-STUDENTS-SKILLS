const crypto = require('crypto');
const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created } = require('../utils/response');
const {
  uploadBuffer,
  deleteFile,
  hydrateFileUrls,
  isValidStoragePath,
  sanitizeSegment,
} = require('../services/storageService');

const MANAGE_ROLES = ['admin', 'class_teacher', 'skill_teacher'];
const isManageAuthorized = (user) => MANAGE_ROLES.includes(user.role);
const classTeacherScopeOk = (user, classId) => {
  if (user.role === 'admin' || user.role === 'skill_teacher') return true;
  if (!classId) return false;
  return (user.assignedClasses || []).map(String).includes(String(classId));
};

function hydrateSubmission(sub) {
  if (!sub) return sub;
  if (!Array.isArray(sub.files)) return sub;
  return { ...sub, files: sub.files.map(hydrateFileUrls) };
}

function submissionFolder(academicYear, month) {
  const yr = sanitizeSegment(academicYear || 'general');
  const mo = month ? String(Number(month)).padStart(2, '0') : '00';
  return `submissions/${yr}/${mo}`;
}

async function deleteSubmissionStorageFiles(submission) {
  const files = Array.isArray(submission?.files) ? submission.files : [];
  for (const f of files) {
    const p = f?.storagePath || f?.filePath;
    if (p && isValidStoragePath(p)) {
      await deleteFile(p);
    }
  }
}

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
    ok(res, submissions.map(hydrateSubmission));
  } catch (err) { next(err); }
};

exports.getById = async (req, res, next) => {
  try {
    const submission = await findById('submissions', req.params.id);
    if (!submission) return res.status(404).json({ success: false, message: 'Submission not found' });
    ok(res, hydrateSubmission(submission));
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const { student, class: classId, section } = req.body;
    const studentDoc = await findById('students', student);
    if (!studentDoc) return res.status(404).json({ success: false, message: 'Student not found' });

    const uploadedFiles = [];
    for (const file of req.files || []) {
      const meta = await uploadBuffer({
        buffer: file.buffer,
        originalName: file.originalname,
        mimeType: file.mimetype,
        size: file.size,
        folder: `submissions/${sanitizeSegment(studentDoc._id)}`,
        module: 'submissions',
        recordId: studentDoc._id,
        uploadedBy: req.user._id,
      });
      uploadedFiles.push(meta);
    }

    const submission = await create('submissions', {
      student, class: classId, section: section || studentDoc.section || 'A',
      files: uploadedFiles,
      submittedBy: req.user._id,
    });
    created(res, hydrateSubmission(submission), 'Submission uploaded successfully');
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

    const folder = submissionFolder(req.body.academicYearLabel || academicYear.label || academicYearId, month);
    const records = [];
    const uploadedPaths = [];

    try {
      if (unassigned) {
        for (const file of files) {
          const meta = await uploadBuffer({
            buffer: file.buffer,
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            folder,
            module: 'submissions',
            recordId: batchId,
            uploadedBy: req.user._id,
          });
          uploadedPaths.push(meta.storagePath);
          records.push({
            academicYear: academicYearId,
            month,
            batchId,
            files: [meta],
            submittedBy: req.user._id,
          });
        }
      } else {
        const assignedIndexes = new Set();
        const validatedAssignments = [];
        for (const assignment of assignments) {
          const fileIndex = Number(assignment.fileIndex);
          if (!Number.isInteger(fileIndex) || fileIndex < 0 || fileIndex >= files.length || assignedIndexes.has(fileIndex))
            return res.status(400).json({ success: false, message: 'File assignments are invalid' });
          assignedIndexes.add(fileIndex);
          if (!classTeacherScopeOk(req.user, assignment.class))
            return res.status(403).json({ success: false, message: 'Not assigned to one or more selected classes' });
          const studentDoc = await findById('students', assignment.student);
          if (!studentDoc) return res.status(404).json({ success: false, message: 'A selected student was not found' });
          validatedAssignments.push({ file: files[fileIndex], studentDoc });
        }

        for (const { file, studentDoc } of validatedAssignments) {
          const meta = await uploadBuffer({
            buffer: file.buffer,
            originalName: file.originalname,
            mimeType: file.mimetype,
            size: file.size,
            folder,
            module: 'submissions',
            recordId: studentDoc._id,
            uploadedBy: req.user._id,
          });
          uploadedPaths.push(meta.storagePath);
          records.push({
            student: studentDoc._id,
            class: studentDoc.class,
            section: studentDoc.section,
            academicYear: academicYearId,
            month,
            batchId,
            files: [meta],
            submittedBy: req.user._id,
          });
        }
      }

      const created_records = await Promise.all(records.map((r) => create('submissions', r)));
      created(res, created_records.map(hydrateSubmission), 'Monthly student work uploaded successfully');
    } catch (uploadErr) {
      if (uploadedPaths.length) {
        await Promise.all(uploadedPaths.map((p) => deleteFile(p)));
      }
      throw uploadErr;
    }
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
    await Promise.all(submissions.map(deleteSubmissionStorageFiles));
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
    ok(res, hydrateSubmission(updated), 'Submission updated successfully');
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
    await deleteSubmissionStorageFiles(submission);
    ok(res, null, 'Submission deleted successfully');
  } catch (err) { next(err); }
};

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

    const file = (req.files || [])[0] || req.file;
    if (!file) return res.status(400).json({ success: false, message: 'A replacement file is required' });

    const oldFile = files[fileIndex];
    const folder = submissionFolder(submission.academicYear, submission.month);
    const newFile = await uploadBuffer({
      buffer: file.buffer,
      originalName: file.originalname,
      mimeType: file.mimetype,
      size: file.size,
      folder,
      module: 'submissions',
      recordId: submission._id,
      uploadedBy: req.user._id,
    });

    const newFiles = files.slice();
    newFiles[fileIndex] = newFile;
    const updated = await update('submissions', req.params.id, { files: newFiles });

    const oldPath = oldFile?.storagePath || oldFile?.filePath;
    if (oldPath && isValidStoragePath(oldPath)) {
      await deleteFile(oldPath);
    }

    ok(res, hydrateSubmission(updated), 'File replaced');
  } catch (err) { next(err); }
};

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

    const targetFile = files[fileIndex];
    const newFiles = files.filter((_, i) => i !== fileIndex);
    let updatedDoc = null;
    if (newFiles.length === 0) {
      await remove('submissions', req.params.id);
    } else {
      updatedDoc = await update('submissions', req.params.id, { files: newFiles });
    }

    const oldPath = targetFile?.storagePath || targetFile?.filePath;
    if (oldPath && isValidStoragePath(oldPath)) {
      await deleteFile(oldPath);
    }

    ok(res, updatedDoc ? hydrateSubmission(updatedDoc) : null, 'File deleted');
  } catch (err) { next(err); }
};
