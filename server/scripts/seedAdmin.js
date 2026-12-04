const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const validateEnv = require('../config/env');
const { getDb } = require('../config/firebaseAdmin');

async function seedAdmin() {
  validateEnv();

  const name = (process.env.SEED_ADMIN_NAME || 'admin').trim();
  const email = (process.env.SEED_ADMIN_EMAIL || 'admin@gmail.com').trim().toLowerCase();
  const password = process.env.SEED_ADMIN_PASSWORD || process.argv[2] || '';

  if (!password) {
    throw new Error('Pass password as argument or set SEED_ADMIN_PASSWORD (e.g. node seedAdmin.js <password>)');
  }

  const db = getDb();
  const users = db.collection('users');

  const existing = await users.where('email', '==', email).limit(1).get();
  if (!existing.empty) {
    console.log('Admin already exists. No changes made:', email);
    return;
  }

  const hashedPassword = await bcrypt.hash(password, 12);
  const adminId = crypto.randomUUID();
  const adminDoc = {
    _id: adminId,
    name,
    email,
    password: hashedPassword,
    role: 'admin',
    phone: null,
    photo: null,
    isActive: true,
    assignedClasses: [],
    assignedSkillAreas: [],
    assignedSubSkills: [],
    refreshTokens: [],
    createdAt: new Date().toISOString(),
  };

  await users.doc(adminId).set(adminDoc);
  console.log('Admin successfully seeded!');
  console.log('Database:', process.env.FIRESTORE_DATABASE_ID);
  console.log('Email:', email);
  console.log('Document ID:', adminId);
}

seedAdmin().catch((error) => {
  console.error('Admin seeding failed:', error.message || error);
  process.exitCode = 1;
});
