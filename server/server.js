require('dotenv').config();
const validateEnv = require('./config/env');
const { initFirebase } = require('./config/firebaseAdmin');
const app = require('./app');

validateEnv();

const PORT = process.env.PORT || 5000;

try {
  initFirebase();
  console.log(`Firestore connected — project: ${process.env.GOOGLE_CLOUD_PROJECT}, database: ${process.env.FIRESTORE_DATABASE_ID}`);
  app.listen(PORT, () => {
    console.log(`Kanchi Skill Education server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
  });
} catch (err) {
  console.error('Failed to start server:', err.message);
  process.exit(1);
}
