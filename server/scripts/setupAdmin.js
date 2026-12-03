require('dotenv').config();
const bcrypt = require('bcryptjs');
const validateEnv = require('../config/env');
const { initFirebase } = require('../config/firebaseAdmin');
const { findOne, create } = require('../services/firestoreService');

async function setupAdmin() {
  const setupToken = process.argv[2];
  const name = (process.argv[3] || '').trim();
  const email = (process.argv[4] || '').trim().toLowerCase();
  const password = process.argv[5] || '';

  if (!setupToken || !name || !email || !password) {
    console.error('Usage: node scripts/setupAdmin.js <ADMIN_SETUP_TOKEN> <name> <email> <password>');
    process.exit(1);
  }
  if (!process.env.ADMIN_SETUP_TOKEN || setupToken !== process.env.ADMIN_SETUP_TOKEN) {
    console.error('Invalid setup token');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('Password must be at least 8 characters');
    process.exit(1);
  }

  validateEnv();
  initFirebase();

  const existing = await findOne('users', { role: 'admin' });
  if (existing) {
    console.log('Admin already exists:', existing.email);
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const admin = await create('users', {
    name,
    email,
    password: hashedPassword,
    role: 'admin',
    isActive: true,
    assignedClasses: [],
    assignedSkillAreas: [],
  });
  console.log('Admin created in Firestore:', admin.email);
}

setupAdmin().catch((err) => {
  console.error('Failed to setup admin:', err.message);
  process.exit(1);
});
