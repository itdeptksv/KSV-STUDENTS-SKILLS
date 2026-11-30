import { beforeEach, describe, expect, it } from 'vitest';
import {
  initLocalStore,
  localAcademic,
  localAuth,
  localClasses,
  localStudents,
  localSubmissions,
} from '../services/localStore';

describe('Local Kanchi Reads monthly uploads', () => {
  beforeEach(() => {
    localStorage.clear();
    initLocalStore();
  });

  it('stores batch files under their selected year, month, class, and student', async () => {
    await localAuth.login('admin@demo.ksv', 'Demo@1234');
    const [yearResponse, classResponse, studentResponse] = await Promise.all([
      localAcademic.listYears(),
      localClasses.list(),
      localStudents.list({ limit: 500 }),
    ]);
    const year = yearResponse.data.data[0];
    const student = studentResponse.data.data[0];
    const classId = student.class?._id || student.class;
    const selectedClass = classResponse.data.data.find((item) => item._id === classId);
    const file = new File(['monthly student work'], 'work.pdf', { type: 'application/pdf' });
    const formData = new FormData();
    formData.append('academicYear', year._id);
    formData.append('month', '9');
    formData.append('assignments', JSON.stringify([{ fileIndex: 0, class: classId, student: student._id }]));
    formData.append('files', file);

    await localSubmissions.createBatch(formData);
    const submissions = await localSubmissions.list({ academicYear: year._id, month: 9 });
    const submission = submissions.data.data[0];

    expect(submission.academicYear).toBe(year._id);
    expect(submission.month).toBe(9);
    expect(submission.student._id).toBe(student._id);
    expect(submission.class._id).toBe(selectedClass._id);
    expect(submission.files[0].originalName).toBe('work.pdf');
  });

  it.each(['admin@demo.ksv', 'classteacher@demo.ksv', 'skillteacher@demo.ksv'])(
    'lets %s store a year/month batch without student assignments',
    async (email) => {
      await localAuth.login(email, 'Demo@1234');
      const year = (await localAcademic.listYears()).data.data[0];
      const file = new File(['unassigned monthly work'], 'school-wide.pdf', { type: 'application/pdf' });
      const formData = new FormData();
      formData.append('academicYear', year._id);
      formData.append('month', '9');
      formData.append('files', file);

      await localSubmissions.createBatch(formData);
      const submissions = await localSubmissions.list({ academicYear: year._id, month: 9 });
      const submission = submissions.data.data[0];

      expect(submission.student).toBeNull();
      expect(submission.class).toBeNull();
      expect(submission.files[0].originalName).toBe('school-wide.pdf');
    }
  );

  it('appends files to and deletes only the selected batch', async () => {
    await localAuth.login('admin@demo.ksv', 'Demo@1234');
    const year = (await localAcademic.listYears()).data.data[0];
    const upload = async (name, batchId) => {
      const formData = new FormData();
      formData.append('academicYear', year._id);
      formData.append('month', '9');
      if (batchId) formData.append('batchId', batchId);
      formData.append('files', new File([name], name, { type: 'application/pdf' }));
      return localSubmissions.createBatch(formData);
    };

    const firstUpload = await upload('first.pdf');
    const secondUpload = await upload('second.pdf');
    const firstBatchId = firstUpload.data.data[0].batchId;
    await upload('update.pdf', firstBatchId);
    const beforeDelete = (await localSubmissions.list({ academicYear: year._id, month: 9 })).data.data;

    expect(beforeDelete.filter((item) => item.batchId === firstBatchId)).toHaveLength(2);
    expect(beforeDelete.some((item) => item.batchId === secondUpload.data.data[0].batchId)).toBe(true);

    await localSubmissions.removeBatch(firstBatchId);
    const afterDelete = (await localSubmissions.list({ academicYear: year._id, month: 9 })).data.data;
    expect(afterDelete).toHaveLength(1);
    expect(afterDelete[0].batchId).toBe(secondUpload.data.data[0].batchId);
  });
});
