const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created, paginated } = require('../utils/response');
const audit = require('../utils/audit');
const ExcelJS = require('exceljs');

exports.list = async (req, res, next) => {
  try {
    let students = await findAll('students');

    if (req.user.role !== 'admin') students = students.filter((s) => s.isActive !== false);
    if (req.user.role === 'class_teacher') {
      const assigned = (req.user.assignedClasses || []).map(String);
      if (req.query.class && !assigned.includes(String(req.query.class)))
        return res.status(403).json({ success: false, message: 'Not assigned to this class' });
      students = students.filter((s) => assigned.includes(String(s.class)));
    }
    if (req.query.class) students = students.filter((s) => s.class === req.query.class);
    if (req.query.section) students = students.filter((s) => (s.section || '').toUpperCase() === req.query.section.toUpperCase());
    if (req.query.search) {
      const q = req.query.search.toLowerCase();
      students = students.filter((s) => (s.name || '').toLowerCase().includes(q) || (s.admissionNumber || '').toLowerCase().includes(q));
    }

    students.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 100;
    const start = (page - 1) * limit;
    paginated(res, students.slice(start, start + limit), { total: students.length, page, limit, pages: Math.ceil(students.length / limit) || 1 });
  } catch (err) { next(err); }
};

exports.get = async (req, res, next) => {
  try {
    const student = await findById('students', req.params.id);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    if (req.user.role === 'class_teacher') {
      const assigned = (req.user.assignedClasses || []).map(String);
      if (!assigned.includes(String(student.class)))
        return res.status(403).json({ success: false, message: 'Access denied' });
    }
    ok(res, student);
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const student = await create('students', { ...req.body, isActive: true, createdBy: req.user._id });
    await audit(req.user._id, 'CREATE_STUDENT', 'Student', student._id, null, req.ip);
    created(res, student);
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const student = await update('students', req.params.id, { ...req.body, updatedBy: req.user._id });
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    await audit(req.user._id, 'UPDATE_STUDENT', 'Student', student._id, null, req.ip);
    ok(res, student);
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    const student = await remove('students', req.params.id);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });
    await audit(req.user._id, 'DELETE_STUDENT', 'Student', student._id, null, req.ip);
    ok(res, null, 'Student permanently deleted');
  } catch (err) { next(err); }
};

exports.downloadTemplate = async (req, res, next) => {
  try {
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Students');
    ws.columns = [
      { header: 'Name*', key: 'name', width: 25 },
      { header: 'Admission Number*', key: 'admissionNumber', width: 20 },
      { header: 'Date of Birth (YYYY-MM-DD)', key: 'dateOfBirth', width: 25 },
      { header: 'Gender (male/female/other)', key: 'gender', width: 20 },
      { header: 'Section*', key: 'section', width: 10 },
      { header: 'Roll Number', key: 'rollNumber', width: 15 },
      { header: 'Guardian Name', key: 'guardianName', width: 25 },
      { header: 'Guardian Relation', key: 'guardianRelation', width: 20 },
    ];
    ws.getRow(1).font = { bold: true };
    res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    res.setHeader('Content-Disposition', 'attachment; filename=student_import_template.xlsx');
    await wb.xlsx.write(res);
    res.end();
  } catch (err) { next(err); }
};

exports.importPreview = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(req.file.buffer);
    const ws = wb.worksheets[0];
    const rows = [];
    ws.eachRow((row, rowNum) => {
      if (rowNum === 1) return;
      const name = row.getCell(1).value?.toString().trim();
      const admissionNumber = row.getCell(2).value?.toString().trim();
      const errors = [];
      if (!name) errors.push('Name is required');
      if (!admissionNumber) errors.push('Admission number is required');
      rows.push({ rowNum, name, admissionNumber, errors });
    });
    ok(res, { rows, total: rows.length, valid: rows.filter((r) => !r.errors.length).length });
  } catch (err) { next(err); }
};

exports.importSave = async (req, res, next) => {
  try {
    if (!req.file) return res.status(400).json({ success: false, message: 'No file uploaded' });
    const { classId, academicYearId } = req.body;
    if (!classId || !academicYearId)
      return res.status(400).json({ success: false, message: 'classId and academicYearId required' });
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(req.file.buffer);
    const ws = wb.worksheets[0];
    const results = { created: 0, skipped: 0, errors: [] };
    const ops = [];
    ws.eachRow((row, rowNum) => {
      if (rowNum === 1) return;
      const name = row.getCell(1).value?.toString().trim();
      const admissionNumber = row.getCell(2).value?.toString().trim();
      if (!name || !admissionNumber) { results.errors.push({ rowNum, message: 'Missing required fields' }); return; }
      ops.push({ name, admissionNumber, class: classId, academicYear: academicYearId,
        section: row.getCell(5).value?.toString().trim() || 'A',
        rollNumber: row.getCell(6).value?.toString().trim(),
        isActive: true, createdBy: req.user._id });
    });
    for (const op of ops) {
      try {
        await create('students', op);
        results.created++;
      } catch (e) {
        results.errors.push({ admissionNumber: op.admissionNumber, message: e.message });
      }
    }
    ok(res, results, 'Import complete');
  } catch (err) { next(err); }
};
