const { getDb } = require('../config/firebaseAdmin');
const { v4: uuidv4 } = require('uuid');

function docToObj(snap) {
  if (!snap.exists) return null;
  return { _id: snap.id, ...snap.data() };
}

function snapToArr(querySnap) {
  return querySnap.docs.map((d) => ({ _id: d.id, ...d.data() }));
}

async function findById(collection, id) {
  const snap = await getDb().collection(collection).doc(id).get();
  return docToObj(snap);
}

async function findOne(collection, filters = {}) {
  let ref = getDb().collection(collection);
  for (const [key, val] of Object.entries(filters)) {
    ref = ref.where(key, '==', val);
  }
  const snap = await ref.limit(1).get();
  if (snap.empty) return null;
  return { _id: snap.docs[0].id, ...snap.docs[0].data() };
}

async function findAll(collection, filters = {}, opts = {}) {
  let ref = getDb().collection(collection);
  for (const [key, val] of Object.entries(filters)) {
    if (val !== undefined && val !== null) ref = ref.where(key, '==', val);
  }
  if (opts.orderBy) ref = ref.orderBy(opts.orderBy, opts.orderDir || 'asc');
  const snap = await ref.get();
  return snapToArr(snap);
}

async function create(collection, data, id) {
  const docId = id || uuidv4();
  const doc = { ...data, _id: docId, createdAt: new Date().toISOString() };
  await getDb().collection(collection).doc(docId).set(doc);
  return doc;
}

async function update(collection, id, data) {
  const ref = getDb().collection(collection).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const updated = { ...snap.data(), ...data, _id: id, updatedAt: new Date().toISOString() };
  await ref.set(updated);
  return updated;
}

async function remove(collection, id) {
  const ref = getDb().collection(collection).doc(id);
  const snap = await ref.get();
  if (!snap.exists) return null;
  const data = { _id: snap.id, ...snap.data() };
  await ref.delete();
  return data;
}

async function countDocs(collection, filters = {}) {
  let ref = getDb().collection(collection);
  for (const [key, val] of Object.entries(filters)) {
    if (val !== undefined && val !== null) ref = ref.where(key, '==', val);
  }
  const snap = await ref.count().get();
  return snap.data().count;
}

module.exports = { findById, findOne, findAll, create, update, remove, countDocs };
