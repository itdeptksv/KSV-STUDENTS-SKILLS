const { initializeApp, getApps, cert, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');

let db;

function initFirebase() {
  if (getApps().length === 0) {
    const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    const credential = serviceAccountPath ? cert(require(serviceAccountPath)) : applicationDefault();

    initializeApp({
      credential,
      projectId: process.env.GOOGLE_CLOUD_PROJECT || 'kanchi-skill-education',
    });
  }

  db = getFirestore(process.env.FIRESTORE_DATABASE_ID || 'kanchiskilleducation');
  db.settings({ ignoreUndefinedProperties: true });
  return db;
}

function getDb() {
  if (!db) initFirebase();
  return db;
}

module.exports = { initFirebase, getDb };
