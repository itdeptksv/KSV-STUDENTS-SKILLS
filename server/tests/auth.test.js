require('dotenv').config();
process.env.LOCAL_MODE = 'true'; // Use demo users — no Firestore writes needed for auth tests

const request = require('supertest');
const app = require('../app');

describe('Health check', () => {
  test('GET /api/v1/health returns 200', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });

  test('GET /api/health also returns 200', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
  });
});

describe('Auth API (local/demo mode)', () => {
  let adminToken;
  let teacherToken;

  test('POST /api/v1/auth/login — valid admin credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@demo.ksv', password: 'Demo@1234' });
    expect(res.status).toBe(200);
    expect(res.body.data.accessToken).toBeDefined();
    expect(res.body.data.user.password).toBeUndefined();
    expect(res.body.data.user.role).toBe('admin');
    adminToken = res.body.data.accessToken;
  });

  test('POST /api/v1/auth/login — valid class teacher credentials', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'classteacher@demo.ksv', password: 'Demo@1234' });
    expect(res.status).toBe(200);
    expect(res.body.data.user.role).toBe('class_teacher');
    teacherToken = res.body.data.accessToken;
  });

  test('POST /api/v1/auth/login — invalid password returns 401', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@demo.ksv', password: 'wrongpassword' });
    expect(res.status).toBe(401);
  });

  test('POST /api/v1/auth/login — missing fields returns 400', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@demo.ksv' });
    expect(res.status).toBe(400);
  });

  test('GET /api/v1/auth/me — no token returns 401', async () => {
    const res = await request(app).get('/api/v1/auth/me');
    expect(res.status).toBe(401);
  });

  test('GET /api/v1/auth/me — valid admin token', async () => {
    if (!adminToken) return;
    const res = await request(app)
      .get('/api/v1/auth/me')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('admin@demo.ksv');
  });
});

describe('Role-based access control', () => {
  let adminToken, teacherToken;

  beforeAll(async () => {
    const a = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'admin@demo.ksv', password: 'Demo@1234' });
    adminToken = a.body.data?.accessToken;

    const t = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'classteacher@demo.ksv', password: 'Demo@1234' });
    teacherToken = t.body.data?.accessToken;
  });

  test('Admin can list users', async () => {
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(res.status).toBe(200);
  }, 15000);

  test('Teacher cannot list users — returns 403', async () => {
    const res = await request(app)
      .get('/api/v1/users')
      .set('Authorization', `Bearer ${teacherToken}`);
    expect(res.status).toBe(403);
  });

  test('Unauthenticated cannot access users — returns 401', async () => {
    const res = await request(app).get('/api/v1/users');
    expect(res.status).toBe(401);
  });

  test('Teacher cannot create admin user — returns 403', async () => {
    const res = await request(app)
      .post('/api/v1/users')
      .set('Authorization', `Bearer ${teacherToken}`)
      .send({ name: 'Hacker', email: 'hacker@test.com', password: 'pass', role: 'admin' });
    expect(res.status).toBe(403);
  });
});
