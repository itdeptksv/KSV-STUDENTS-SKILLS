const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const app = require('../app');

function runAppRequest(method, url) {
  return new Promise((resolve) => {
    const req = new EventEmitter();
    req.method = method;
    req.url = url;
    req.originalUrl = url;
    req.headers = { host: 'localhost' };
    req.socket = { remoteAddress: '127.0.0.1' };
    req.connection = req.socket;

    const headers = {};
    const res = new EventEmitter();
    res.statusCode = 200;
    res.setHeader = (k, v) => { headers[k.toLowerCase()] = v; };
    res.getHeader = (k) => headers[k.toLowerCase()];
    res.removeHeader = (k) => { delete headers[k.toLowerCase()]; };
    res.getHeaders = () => headers;
    res.writeHead = (code, hdrs) => {
      res.statusCode = code;
      if (hdrs) Object.entries(hdrs).forEach(([k, v]) => res.setHeader(k, v));
    };
    const chunks = [];
    res.write = (c) => { if (c) chunks.push(Buffer.from(c)); return true; };
    res.end = (c) => {
      if (c) chunks.push(Buffer.from(c));
      resolve({
        status: res.statusCode,
        headers,
        body: Buffer.concat(chunks).toString('utf8'),
      });
    };

    app.handle(req, res);
  });
}

describe('Production audit fixes verification', () => {
  it('sets img-src with self, data:, and blob: in Helmet CSP and excludes /api from SPA fallback', async () => {
    const res = await runAppRequest('GET', '/api/v1/health');
    assert.equal(res.status, 200);
    const csp = res.headers['content-security-policy'] || '';
    assert.match(csp, /img-src 'self' data: blob:/);
    assert.match(csp, /media-src 'self' blob:/);

    const missingApi = await runAppRequest('GET', '/api/v1/nonexistent-route');
    assert.equal(missingApi.status, 404);
  });

  it('handles unauthenticated public requests in skillController without TypeError 500', async () => {
    const fsPath = require.resolve('../services/firestoreService');
    const originalExports = require.cache[fsPath].exports;
    require.cache[fsPath].exports = {
      ...originalExports,
      findAll: async (col) => {
        if (col === 'skillAreas') {
          return [
            { _id: 'a1', name: 'Academic', isActive: true },
            { _id: 'a2', name: 'Digital', isActive: false },
          ];
        }
        if (col === 'subSkills') {
          return [
            { _id: 's1', skillArea: 'a1', name: 'Reading', order: 1, isActive: true },
            { _id: 's2', skillArea: 'a2', name: 'Coding', order: 2, isActive: false },
          ];
        }
        return [];
      },
    };

    try {
      delete require.cache[require.resolve('../controllers/skillController')];
      const freshCtrl = require('../controllers/skillController');

      const makeRes = () => {
        const out = { statusCode: 200, body: null };
        return {
          status(code) { out.statusCode = code; return this; },
          json(data) { out.body = data; return this; },
          _out: out,
        };
      };
      const nextErr = (err) => { throw err; };

      const res1 = makeRes();
      await freshCtrl.listAreas({ query: {} }, res1, nextErr);
      assert.equal(res1._out.statusCode, 200);
      assert.equal(res1._out.body.data.length, 1);

      const res2 = makeRes();
      await freshCtrl.listAreas({ query: { active: 'false' } }, res2, nextErr);
      assert.equal(res2._out.statusCode, 200);
      assert.equal(res2._out.body.data.length, 2);

      const res3 = makeRes();
      await freshCtrl.listSubSkills({ query: { active: 'false' } }, res3, nextErr);
      assert.equal(res3._out.statusCode, 200);
      assert.equal(res3._out.body.data.length, 2);
    } finally {
      require.cache[fsPath].exports = originalExports;
      delete require.cache[require.resolve('../controllers/skillController')];
    }
  });
});
