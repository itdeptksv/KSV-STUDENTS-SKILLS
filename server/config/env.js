const crypto = require('crypto');

const MIN_SECRET_LENGTH = 32;

const validateEnv = () => {
  const isProd = process.env.NODE_ENV === 'production';

  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.trim().length < MIN_SECRET_LENGTH) {
    if (isProd) {
      throw new Error('FATAL: JWT_SECRET environment variable must be set (minimum 32 characters) in production.');
    }
    process.env.JWT_SECRET = crypto.randomBytes(48).toString('hex');
    console.warn('WARNING: JWT_SECRET not set — generated an ephemeral development secret for this process.');
  }

  if (!process.env.JWT_REFRESH_SECRET || process.env.JWT_REFRESH_SECRET.trim().length < MIN_SECRET_LENGTH) {
    if (isProd) {
      throw new Error('FATAL: JWT_REFRESH_SECRET environment variable must be set (minimum 32 characters) in production.');
    }
    process.env.JWT_REFRESH_SECRET = crypto.randomBytes(48).toString('hex');
    console.warn('WARNING: JWT_REFRESH_SECRET not set — generated an ephemeral development refresh secret for this process.');
  }

  if (!process.env.GOOGLE_CLOUD_PROJECT) {
    process.env.GOOGLE_CLOUD_PROJECT = 'kanchi-skill-education';
  }
  if (!process.env.FIRESTORE_DATABASE_ID) {
    process.env.FIRESTORE_DATABASE_ID = 'kanchiskilleducation';
  }
  if (!process.env.FIREBASE_STORAGE_BUCKET) {
    process.env.FIREBASE_STORAGE_BUCKET = 'kanchi-skill-education.firebasestorage.app';
  }
};

module.exports = validateEnv;
