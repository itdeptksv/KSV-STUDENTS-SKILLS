// @vitest-environment jsdom
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useAuth } from '../context/AuthContext';
import AcademicsDashboardPage from '../pages/academics/AcademicsDashboardPage';
import { academic as academicApi, submissions as submissionsApi } from '../services';

vi.mock('../context/AuthContext', () => ({ useAuth: vi.fn() }));
vi.mock('react-hot-toast', () => ({
  default: { error: vi.fn(), success: vi.fn() },
}));

describe('Kanchi Reads monthly upload', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
    vi.stubGlobal('React', React);
    useAuth.mockReturnValue({ user: null });
  });

  it.each(['class_teacher', 'skill_teacher'])('%s can upload a monthly batch without assignment selectors', async (role) => {
    useAuth.mockReturnValue({ user: { role } });
    vi.spyOn(academicApi, 'listYears').mockResolvedValue({
      data: { data: [{ _id: 'year-2026', label: '2026-27', isCurrent: true }] },
    });
    vi.spyOn(submissionsApi, 'list').mockResolvedValue({ data: { data: [] } });
    const createBatch = vi.spyOn(submissionsApi, 'createBatch').mockResolvedValue({ data: { data: [] } });

    render(<AcademicsDashboardPage />);

    const fileInput = await screen.findByLabelText('Student work files');
    const firstFile = new File(['first'], 'first.png', { type: 'image/png' });
    const secondFile = new File(['second'], 'second.pdf', { type: 'application/pdf' });
    fireEvent.change(fileInput, { target: { files: [firstFile, secondFile] } });
    expect(screen.queryByText('Assign each file to a student')).toBeNull();
    expect(screen.queryByLabelText(/Class for/)).toBeNull();
    expect(screen.queryByLabelText(/Student for/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Upload batch/ }));

    await waitFor(() => expect(createBatch).toHaveBeenCalledTimes(1));
    const formData = createBatch.mock.calls[0][0];
    expect(formData.get('academicYear')).toBe('year-2026');
    expect(formData.get('academicYearLabel')).toBe('2026-27');
    expect(formData.get('month')).toBe(String(new Date().getMonth() + 1));
    expect(formData.get('assignments')).toBeNull();
    expect(formData.getAll('files')).toEqual([firstFile, secondFile]);
  });

  it('lets Admins add an academic year and upload without class/student selectors', async () => {
    useAuth.mockReturnValue({ user: { role: 'admin' } });
    vi.spyOn(academicApi, 'listYears').mockResolvedValue({
      data: { data: [{ _id: 'year-2026', label: '2026-27', isCurrent: true }] },
    });
    const createYear = vi.spyOn(academicApi, 'createYear').mockResolvedValue({
      data: { data: { _id: 'year-2027', label: '2027-28', startDate: '2027-06-01', endDate: '2028-03-31' } },
    });
    vi.spyOn(submissionsApi, 'list').mockResolvedValue({ data: { data: [] } });
    const createBatch = vi.spyOn(submissionsApi, 'createBatch').mockResolvedValue({ data: { data: [] } });

    render(<AcademicsDashboardPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Add Year/ }));
    fireEvent.change(document.getElementById('new-year-label'), { target: { value: '2027-28' } });
    fireEvent.change(document.getElementById('new-year-start'), { target: { value: '2027-06-01' } });
    fireEvent.change(document.getElementById('new-year-end'), { target: { value: '2028-03-31' } });
    fireEvent.click(screen.getByRole('button', { name: 'Create' }));

    await waitFor(() => expect(createYear).toHaveBeenCalledWith({
      label: '2027-28',
      startDate: '2027-06-01',
      endDate: '2028-03-31',
    }));
    await waitFor(() => expect(document.getElementById('upload-year').value).toBe('year-2027'));

    const file = new File(['admin monthly work'], 'school-wide.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Student work files'), { target: { files: [file] } });
    expect(screen.queryByText('Assign each file to a student')).toBeNull();
    expect(screen.queryByLabelText(/Class for/)).toBeNull();
    expect(screen.queryByLabelText(/Student for/)).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Upload batch/ }));

    await waitFor(() => expect(createBatch).toHaveBeenCalledTimes(1));
    const formData = createBatch.mock.calls[0][0];
    expect(formData.get('academicYear')).toBe('year-2027');
    expect(formData.get('assignments')).toBeNull();
    expect(formData.getAll('files')).toEqual([file]);
  });

  it('lets Admins append files to a selected batch', async () => {
    useAuth.mockReturnValue({ user: { role: 'admin' } });
    vi.spyOn(academicApi, 'listYears').mockResolvedValue({
      data: { data: [{ _id: 'year-2026', label: '2026-27', isCurrent: true }] },
    });
    vi.spyOn(submissionsApi, 'list').mockResolvedValue({
      data: { data: [{
        _id: 'submission-1',
        batchId: 'batch-one',
        academicYear: 'year-2026',
        month: String(new Date().getMonth() + 1),
        createdAt: '2026-06-10T00:00:00.000Z',
        files: [{ fileName: 'existing.pdf', originalName: 'existing.pdf', mimeType: 'application/pdf', fileSize: 1 }],
      }] },
    });
    const createBatch = vi.spyOn(submissionsApi, 'createBatch').mockResolvedValue({ data: { data: [] } });

    render(<AcademicsDashboardPage />);
    const currentMonthLabel = new Date().toLocaleString('en-US', { month: 'long' });
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(currentMonthLabel) }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit/Update' }));
    const file = new File(['new work'], 'new-work.pdf', { type: 'application/pdf' });
    fireEvent.change(screen.getByLabelText('Student work files'), { target: { files: [file] } });
    fireEvent.click(screen.getByRole('button', { name: /Update batch/ }));

    await waitFor(() => expect(createBatch).toHaveBeenCalledTimes(1));
    const formData = createBatch.mock.calls[0][0];
    expect(formData.get('batchId')).toBe('batch-one');
    expect(formData.get('academicYear')).toBe('year-2026');
    expect(formData.get('month')).toBe(String(new Date().getMonth() + 1));
    expect(formData.getAll('files')).toEqual([file]);
  });

  it('asks before deleting only the selected monthly upload batch', async () => {
    useAuth.mockReturnValue({ user: { role: 'admin' } });
    vi.spyOn(academicApi, 'listYears').mockResolvedValue({
      data: { data: [{ _id: 'year-2026', label: '2026-27', isCurrent: true }] },
    });
    vi.spyOn(submissionsApi, 'list').mockResolvedValue({
      data: { data: [
        {
          _id: 'submission-1',
          batchId: 'batch-one',
          academicYear: 'year-2026',
          month: String(new Date().getMonth() + 1),
          createdAt: '2026-06-10T00:00:00.000Z',
          files: [{ fileName: 'one.pdf', originalName: 'one.pdf', mimeType: 'application/pdf', fileSize: 1 }],
        },
        {
          _id: 'submission-2',
          batchId: 'batch-two',
          academicYear: 'year-2026',
          month: String(new Date().getMonth() + 1),
          createdAt: '2026-06-11T00:00:00.000Z',
          files: [{ fileName: 'two.pdf', originalName: 'two.pdf', mimeType: 'application/pdf', fileSize: 1 }],
        },
      ] },
    });
    const removeBatch = vi.spyOn(submissionsApi, 'removeBatch').mockResolvedValue({ data: { success: true } });

    render(<AcademicsDashboardPage />);
    const currentMonthLabel = new Date().toLocaleString('en-US', { month: 'long' });
    fireEvent.click(await screen.findByRole('button', { name: new RegExp(currentMonthLabel) }));
    const deleteButtons = await screen.findAllByRole('button', { name: 'Delete' });
    fireEvent.click(deleteButtons[0]);
    expect(await screen.findByText(/Other uploads remain/)).toBeTruthy();
    expect(removeBatch).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Confirm' }));

    await waitFor(() => expect(removeBatch).toHaveBeenCalledWith('batch-two'));
  });
});
