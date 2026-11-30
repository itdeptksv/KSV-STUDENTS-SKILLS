require('dotenv').config();
process.env.LOCAL_MODE = 'true'; // Use demo users for auth; student ops hit Firestore

const request = require('supertest');
const app = require('../app');

let adminToken;
let studentId;

beforeAll(async () => {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: 'admin@demo.ksv', password: 'Demo@1234' });
  adminToken = res.body.data?.accessToken;
});

describe('Student CRUD (Firestore)', () => {
  const testStudent = {
    name: 'Test Student Firestore',
    admissionNumber: `ADM_TEST_${Date.now()}`,
    class: 'class_5',
    section: 'A',
    academicYear: 'year_2024_25',
    gender: 'male',
  };

  test('Create student', async () => {
    const res = await request(app)
      .post('/api/v1/students')
      .set('Authorization', `Bearer ${adminToken}`)
      .send(testStudent);
    expect(res.status).toBe(201);
    expect(res.body.data.admissionNumber).toBe(testStudent.admissionNumber);
    studentId = res.body.data._id;
  }, 15000);

  test('List students', async () => {
    const res = await request(app)
      .get('/api/v1/students')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);
  }, 15000);

  test('Get student by ID', async () => {
    if (!studentId) return;
    const res = await request(app)
      .get(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.name).toBe(testStudent.name);
  }, 15000);

  test('Update student', async () => {
    if (!studentId) return;
    const res = await request(app)
      .put(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ...testStudent, section: 'B' });
    expect(res.status).toBe(200);
    expect(res.body.data.section).toBe('B');
  }, 15000);

  test('Unauthenticated cannot list students', async () => {
    const res = await request(app).get('/api/v1/students');
    expect(res.status).toBe(401);
  });

  test('Delete student', async () => {
    if (!studentId) return;
    const res = await request(app)
      .delete(`/api/v1/students/${studentId}`)
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  }, 15000);
});
