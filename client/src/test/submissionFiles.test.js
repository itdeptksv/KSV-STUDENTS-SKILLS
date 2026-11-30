import { describe, expect, it } from 'vitest';
import {
  getSubmissionFileType,
  getSubmissionFileUrl,
  normalizeSubmissionFiles,
} from '../utils/submissionFiles';

describe('submission file helpers', () => {
  it('normalizes all supported uploaded formats without changing their filenames', () => {
    const files = [
      ['student.jpg', 'image/jpeg'],
      ['student.png', 'image/png'],
      ['student.webp', 'image/webp'],
      ['student.pdf', 'application/pdf'],
      ['student.mp4', 'video/mp4'],
      ['student.mov', 'video/quicktime'],
    ].map(([originalName, mimeType]) => ({ originalName, mimeType, filePath: `uploads/${originalName}` }));

    const normalized = normalizeSubmissionFiles({ files });

    expect(normalized.map((file) => file.originalName)).toEqual(files.map((file) => file.originalName));
    expect(normalized.map(getSubmissionFileType)).toEqual([
      'image', 'image', 'image', 'pdf', 'video', 'video',
    ]);
  });

  it('supports legacy local photo records and resolves server upload paths against the API origin', () => {
    const [legacyFile] = normalizeSubmissionFiles({
      photo: { id: 'local-file', name: 'work.pdf', type: 'application/pdf', dataUrl: 'data:application/pdf;base64,AA==' },
    });

    expect(legacyFile.originalName).toBe('work.pdf');
    expect(getSubmissionFileUrl(legacyFile, 'http://localhost:5000/api/v1')).toBe(legacyFile.dataUrl);
    expect(getSubmissionFileUrl(
      { filePath: 'uploads/submissions/work.pdf' },
      'http://localhost:5000/api/v1',
    )).toBe('http://localhost:5000/uploads/submissions/work.pdf');
    expect(getSubmissionFileUrl(
      { filePath: 'uploads/submissions/work.pdf' },
      '/api/v1',
    )).toBe('http://localhost/uploads/submissions/work.pdf');
  });
});
