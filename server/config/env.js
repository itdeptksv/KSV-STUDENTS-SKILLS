const validateEnv = () => {
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'ksv_dev_jwt_secret_change_in_production_32chars';
    console.warn('WARNING: JWT_SECRET not set — using insecure default. Set it in server/.env for production.');
  }
  if (!process.env.JWT_REFRESH_SECRET) {
    process.env.JWT_REFRESH_SECRET = 'ksv_dev_refresh_secret_change_in_production_32c';
    console.warn('WARNING: JWT_REFRESH_SECRET not set — using insecure default.');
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
