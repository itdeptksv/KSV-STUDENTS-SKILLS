const fs = require('fs');
const path = require('path');
const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created, paginated } = require('../utils/response');
const audit = require('../utils/audit');

const UPLOAD_ROOT = process.env.UPLOAD_DIR || 'uploads';
const GALLERY_DIR = path.join(UPLOAD_ROOT, 'gallery');

const ensureGalleryDir = () => {
  if (!fs.existsSync(GALLERY_DIR)) fs.mkdirSync(GALLERY_DIR, { recursive: true });
};

const galleryFilePath = (filename) => path.join(GALLERY_DIR, filename);

const mediaUrl = (req, filename) => `${req.protocol}://${req.get('host')}/api/gallery/media/${filename}`;

const mimeFor = (filename) => {
  const ext = path.extname(filename).toLowerCase();
  const map = {
    '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.webp': 'image/webp', '.gif': 'image/gif',
    '.mp4': 'video/mp4', '.mov': 'video/quicktime', '.webm': 'video/webm',
    '.mkv': 'video/x-matroska',
  };
  return map[ext] || 'application/octet-stream';
};

const deleteStoredFile = (filename) => {
  if (!filename) return false;
  try {
    const file = galleryFilePath(filename);
    if (fs.existsSync(file)) {
      fs.unlinkSync(file);
      return true;
    }
  } catch (err) {
    console.warn('Failed to delete stored gallery file', filename, err.message);
  }
  return false;
};

exports.listAlbums = async (req, res, next) => {
  try {
    let albums = await findAll('galleryAlbums');
    const isPublicView = !req.user || ['student', 'parent'].includes(req.user?.role);
    if (isPublicView) albums = albums.filter((a) => a.isPublic);
    if (req.query.skillArea) albums = albums.filter((a) => a.skillArea === req.query.skillArea);
    albums.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const start = (page - 1) * limit;
    paginated(res, albums.slice(start, start + limit), { total: albums.length, page, limit, pages: Math.ceil(albums.length / limit) || 1 });
  } catch (err) { next(err); }
};

exports.createAlbum = async (req, res, next) => {
  try {
    const { title, description, skillArea, academicYear, isPublic } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Title is required' });

    let coverImage = '', coverImageUrl = '';
    if (req.file) {
      ensureGalleryDir();
      coverImage = req.file.filename;
      coverImageUrl = mediaUrl(req, coverImage);
    }

    const album = await create('galleryAlbums', {
      title, description, skillArea, academicYear,
      coverImage, coverImageUrl,
      isPublic: isPublic !== 'false',
      createdBy: req.user._id,
    });
    created(res, album);
  } catch (err) { next(err); }
};

