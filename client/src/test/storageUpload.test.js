import { describe, it, expect, vi, beforeEach } from 'vitest';
import { validateUploadFile, uploadFileToStorage, resolveStorageUrl } from '../services/storageUpload';
import { getSubmissionFileType, getSubmissionFileUrl } from '../utils/submissionFiles';
import api from '../services/api';

describe('Firebase Storage upload & file helpers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('validates supported file types and rejects unsupported or oversized files', () => {
    const validPdf = new File(['%PDF'], 'report.pdf', { type: 'application/pdf' });
    expect(validateUploadFile(validPdf)).toBeNull();

    const validAudio = new File(['ID3'], 'recitation.mp3', { type: 'audio/mpeg' });
    expect(validateUploadFile(validAudio)).toBeNull();

    const invalidExe = new File(['MZ'], 'bad.exe', { type: 'application/x-msdownload' });
    expect(validateUploadFile(invalidExe)).toMatch(/Unsupported file type/);

    const huge = new File(['x'], 'huge.pdf', { type: 'application/pdf' });
    Object.defineProperty(huge, 'size', { value: 60 * 1024 * 1024 });
    expect(validateUploadFile(huge)).toMatch(/exceeds/);
  });

  it('recognizes image, pdf, video, audio, and document file types and resolves Storage URLs', () => {
    expect(getSubmissionFileType({ originalName: 'pic.webp', mimeType: 'image/webp' })).toBe('image');
    expect(getSubmissionFileType({ originalName: 'doc.pdf', mimeType: 'application/pdf' })).toBe('pdf');
    expect(getSubmissionFileType({ originalName: 'clip.mp4', mimeType: 'video/mp4' })).toBe('video');
    expect(getSubmissionFileType({ originalName: 'song.mp3', mimeType: 'audio/mpeg' })).toBe('audio');
    expect(getSubmissionFileType({ originalName: 'sheet.xlsx', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })).toBe('file');

    const url = getSubmissionFileUrl(
      { url: '/api/v1/files/stream?path=submissions%2F2026%2F01%2Ftest.pdf&exp=999&sig=abc' },
      'http://localhost:5000/api/v1'
    );
    expect(url).toBe('http://localhost:5000/api/v1/files/stream?path=submissions%2F2026%2F01%2Ftest.pdf&exp=999&sig=abc');
  });

  it('resolves relative Storage stream URLs against API origin', () => {
    const resolved = resolveStorageUrl('/api/v1/files/stream?path=staff%2Fu1%2Favatar.jpg');
    expect(resolved).toMatch(/^http:\/\/localhost(:\d+)?\/api\/v1\/files\/stream\?/);
  });

  it('rejects invalid files before making any network request', async () => {
    const postSpy = vi.spyOn(api, 'post');
    const badFile = new File(['bad'], 'script.sh', { type: 'application/x-sh' });
    await expect(uploadFileToStorage(badFile, { module: 'assessments' })).rejects.toThrow(/Unsupported file type/);
    expect(postSpy).not.toHaveBeenCalled();
  });
});
