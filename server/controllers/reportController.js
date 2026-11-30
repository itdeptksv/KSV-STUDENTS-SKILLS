const PDFDocument = require('pdfkit');
const ExcelJS = require('exceljs');
const { findAll, findById, countDocs } = require('../services/firestoreService');
const { ok } = require('../utils/response');

const LEVEL_LABELS = { 1: 'Beginner', 2: 'Developing', 3: 'Proficient', 4: 'Advanced' };

exports.studentSkillReport = async (req, res, next) => {
  try {
    const { studentId } = req.params;
    const { termId, academicYearId, format = 'json' } = req.query;

    const student = await findById('students', studentId);
    if (!student) return res.status(404).json({ success: false, message: 'Student not found' });

    if (req.user.role === 'class_teacher') {
      const assigned = (req.user.assignedClasses || []).map(String);
      if (!assigned.includes(String(student.class)))
        return res.status(403).json({ success: false, message: 'Access denied' });
    }

    let assessments = await findAll('assessments', { student: studentId, status: 'approved' });
    if (termId) assessments = assessments.filter((a) => a.term === termId);
    if (academicYearId) assessments = assessments.filter((a) => a.academicYear === academicYearId);
    assessments.sort((a, b) => (a.skillArea || '').localeCompare(b.skillArea || ''));

    if (format === 'pdf') {
      const doc = new PDFDocument({ margin: 50 });
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename=skill_report_${student.admissionNumber}.pdf`);
      doc.pipe(res);
      doc.fontSize(22).fillColor('#1e3a5f').text('Kanchi', { align: 'center' });
      doc.fontSize(11).fillColor('#1e3a5f').text('Skill Education', { align: 'center' });
      doc.fontSize(14).fillColor('#333').text('Student Skill Report', { align: 'center' });
      doc.moveDown();
      doc.fontSize(11).text(`Name: ${student.name}`);
      doc.text(`Admission No: ${student.admissionNumber}`);
      doc.text(`Class: ${student.class} - ${student.section}`);
      doc.text(`Report Generated: ${new Date().toLocaleDateString()}`);
      doc.moveDown();
      if (!assessments.length) {
        doc.text('No approved assessments found for the selected period.');
      } else {
        for (const a of assessments) {
          doc.fontSize(10).fillColor('#333')
            .text(`${a.skillArea} / ${a.subSkill}: Level ${a.level} — ${LEVEL_LABELS[a.level] || ''}${a.remarks ? ` | ${a.remarks}` : ''}`);
        }
      }
      doc.end();
      return;
    }

    if (format === 'excel') {
      const wb = new ExcelJS.Workbook();
      const ws = wb.addWorksheet('Skill Report');
      ws.columns = [
        { header: 'Skill Area', key: 'skillArea', width: 25 },
        { header: 'Sub-Skill', key: 'subSkill', width: 25 },
        { header: 'Term', key: 'term', width: 15 },
        { header: 'Level', key: 'level', width: 10 },
        { header: 'Level Label', key: 'levelLabel', width: 15 },
        { header: 'Remarks', key: 'remarks', width: 40 },
      ];
      ws.getRow(1).font = { bold: true };
      for (const a of assessments) {
        ws.addRow({ skillArea: a.skillArea, subSkill: a.subSkill, term: a.term,
          level: a.level, levelLabel: LEVEL_LABELS[a.level], remarks: a.remarks });
      }
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      res.setHeader('Content-Disposition', `attachment; filename=skill_report_${student.admissionNumber}.xlsx`);
      await wb.xlsx.write(res);
      return res.end();
    }

    ok(res, { student, assessments });
  } catch (err) { next(err); }
};

exports.classSkillSummary = async (req, res, next) => {
  try {
    const { classId, section, termId, academicYearId } = req.query;
    if (!classId) return res.status(400).json({ success: false, message: 'classId required' });
    let assessments = await findAll('assessments', { class: classId, status: 'approved' });
    if (section) assessments = assessments.filter((a) => a.section === section);
    if (termId) assessments = assessments.filter((a) => a.term === termId);
    if (academicYearId) assessments = assessments.filter((a) => a.academicYear === academicYearId);
    const summary = {};
    for (const a of assessments) {
      const area = a.skillArea || 'Unknown';
      if (!summary[area]) summary[area] = { total: 0, levels: { 1: 0, 2: 0, 3: 0, 4: 0 } };
      summary[area].total++;
      summary[area].levels[a.level] = (summary[area].levels[a.level] || 0) + 1;
    }
    ok(res, { summary, total: assessments.length });
  } catch (err) { next(err); }
};

exports.competitionReport = async (req, res, next) => {
  try {
    let results = await findAll('competitionResults', { competition: req.params.competitionId, isPublished: true });
    results.sort((a, b) => (a.rank || 0) - (b.rank || 0));
    ok(res, results);
  } catch (err) { next(err); }
};

exports.adminDashboard = async (req, res, next) => {
  try {
    const [students, users, assessmentsPending, galleryPending, upcomingComps,
      skillAreas, subSkills, classes, totalAssessments, totalCompResults] = await Promise.all([
      countDocs('students', { isActive: true }),
      findAll('users'),
      countDocs('assessments', { status: 'submitted' }),
      countDocs('galleryItems', { status: 'pending' }),
      findAll('competitions'),
      countDocs('skillAreas', { isActive: true }),
      countDocs('subSkills', { isActive: true }),
      countDocs('classes'),
      countDocs('assessments', { status: 'approved' }),
      countDocs('competitionResults'),
    ]);
    const teachers = users.filter((u) => ['class_teacher', 'skill_teacher'].includes(u.role) && u.isActive).length;
    const upcoming = upcomingComps.filter((c) => ['upcoming', 'open'].includes(c.status)).length;
    ok(res, {
      students, teachers, assessmentsPending, galleryPending, upcomingComps: upcoming,
      skillAreas, subSkills, classes, totalAssessments, totalCompResults,
    });
  } catch (err) { next(err); }
};
