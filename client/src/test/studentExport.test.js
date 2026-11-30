import { describe, expect, it } from 'vitest';
import { createStudentsCsv } from '../utils/studentExport';

describe('createStudentsCsv', () => {
  it('exports the requested columns and escapes CSV values', () => {
    const csv = createStudentsCsv([{
      name: 'Riya "R"',
      admissionNumber: 'A-01',
      class: { name: 'Class 5' },
      section: 'A',
      rollNumber: '02',
      isActive: true,
    }]);

    expect(csv).toBe(
      '\uFEFF"name","admission number","class","section","roll number","status"\r\n' +
      '"Riya ""R""","A-01","Class 5","A","02","Active"',
    );
  });

  it('exports inactive status and handles missing optional values', () => {
    expect(createStudentsCsv([{
      name: 'Sam',
      admissionNumber: 'A-02',
      class: 'Class 6',
      isActive: false,
    }])).toContain('"Sam","A-02","Class 6","","","Inactive"');
  });
});
