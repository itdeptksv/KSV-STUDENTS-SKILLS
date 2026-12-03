// @vitest-environment jsdom
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import AcademicsPage from '../pages/public/AcademicsPage';
import { academic as academicApi, submissions as submissionsApi } from '../services';

vi.mock('react-hot-toast', () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

describe('Kanchi Reads common page', () => {
  const originalCreateObjectURL = URL.createObjectURL;
  const originalRevokeObjectURL = URL.revokeObjectURL;

  beforeEach(() => {
    vi.restoreAllMocks();
    vi.stubGlobal('React', React);
    localStorage.clear();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (originalCreateObjectURL) URL.createObjectURL = originalCreateObjectURL;
    else delete URL.createObjectURL;
    if (originalRevokeObjectURL) URL.revokeObjectURL = originalRevokeObjectURL;
    else URL.revokeObjectURL = () => {};
  });

  it('starts with an academic-year selector and displays its months', async () => {
    render(<AcademicsPage />);

    expect(await screen.findByRole('heading', { name: 'Monthly student work' })).toBeTruthy();
    expect(screen.getByLabelText('Academic year')).toBeTruthy();
    expect(await screen.findByRole('button', { name: /September/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /upload/i })).toBeNull();
  });

  it('shows all students for a month and downloads the monthly collection', async () => {
    vi.spyOn(academicApi, 'listYears').mockResolvedValue({
      data: { data: [{ _id: 'year-2026', label: '2026-27', isCurrent: true }] },
    });
    vi.spyOn(submissionsApi, 'list').mockResolvedValue({
      data: {
        data: [{
          _id: 'submission-1',
          student: { _id: 'student-1', name: 'Asha Student', admissionNumber: 'ADM-001' },
          class: { _id: 'class-4', name: 'Class 4' },
          files: [{
            filePath: 'uploads/submissions/work.pdf',
            originalName: 'work.pdf',
            mimeType: 'application/pdf',
            fileSize: 1024,
          }],
          createdAt: '2026-09-10T10:00:00.000Z',
        }],
      },
    });

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['original-file-bytes'], { type: 'application/pdf' }),
    });
    let downloadedBlob;
    vi.stubGlobal('fetch', fetchMock);
    URL.createObjectURL = vi.fn((blob) => {
      downloadedBlob = blob;
      return 'blob:student-work';
    });
    URL.revokeObjectURL = vi.fn();















    
    render(<AcademicsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /September/ }));

    expect(await screen.findByText('Asha Student')).toBeTruthy();
    expect(screen.getAllByText(/Class 4/).length).toBeGreaterThan(0);
    expect(screen.getByText('work.pdf')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Download month/ }));
    await waitFor(() => {
      expect(fetchMock).toHaveBeenCalledWith('http://localhost:5000/uploads/submissions/work.pdf');
      expect(URL.createObjectURL).toHaveBeenCalled();
    }, { timeout: 5000 });

    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(downloadedBlob);
    const archivePath = 'Class 4/Asha Student/2026-09-10/work.pdf';
    expect(await zip.file(archivePath).async('string')).toBe('original-file-bytes');
  });

  it('downloads all files in the selected academic year across months', async () => {
    vi.spyOn(academicApi, 'listYears').mockResolvedValue({
      data: { data: [{ _id: 'year-2026', label: '2026-27', isCurrent: true }] },
    });
    vi.spyOn(submissionsApi, 'list').mockResolvedValue({
      data: {
        data: [
          {
            _id: 'submission-september',
            student: { name: 'Asha Student' },
            class: { name: 'Class 4' },
            month: 9,
            files: [{ filePath: 'uploads/submissions/september.pdf', originalName: 'work.pdf', mimeType: 'application/pdf' }],
            createdAt: '2026-09-10T10:00:00.000Z',
          },
          {
            _id: 'submission-october',
            student: { name: 'Bala Student' },
            class: { name: 'Class 5' },
            month: 10,
            files: [{ filePath: 'uploads/submissions/october.pdf', originalName: 'work.pdf', mimeType: 'application/pdf' }],
            createdAt: '2026-10-12T10:00:00.000Z',
          },
        ],
      },
    });

    const fetchMock = vi.fn().mockImplementation(async (url) => ({
      ok: true,
      blob: async () => new Blob([url.includes('september') ? 'september-work' : 'october-work']),
    }));
    let downloadedBlob;
    vi.stubGlobal('fetch', fetchMock);
    URL.createObjectURL = vi.fn((blob) => {
      downloadedBlob = blob;
      return 'blob:year-work';
    });
    URL.revokeObjectURL = vi.fn();

    render(<AcademicsPage />);
    await waitFor(() => expect(screen.getByRole('button', { name: /September/ }).textContent).toContain('1 file'));
    fireEvent.click(await screen.findByRole('button', { name: /Download year/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled(), { timeout: 5000 });
    const JSZip = (await import('jszip')).default;
    const zip = await JSZip.loadAsync(downloadedBlob);
    expect(await zip.file('Class 4/Asha Student/2026-09-10/work.pdf').async('string')).toBe('september-work');
    expect(await zip.file('Class 5/Bala Student/2026-10-12/work.pdf').async('string')).toBe('october-work');
  });

  it.each([
    ['PDF', { filePath: 'uploads/report.pdf', originalName: 'report.pdf', mimeType: 'application/pdf' }, 'pdf'],
    ['image', { filePath: 'uploads/cover.png', originalName: 'cover.png', mimeType: 'image/png' }, 'image'],
    ['video', { filePath: 'uploads/reading.mp4', originalName: 'reading.mp4', mimeType: 'video/mp4' }, 'video'],
  ])('opens a %s in the in-app viewer', async (_label, file, type) => {
    vi.spyOn(academicApi, 'listYears').mockResolvedValue({
      data: { data: [{ _id: 'year-2026', label: '2026-27', isCurrent: true }] },
    });
    vi.spyOn(submissionsApi, 'list').mockResolvedValue({
      data: {
        data: [{
          _id: 'submission-1',
          student: { name: 'Asha Student' },
          class: { name: 'Class 4' },
          month: 9,
          files: [file],
          createdAt: '2026-09-10T10:00:00.000Z',
        }],
      },
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['student-work'], { type: file.mimeType }),
    });
    vi.stubGlobal('fetch', fetchMock);
    URL.createObjectURL = vi.fn(() => 'blob:preview-file');
    URL.revokeObjectURL = vi.fn();

    render(<AcademicsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /September/ }));
    fireEvent.click(await screen.findByRole('button', { name: `View ${file.originalName}` }));

    if (type === 'pdf') {
      const pdfViewer = await screen.findByTitle(`PDF page viewer for ${file.originalName}`);
      expect(pdfViewer.getAttribute('src')).toContain('#page=1&toolbar=1');
    } else if (type === 'image') {
      expect(await screen.findByRole('img', { name: file.originalName })).toBeTruthy();
    } else {
      expect(await screen.findByLabelText(`Video player for ${file.originalName}`)).toBeTruthy();
    }
    expect(fetchMock).toHaveBeenCalledWith(`http://localhost:5000/${file.filePath}`);
  });

  it('keeps an individual download action available for each file', async () => {
    vi.spyOn(academicApi, 'listYears').mockResolvedValue({
      data: { data: [{ _id: 'year-2026', label: '2026-27', isCurrent: true }] },
    });
    vi.spyOn(submissionsApi, 'list').mockResolvedValue({
      data: {
        data: [{
          _id: 'submission-1',
          student: { name: 'Asha Student' },
          class: { name: 'Class 4' },
          month: 9,
          files: [{ filePath: 'uploads/work.pdf', originalName: 'work.pdf', mimeType: 'application/pdf' }],
          createdAt: '2026-09-10T10:00:00.000Z',
        }],
      },
    });
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      blob: async () => new Blob(['work'], { type: 'application/pdf' }),
    });
    vi.stubGlobal('fetch', fetchMock);
    URL.createObjectURL = vi.fn(() => 'blob:download-file');
    URL.revokeObjectURL = vi.fn();

    render(<AcademicsPage />);
    fireEvent.click(await screen.findByRole('button', { name: /September/ }));
    fireEvent.click(await screen.findByRole('button', { name: 'Download work.pdf' }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('http://localhost:5000/uploads/work.pdf'));
    expect(screen.getByRole('button', { name: 'View work.pdf' })).toBeTruthy();
  });
});
