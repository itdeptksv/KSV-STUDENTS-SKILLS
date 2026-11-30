const csvCell = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

export const createStudentsCsv = (students) => {
  const rows = [
    ['name', 'admission number', 'class', 'section', 'roll number', 'status'],
    ...students.map((student) => [
      student.name,
      student.admissionNumber,
      typeof student.class === 'object' ? student.class?.name : student.class,
      student.section,
      student.rollNumber,
      student.isActive ? 'Active' : 'Inactive',
    ]),
  ];

  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
};
