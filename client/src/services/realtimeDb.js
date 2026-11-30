import { ref, set, get, onValue, off, serverTimestamp } from 'firebase/database';
import { rtdb } from '../config/firebase';

/**
 * Write an arbitrary value at `path`.
 * Returns a Promise that resolves when the write is acknowledged.
 */
export const writeRtdb = (path, value) => set(ref(rtdb, path), value);

/**
 * Read once from `path`.
 * Returns a Promise that resolves with the snapshot value (or null).
 */
export const readRtdb = async (path) => {
  const snap = await get(ref(rtdb, path));
  return snap.exists() ? snap.val() : null;
};

/**
 * Subscribe to live updates at `path`.
 * Returns an unsubscribe function.
 */
export const subscribeRtdb = (path, callback) => {
  const r = ref(rtdb, path);
  onValue(r, (snap) => callback(snap.exists() ? snap.val() : null));
  return () => off(r);
};

/**
 * Write a server-timestamped ping under `_ping/<uid>`.
 * Used by the settings page connectivity check.
 */
export const writePing = (uid) =>
  writeRtdb(`_ping/${uid}`, { at: serverTimestamp(), uid });
