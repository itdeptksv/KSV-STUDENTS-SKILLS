const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const jwt = require('jsonwebtoken');

const MOCK_USERS = {
  admin1: { _id: 'admin1', name: 'Admin User', email: 'admin@ksv.edu', role: 'admin', isActive: true },
  teacher1: {
    _id: 'teacher1',
    name: 'Skill Teacher',
    email: 'teacher@ksv.edu',
    role: 'skill_teacher',
    isActive: true,
    assignedSkillAreas: ['a1'],
  },
  student1: { _id: 'student1', name: 'Student User', email: 'student@ksv.edu', role: 'student', isActive: true },
};

const MOCK_AREAS = [
  { _id: 'a1', name: 'Academic', isActive: true },
  { _id: 'a2', name: 'Digital', isActive: false },
];

const MOCK_SUB_SKILLS = [
  { _id: 's1', skillArea: 'a1', name: 'Reading', order: 1, isActive: true },
  { _id: 's2', skillArea: 'a2', name: 'Coding', order: 2, isActive: false },
];

function runAppRequest(app, method, url, { headers = {}, body } = {}) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = { host: 'localhost', ...headers };
    if (body !== undefined) {
      req.body = body;
      req.headers['content-type'] = 'application/json';
    }
    req.socket = { remoteAddress: '127.0.0.1' };
    req.connection = req.socket;

    const resHeaders = {};
    const res = new EventEmitter();
    res.statusCode = 200;
    res.setHeader = (k, v) => { resHeaders[k.toLowerCase()] = v; };
    res.getHeader = (k) => resHeaders[k.toLowerCase()];
    res.removeHeader = (k) => { delete resHeaders[k.toLowerCase()]; };
    res.getHeaders = () => resHeaders;
    res.writeHead = (code, hdrs) => {
      res.statusCode = code;
      if (hdrs) Object.entries(hdrs).forEach(([k, v]) => res.setHeader(k, v));
    };
    const chunks = [];
    res.write = (c) => { if (c) chunks.push(Buffer.from(c)); return true; };
    res.end = (c) => {
      if (c) chunks.push(Buffer.from(c));
      const text = Buffer.concat(chunks).toString('utf8');
      let json = null;
      try { json = JSON.parse(text); } catch { /* non-json */ }
      resolve({ status: res.statusCode, headers: resHeaders, body: text, json });
    };

    app.handle(req, res);
    if (body !== undefined) {
      req.emit('end');
    }
  });
}

describe('Skills API authentication, authorization, and public read', () => {
  const fsPath = require.resolve('../services/firestoreService');
  let originalExports;
  let prevJwtSecret;
  let prevLocalMode;
  let app;

  before(() => {
    prevJwtSecret = process.env.JWT_SECRET;
    prevLocalMode = process.env.LOCAL_MODE;
    process.env.JWT_SECRET = 'test_jwt_secret_for_skills_auth_suite_32chars';
    process.env.LOCAL_MODE = 'false';

    originalExports = require(fsPath);
    require.cache[fsPath].exports = {
      ...originalExports,
      findById: async (col, id) => (col === 'users' ? MOCK_USERS[id] || null : null),
      findAll: async (col) => {
        if (col === 'skillAreas') return [...MOCK_AREAS];
        if (col === 'subSkills') return [...MOCK_SUB_SKILLS];
        return [];
      },
      create: async (col, data) => ({ _id: `${col}-new`, ...data }),
    };

    delete require.cache[require.resolve('../middleware/auth')];
    delete require.cache[require.resolve('../controllers/skillController')];
    delete require.cache[require.resolve('../routes/skills')];
    delete require.cache[require.resolve('../app')];
    app = require('../app');
  });

  after(() => {
    require.cache[fsPath].exports = originalExports;
    process.env.JWT_SECRET = prevJwtSecret;
    process.env.LOCAL_MODE = prevLocalMode;
    delete require.cache[require.resolve('../middleware/auth')];
    delete require.cache[require.resolve('../controllers/skillController')];
    delete require.cache[require.resolve('../routes/skills')];
    delete require.cache[require.resolve('../app')];
  });

  const signToken = (id) => jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '15m' });

  it('allows public GET /api/v1/skills/areas?active=false without a token', async () => {
    const res = await runAppRequest(app, 'GET', '/api/v1/skills/areas?active=false');
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data.length, 2);
  });

  it('allows public GET /api/v1/skills/sub-skills?active=false without a token', async () => {
    const res = await runAppRequest(app, 'GET', '/api/v1/skills/sub-skills?active=false');
    assert.equal(res.status, 200);
    assert.equal(res.json.success, true);
    assert.equal(res.json.data.length, 2);
  });

  it('allows authenticated admin access to read and create skill areas and sub-skills with active filtering', async () => {
    const token = signToken('admin1');
    const listAllAreas = await runAppRequest(app, 'GET', '/api/v1/skills/areas?active=false', {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(listAllAreas.status, 200);
    assert.equal(listAllAreas.json.data.length, 2);

    const listActiveAreas = await runAppRequest(app, 'GET', '/api/v1/skills/areas?active=true', {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(listActiveAreas.status, 200);
    assert.equal(listActiveAreas.json.data.length, 1);

    const listAllSubs = await runAppRequest(app, 'GET', '/api/v1/skills/sub-skills?active=false', {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(listAllSubs.status, 200);
    assert.equal(listAllSubs.json.data.length, 2);

    const listActiveSubs = await runAppRequest(app, 'GET', '/api/v1/skills/sub-skills?active=true', {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(listActiveSubs.status, 200);
    assert.equal(listActiveSubs.json.data.length, 1);

    const createRes = await runAppRequest(app, 'POST', '/api/v1/skills/areas', {
      headers: { authorization: `Bearer ${token}` },
      body: { name: 'Robotics' },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.json.data.name, 'Robotics');
  });

  it('scopes GET /api/v1/skills/areas and sub-skills for authenticated skill_teacher', async () => {
    const token = signToken('teacher1');
    const areasRes = await runAppRequest(app, 'GET', '/api/v1/skills/areas?active=false', {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(areasRes.status, 200);
    assert.deepEqual(areasRes.json.data.map((a) => a._id), ['a1']);

    const subsRes = await runAppRequest(app, 'GET', '/api/v1/skills/sub-skills?active=false', {
      headers: { authorization: `Bearer ${token}` },
    });
    assert.equal(subsRes.status, 200);
    assert.deepEqual(subsRes.json.data.map((s) => s._id), ['s1']);
  });

  it('returns 401 for missing or invalid token and 403 for non-admin roles on protected operations', async () => {
    const unauthPost = await runAppRequest(app, 'POST', '/api/v1/skills/areas', {
      body: { name: 'Unauthorized' },
    });
    assert.equal(unauthPost.status, 401);

    const invalidTokenPost = await runAppRequest(app, 'POST', '/api/v1/skills/areas', {
      headers: { authorization: 'Bearer invalid.jwt.token' },
      body: { name: 'InvalidToken' },
    });
    assert.equal(invalidTokenPost.status, 401);

    const teacherToken = signToken('teacher1');
    const teacherPost = await runAppRequest(app, 'POST', '/api/v1/skills/areas', {
      headers: { authorization: `Bearer ${teacherToken}` },
      body: { name: 'Forbidden' },
    });
    assert.equal(teacherPost.status, 403);

    const studentToken = signToken('student1');
    const studentDel = await runAppRequest(app, 'DELETE', '/api/v1/skills/sub-skills/s1', {
      headers: { authorization: `Bearer ${studentToken}` },
    });
    assert.equal(studentDel.status, 403);
  });
});
