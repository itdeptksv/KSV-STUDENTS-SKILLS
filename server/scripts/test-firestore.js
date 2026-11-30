/**
 * test-firestore.js — Verify Firebase Admin + named Firestore database connection.
 * Run: node scripts/test-firestore.js
 *
 * Requires Application Default Credentials:
 *   gcloud auth application-default login
 * Or set GOOGLE_APPLICATION_CREDENTIALS to a service account key path.
 */
require('dotenv').config();
const { initFirebase, getDb } = require('../config/firebaseAdmin');

async function run() {
  console.log('Testing Firestore connection...');
  console.log(`  Project : ${process.env.GOOGLE_CLOUD_PROJECT}`);
  console.log(`  Database: ${process.env.FIRESTORE_DATABASE_ID}`);

  try {
    initFirebase();
    const db = getDb();

    // 1. Write a test document
    const testId = `connection_test_${Date.now()}`;
    await db.collection('_connectionTests').doc(testId).set({
      message: 'KSV Firestore connection verified',
      timestamp: new Date().toISOString(),
    });
    console.log('\n✓ Write succeeded');

    // 2. Read it back
    const snap = await db.collection('_connectionTests').doc(testId).get();
    if (!snap.exists) throw new Error('Document not found after write');
    console.log('✓ Read succeeded:', snap.data().message);

    // 3. Delete it
    await db.collection('_connectionTests').doc(testId).delete();
    console.log('✓ Delete succeeded');

    console.log('\n✅ Firestore connection to database "' + process.env.FIRESTORE_DATABASE_ID + '" is working.\n');
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Firestore connection failed:', err.message);
    if (err.message.includes('default credentials')) {
      console.error('\nTo fix: run one of the following:');
      console.error('  Option 1 (gcloud CLI):');
      console.error('    gcloud auth application-default login');
      console.error('  Option 2 (service account key):');
      console.error('    Set GOOGLE_APPLICATION_CREDENTIALS=C:\\path\\to\\serviceAccountKey.json in server\\.env\n');
    }
    process.exit(1);
  }
}

run();
