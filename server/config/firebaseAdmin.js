const { initializeApp, getApps, cert, applicationDefault } = require('firebase-admin/app');
const { getFirestore } = require('firebase-admin/firestore');
const { getStorage } = require('firebase-admin/storage');

const DEFAULT_PROJECT_ID = 'kanchi-skill-education';
const DEFAULT_STORAGE_BUCKET = 'kanchi-skill-education.firebasestorage.app';

let db;
let storageBucket;

function getStorageBucketName() {
  return (process.env.FIREBASE_STORAGE_BUCKET || DEFAULT_STORAGE_BUCKET).trim();
}

function initFirebase() {
  if (getApps().length === 0) {
    const serviceAccountPath = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    const credential = serviceAccountPath ? cert(require(serviceAccountPath)) : applicationDefault();

    initializeApp({
      credential,
      projectId: process.env.GOOGLE_CLOUD_PROJECT || DEFAULT_PROJECT_ID,
      storageBucket: getStorageBucketName(),
    });
  }

  db = getFirestore(process.env.FIRESTORE_DATABASE_ID || 'kanchiskilleducation');
  db.settings({ ignoreUndefinedProperties: true });
  storageBucket = getStorage().bucket(getStorageBucketName());
  return db;
}

function getDb() {
  if (!db) initFirebase();
  return db;
}

function getBucket() {
  if (!storageBucket) initFirebase();
  return storageBucket;
}

module.exports = { initFirebase, getDb, getBucket, getStorageBucketName };
