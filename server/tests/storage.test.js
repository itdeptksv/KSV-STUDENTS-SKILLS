const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  getStorageBucketName,
} = require('../config/firebaseAdmin');
const {
  buildStoragePath,
  isValidStoragePath,
  isPublicStoragePath,
  signFileUrl,
  verifyFileSignature,
  validateFilePayload,
} = require('../services/storageService');

describe('Firebase Storage configuration & security', () => {
  it('configures the exact Firebase Storage bucket', () => {
    assert.equal(getStorageBucketName(), 'kanchi-skill-education.firebasestorage.app');
  });

  it('builds safe module-scoped storage paths', () => {
    const p = buildStoragePath('assessments/student-123', 'Evidence Report (1).pdf');
    assert.match(p, /^assessments\/student-123\/\d+-[a-f0-9]+\.pdf$/);
    assert.equal(isValidStoragePath(p), true);
    assert.equal(isValidStoragePath('../secret.txt'), false);
    assert.equal(isValidStoragePath('/etc/passwd'), false);
    assert.equal(isValidStoragePath('https://example.com/a.png'), false);
  });

  it('keeps private modules non-public and only allows submissions/gallery as public-read', () => {
    assert.equal(isPublicStoragePath('staff/u1/avatar.jpg'), false);
    assert.equal(isPublicStoragePath('students/s1/photo.png'), false);
    assert.equal(isPublicStoragePath('assessments/s1/evidence.pdf'), false);
    assert.equal(isPublicStoragePath('classroom-performances/s1/doc.pdf'), false);
    assert.equal(isPublicStoragePath('competition-performances/s1/cert.pdf'), false);
    assert.equal(isPublicStoragePath('submissions/2026/09/work.pdf'), true);
    assert.equal(isPublicStoragePath('gallery/items/a1/photo.jpg'), true);
  });

  it('issues and verifies short-lived HMAC-signed stream and download URLs', () => {
    const storagePath = 'assessments/s1/evidence.pdf';
    const viewUrl = signFileUrl(storagePath, { download: false, ttlSeconds: 60 });
    const parsed = new URL(viewUrl, 'http://localhost');
    assert.equal(parsed.pathname, '/api/v1/files/stream');
    assert.equal(parsed.searchParams.get('path'), storagePath);
    assert.equal(
      verifyFileSignature(
        parsed.searchParams.get('path'),
        parsed.searchParams.get('exp'),
        parsed.searchParams.get('sig'),
        false
      ),
      true
    );
    // Tampering path or download flag fails verification
    assert.equal(
      verifyFileSignature(
        'staff/u1/avatar.jpg',
        parsed.searchParams.get('exp'),
        parsed.searchParams.get('sig'),
        false
      ),
      false
    );
    assert.equal(
      verifyFileSignature(
        storagePath,
        parsed.searchParams.get('exp'),
        parsed.searchParams.get('sig'),
        true
      ),
      false
    );
  });

  it('validates file type and size before upload', () => {
    assert.doesNotThrow(() =>
      validateFilePayload({
        buffer: Buffer.from('hello'),
        mimetype: 'application/pdf',
        size: 5,
      })
    );
    assert.throws(
      () =>
        validateFilePayload({
          buffer: Buffer.from('bad'),
          mimetype: 'application/x-msdownload',
          size: 3,
        }),
      /Unsupported file type/
    );
  });
});
