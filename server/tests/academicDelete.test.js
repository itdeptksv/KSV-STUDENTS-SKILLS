process.env.JWT_SECRET = 'test_jwt_secret_for_academic_delete_suite';
process.env.LOCAL_MODE = 'false';

jest.mock('../services/firestoreService', () => {
  const data = {
    users: [
      { _id: 'admin1', name: 'Admin User', email: 'admin@ksv.edu', role: 'admin', isActive: true },
    ],
    academicYears: [
      { _id: 'cur1', label: '2024-25', startDate: '2024-06-01', endDate: '2025-03-31', isCurrent: true },
      { _id: 'other1', label: '2023-24', startDate: '2023-06-01', endDate: '2024-03-31', isCurrent: false },
      { _id: 'withTerms', label: '2022-23', startDate: '2022-06-01', endDate: '2023-03-31', isCurrent: false },
      { _id: 'legacyCur', label: '2021-22', startDate: '2021-06-01', endDate: '2022-03-31', isCurrent: 'true' },
      { _id: 'legacyFalse', label: '2020-21', startDate: '2020-06-01', endDate: '2021-03-31', isCurrent: 'false' },
    ],
    academicTerms: [
      { _id: 't1', name: 'Term 1', termNumber: 1, academicYear: { _id: 'withTerms', label: '2022-23' } },
    ],
  };
  const clone = (v) => (v === undefined ? v : JSON.parse(JSON.stringify(v)));
  let seq = 0;
  return {
    __data: data,
    findById: async (col, id) => clone((data[col] || []).find((d) => String(d._id) === String(id))) || null,
    findOne: async (col, filters = {}) =>
      clone((data[col] || []).find((d) => Object.entries(filters).every(([k, v]) => d[k] === v))) || null,
    findAll: async (col, filters = {}) => {
      let rows = data[col] || [];
      for (const [k, v] of Object.entries(filters || {})) {
        if (v !== undefined && v !== null) rows = rows.filter((d) => d[k] === v);
      }
      return clone(rows);
    },
    create: async (col, docData) => {
      const doc = { _id: `mock-${col}-${++seq}`, ...clone(docData) };
      (data[col] = data[col] || []).push(doc);
      return clone(doc);
    },
    update: async (col, id, patch) => {
      const doc = (data[col] || []).find((d) => String(d._id) === String(id));
      if (!doc) return null;
      Object.assign(doc, clone(patch));
      return clone(doc);
    },
    remove: async (col, id) => {
      const rows = data[col] || [];
      const idx = rows.findIndex((d) => String(d._id) === String(id));
      if (idx === -1) return null;
      return clone(rows.splice(idx, 1)[0]);
    },
    countDocs: async (col) => (data[col] || []).length,
  };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../app');
const firestoreService = require('../services/firestoreService');

const adminToken = jwt.sign({ id: 'admin1' }, process.env.JWT_SECRET, { expiresIn: '15m' });
const auth = (req) => req.set('Authorization', `Bearer ${adminToken}`);
const yearById = (id) => firestoreService.__data.academicYears.find((y) => y._id === id);

describe('Academic Year Delete', () => {
  test('GET /api/v1/academic/years returns list with boolean isCurrent', async () => {
    const res = await auth(request(app).get('/api/v1/academic/years'));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(Array.isArray(res.body.data)).toBe(true);
    const legacyFalse = res.body.data.find((y) => y._id === 'legacyFalse');
    expect(legacyFalse.isCurrent).toBe(false);
  });

  test('DELETE /api/v1/academic/years/:id returns 404 for non-existent', async () => {
    const res = await auth(request(app).delete('/api/v1/academic/years/non-existent-id'));
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe('Academic year not found');
  });

  // Regression: deleting the current year surfaced in production as
  // "DELETE .../years/<id> 404 (Not Found) Cannot delete the current
  // academic year...". It is a 400 conflict, not a missing resource.
  test('DELETE /api/v1/academic/years/:id returns 400 (not 404) for current year', async () => {
    const res = await auth(request(app).delete('/api/v1/academic/years/cur1'));
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toContain('Cannot delete the current academic year');
    expect(yearById('cur1')).toBeDefined();
  });

  test('DELETE returns 400 for legacy string isCurrent "true" year', async () => {
    const res = await auth(request(app).delete('/api/v1/academic/years/legacyCur'));
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('Cannot delete the current academic year');
    expect(yearById('legacyCur')).toBeDefined();
  });

  test('Add, edit, and add term routes work; related terms prevent year deletion', async () => {
    const createRes = await auth(request(app).post('/api/v1/academic/years').send({
      label: '2030-31',
      startDate: '2030-06-01',
      endDate: '2031-03-31',
    }));
    expect(createRes.status).toBe(201);
    const createdYear = createRes.body.data;
    expect(createdYear.isCurrent).toBe(false);

    const updateRes = await auth(request(app).put(`/api/v1/academic/years/${createdYear._id}`).send({
      label: '2030-2031',
    }));
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.label).toBe('2030-2031');

    const termRes = await auth(request(app).post('/api/v1/academic/terms').send({
      academicYear: createdYear._id,
      name: 'Term 1',
      termNumber: 1,
      startDate: '2030-06-01',
      endDate: '2030-10-31',
    }));
    expect(termRes.status).toBe(201);
    const createdTerm = termRes.body.data;

    const deleteRes = await auth(request(app).delete(`/api/v1/academic/years/${createdYear._id}`));
    expect(deleteRes.status).toBe(400);
    expect(deleteRes.body.message).toContain('term(s) exist');
    expect(yearById(createdYear._id)).toBeDefined();
    expect(firestoreService.__data.academicTerms.some((term) => term._id === createdTerm._id)).toBe(true);
    expect(yearById('other1')).toBeDefined();
  });

  test('DELETE succeeds for a non-current year with no terms', async () => {
    const res = await auth(request(app).delete('/api/v1/academic/years/other1'));
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(yearById('other1')).toBeUndefined();
  });

  test('DELETE succeeds for legacy string isCurrent "false" year', async () => {
    const res = await auth(request(app).delete('/api/v1/academic/years/legacyFalse'));
    expect(res.status).toBe(200);
    expect(yearById('legacyFalse')).toBeUndefined();

    const secondDelete = await auth(request(app).delete('/api/v1/academic/years/legacyFalse'));
    expect(secondDelete.status).toBe(404);
    expect(secondDelete.body.message).toBe('Academic year not found');
  });

  test('DELETE returns 400 when terms reference the year (object ref)', async () => {
    const res = await auth(request(app).delete('/api/v1/academic/years/withTerms'));
    expect(res.status).toBe(400);
    expect(res.body.message).toContain('term(s) exist');
    expect(yearById('withTerms')).toBeDefined();
  });

  test('POST set-current for a missing year is 404 and keeps the current year', async () => {
    const res = await auth(request(app).post('/api/v1/academic/years/nope/set-current'));
    expect(res.status).toBe(404);
    expect(yearById('cur1').isCurrent).toBe(true);
  });

  test('after setting another year current, the former current year can be deleted', async () => {
    // Give withTerms no terms in the mock store to isolate the current-flag flow.
    firestoreService.__data.academicTerms = [];
    const setRes = await auth(request(app).post('/api/v1/academic/years/withTerms/set-current'));
    expect(setRes.status).toBe(200);
    expect(yearById('withTerms').isCurrent).toBe(true);
    expect(yearById('cur1').isCurrent).toBe(false);

    const res = await auth(request(app).delete('/api/v1/academic/years/cur1'));
    expect(res.status).toBe(200);
    expect(yearById('cur1')).toBeUndefined();
  });

  test('DELETE requires admin auth', async () => {
    const res = await request(app).delete('/api/v1/academic/years/withTerms');
    expect(res.status).toBe(401);
  });
});