exports.updateAlbum = async (req, res, next) => {
  try {
    const existing = await findById('galleryAlbums', req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Album not found' });

    const { title, description, skillArea, academicYear, isPublic } = req.body;
    const updateData = {
      title, description, skillArea, academicYear,
      isPublic: isPublic !== 'false',
      updatedAt: new Date().toISOString(),
    };

    if (req.file) {
      ensureGalleryDir();
      // Replace thumbnail: remove the old stored file when safe.
      if (existing.coverImage) deleteStoredFile(existing.coverImage);
      updateData.coverImage = req.file.filename;
      updateData.coverImageUrl = mediaUrl(req, req.file.filename);
    }

    const album = await update('galleryAlbums', req.params.id, updateData);
    ok(res, album);
  } catch (err) { next(err); }
};

exports.deleteAlbum = async (req, res, next) => {
  try {
    const album = await findById('galleryAlbums', req.params.id);
    if (!album) return res.status(404).json({ success: false, message: 'Album not found' });

    // Remove all items in the album and their stored media files.
    const items = await findAll('galleryItems', { album: req.params.id });
    for (const item of items) {
      if (item.filePath) deleteStoredFile(item.filePath);
      await remove('galleryItems', item._id);
    }

    // Remove the album thumbnail when safe.
    if (album.coverImage) deleteStoredFile(album.coverImage);

    await remove('galleryAlbums', req.params.id);
    await audit(req.user._id, 'DELETE_GALLERY_ALBUM', 'GalleryAlbum', req.params.id, null, req.ip);
    ok(res, null, 'Album deleted');
  } catch (err) { next(err); }
};

exports.listItems = async (req, res, next) => {
  try {
    let items = await findAll('galleryItems', { album: req.params.albumId });
    const isPublicView = !req.user || ['student', 'parent'].includes(req.user?.role);
    if (isPublicView) items = items.filter((i) => i.status === 'approved');
    if (req.query.type) items = items.filter((i) => i.type === req.query.type);
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    const page = parseInt(req.query.page, 10) || 1;
    const limit = parseInt(req.query.limit, 10) || 20;
    const start = (page - 1) * limit;
    paginated(res, items.slice(start, start + limit), { total: items.length, page, limit, pages: Math.ceil(items.length / limit) || 1 });
  } catch (err) { next(err); }
};

exports.submitItem = async (req, res, next) => {
  try {
    const { albumId } = req.params;
    const { title, caption, type, skillArea, taggedStudents, displayNameOnly, consentVerified, externalUrl, thumbnailUrl } = req.body;

    if (!title) return res.status(400).json({ success: false, message: 'Title is required' });

    // Consent verification is required for non-admin submissions.
    if (req.user.role !== 'admin' && (!consentVerified || consentVerified === 'false')) {
      return res.status(400).json({ success: false, message: 'Consent must be verified before submission' });
    }

    let filePath = '', fileUrl = '';
    if (req.file) {
      ensureGalleryDir();
      filePath = req.file.filename;
      fileUrl = mediaUrl(req, filePath);
    }

    const itemData = {
      album: albumId, title, caption, type: type || 'photo', skillArea,
      filePath, fileUrl,
      taggedStudents: taggedStudents || [],
      displayNameOnly: displayNameOnly !== false,
      consentVerified: req.user.role === 'admin' || consentVerified === 'true',
      status: req.user.role === 'admin' ? 'approved' : 'pending',
      submittedBy: req.user._id,
    };
    // Persist the external video URL only when provided. Passing `undefined`
    // to Firestore throws, so the field is added conditionally.
    if (externalUrl && externalUrl.trim()) {
      itemData.externalUrl = externalUrl.trim();
    }
    if (thumbnailUrl && thumbnailUrl.trim()) {
      itemData.thumbnailUrl = thumbnailUrl.trim();
    }
    if (req.user.role === 'admin') {
      itemData.approvedBy = req.user._id;
      itemData.approvedAt = new Date().toISOString();
    }

    const item = await create('galleryItems', itemData);
    created(res, item, req.user.role === 'admin' ? 'Item added' : 'Submitted for approval');
  } catch (err) { next(err); }
};

exports.updateItem = async (req, res, next) => {
  try {
    const existing = await findById('galleryItems', req.params.id);
    if (!existing) return res.status(404).json({ success: false, message: 'Item not found' });

    const { title, caption, type, skillArea, externalUrl, thumbnailUrl } = req.body;
    const updateData = {
      title, caption, type, skillArea,
      updatedAt: new Date().toISOString(),
    };
    // Persist the submitted external URL so clearing the field removes the
    // saved value. An empty string clears it; a non-empty value replaces it.
    if (externalUrl !== undefined) {
      updateData.externalUrl = (externalUrl || '').trim();
    }
    // Persist the video thumbnail so clearing/replacing it is reflected.
    if (thumbnailUrl !== undefined) {
      updateData.thumbnailUrl = (thumbnailUrl || '').trim();
    }

    if (req.file) {
      ensureGalleryDir();
      // Replace media: remove the old stored file only after successful replacement.
      if (existing.filePath) deleteStoredFile(existing.filePath);
      updateData.filePath = req.file.filename;
      updateData.fileUrl = mediaUrl(req, req.file.filename);
    }

    const item = await update('galleryItems', req.params.id, updateData);
    ok(res, item, 'Item updated');
  } catch (err) { next(err); }
};

exports.deleteItem = async (req, res, next) => {
  try {
    const item = await findById('galleryItems', req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    if (item.filePath) deleteStoredFile(item.filePath);
    await remove('galleryItems', req.params.id);
    await audit(req.user._id, 'DELETE_GALLERY_ITEM', 'GalleryItem', req.params.id, null, req.ip);
    ok(res, null, 'Item deleted');
  } catch (err) { next(err); }
};

exports.approveItem = async (req, res, next) => {
  try {
    const item = await update('galleryItems', req.params.id, {
      status: 'approved', approvedBy: req.user._id, approvedAt: new Date().toISOString(),
    });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    await update('galleryAlbums', item.album, { isPublic: true });
    await audit(req.user._id, 'APPROVE_GALLERY', 'GalleryItem', item._id, null, req.ip);
    ok(res, item, 'Item approved');
  } catch (err) { next(err); }
};

exports.rejectItem = async (req, res, next) => {
  try {
    const item = await update('galleryItems', req.params.id, {
      status: 'rejected', approvedBy: req.user._id,
      approvedAt: new Date().toISOString(), rejectionReason: req.body.reason || '',
    });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    ok(res, item, 'Item rejected');
  } catch (err) { next(err); }
};

exports.pendingItems = async (req, res, next) => {
  try {
    let items = await findAll('galleryItems', { status: 'pending' });
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    ok(res, items);
  } catch (err) { next(err); }
};

exports.serveMedia = async (req, res, next) => {
  try {
    const filename = req.params.filename;
    if (!filename || /(\.\.|\/)/.test(filename)) {
      return res.status(400).json({ success: false, message: 'Invalid filename' });
    }
    const file = galleryFilePath(filename);
    if (!fs.existsSync(file)) return res.status(404).json({ success: false, message: 'Media not found' });
    const stat = fs.statSync(file);
    res.setHeader('Content-Type', mimeFor(filename));
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=31536000');
    fs.createReadStream(file).pipe(res);
  } catch (err) { next(err); }
};
