import { initializeApp, getApps } from 'firebase/app';
import { getDatabase } from 'firebase/database';

const DEFAULT_DATABASE_URL = 'https://kanchi-skill-education-default-rtdb.asia-southeast1.firebasedatabase.app';

const isValidDatabaseUrl = (url) =>
  typeof url === 'string' && /^https:\/\/[a-z0-9.-]+\.(firebaseio\.com|firebasedatabase\.app)\/?$/i.test(url.trim());

const rawDatabaseUrl = (import.meta.env.VITE_FIREBASE_DATABASE_URL || '').trim();
if (rawDatabaseUrl && !isValidDatabaseUrl(rawDatabaseUrl)) {
  console.warn(
    `[Firebase] Invalid VITE_FIREBASE_DATABASE_URL ("${rawDatabaseUrl}"). Falling back to default Realtime Database URL.`
  );
}

const databaseURL = isValidDatabaseUrl(rawDatabaseUrl) ? rawDatabaseUrl : DEFAULT_DATABASE_URL;

const firebaseConfig = {
  apiKey:            import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain:        (import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || '').trim() || 'kanchi-skill-education.firebaseapp.com',
  projectId:         (import.meta.env.VITE_FIREBASE_PROJECT_ID || '').trim() || 'kanchi-skill-education',
  storageBucket:     (import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || '').trim() || 'kanchi-skill-education.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId:             import.meta.env.VITE_FIREBASE_APP_ID,
  databaseURL,
};

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);

export const rtdb = getDatabase(app, databaseURL);
export default app;