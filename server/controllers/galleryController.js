const { v4: uuidv4 } = require('uuid');
const { findAll, findById, create, update, remove } = require('../services/firestoreService');
const { ok, created, paginated } = require('../utils/response');
const audit = require('../utils/audit');
const {
  uploadBuffer,
  deleteFile,
  streamFromStorage,
  signFileUrl,
  isValidStoragePath,
  sanitizeSegment,
} = require('../services/storageService');

function hydrateAlbum(album) {
  if (!album) return album;
  if (album.coverImage && isValidStoragePath(album.coverImage)) {
    return { ...album, coverImageUrl: signFileUrl(album.coverImage) };
  }
  return album;
}

function hydrateItem(item) {
  if (!item) return item;
  const hydrated = { ...item };
  if (hydrated.filePath && isValidStoragePath(hydrated.filePath)) {
    hydrated.fileUrl = signFileUrl(hydrated.filePath);
    hydrated.downloadUrl = signFileUrl(hydrated.filePath, { download: true });
  }
  if (hydrated.thumbnailStoragePath && isValidStoragePath(hydrated.thumbnailStoragePath)) {
    hydrated.thumbnailUrl = signFileUrl(hydrated.thumbnailStoragePath);
  }
  return hydrated;
}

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
    const sliced = albums.slice(start, start + limit).map(hydrateAlbum);
    paginated(res, sliced, { total: albums.length, page, limit, pages: Math.ceil(albums.length / limit) || 1 });
  } catch (err) { next(err); }
};

exports.createAlbum = async (req, res, next) => {
  try {
    const { title, description, skillArea, academicYear, isPublic } = req.body;
    if (!title) return res.status(400).json({ success: false, message: 'Title is required' });

    const albumId = uuidv4();
    let coverImage = '';
    let coverImageUrl = '';
    let coverImageMeta = null;

    if (req.file) {
      const meta = await uploadBuffer({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        folder: `gallery/albums/${sanitizeSegment(albumId)}`,
        module: 'gallery',
        recordId: albumId,
        uploadedBy: req.user._id,
      });
      coverImage = meta.storagePath;
      coverImageUrl = meta.url;
      coverImageMeta = meta;
    }

    const album = await create('galleryAlbums', {
      title, description, skillArea, academicYear,
      coverImage, coverImageUrl,
      ...(coverImageMeta ? { coverImageMeta } : {}),
      isPublic: isPublic !== 'false',
      createdBy: req.user._id,
    }, albumId);
    created(res, hydrateAlbum(album));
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

    let oldCoverToDelete = null;
    if (req.file) {
      const meta = await uploadBuffer({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        folder: `gallery/albums/${sanitizeSegment(req.params.id)}`,
        module: 'gallery',
        recordId: req.params.id,
        uploadedBy: req.user._id,
      });
      if (existing.coverImage && isValidStoragePath(existing.coverImage)) {
        oldCoverToDelete = existing.coverImage;
      }
      updateData.coverImage = meta.storagePath;
      updateData.coverImageUrl = meta.url;
      updateData.coverImageMeta = meta;
    }

    const album = await update('galleryAlbums', req.params.id, updateData);
    if (oldCoverToDelete) await deleteFile(oldCoverToDelete);
    ok(res, hydrateAlbum(album));
  } catch (err) { next(err); }
};

exports.deleteAlbum = async (req, res, next) => {
  try {
    const album = await findById('galleryAlbums', req.params.id);
    if (!album) return res.status(404).json({ success: false, message: 'Album not found' });

    const items = await findAll('galleryItems', { album: req.params.id });
    for (const item of items) {
      if (item.filePath && isValidStoragePath(item.filePath)) await deleteFile(item.filePath);
      if (item.thumbnailStoragePath && isValidStoragePath(item.thumbnailStoragePath)) {
        await deleteFile(item.thumbnailStoragePath);
      }
      await remove('galleryItems', item._id);
    }

    if (album.coverImage && isValidStoragePath(album.coverImage)) {
      await deleteFile(album.coverImage);
    }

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
    const sliced = items.slice(start, start + limit).map(hydrateItem);
    paginated(res, sliced, { total: items.length, page, limit, pages: Math.ceil(items.length / limit) || 1 });
  } catch (err) { next(err); }
};

exports.submitItem = async (req, res, next) => {
  try {
    const { albumId } = req.params;
    const { title, caption, type, skillArea, taggedStudents, displayNameOnly, consentVerified, externalUrl, thumbnailUrl } = req.body;

    if (!title) return res.status(400).json({ success: false, message: 'Title is required' });

    if (req.user.role !== 'admin' && (!consentVerified || consentVerified === 'false')) {
      return res.status(400).json({ success: false, message: 'Consent must be verified before submission' });
    }

    const itemId = uuidv4();
    let filePath = '';
    let fileUrl = '';
    let fileMeta = null;

    if (req.file) {
      fileMeta = await uploadBuffer({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        folder: `gallery/items/${sanitizeSegment(albumId)}`,
        module: 'gallery',
        recordId: itemId,
        uploadedBy: req.user._id,
      });
      filePath = fileMeta.storagePath;
      fileUrl = fileMeta.url;
    }

    const itemData = {
      album: albumId, title, caption, type: type || 'photo', skillArea,
      filePath, fileUrl,
      ...(fileMeta ? { fileMeta } : {}),
      taggedStudents: taggedStudents || [],
      displayNameOnly: displayNameOnly !== false,
      consentVerified: req.user.role === 'admin' || consentVerified === 'true',
      status: req.user.role === 'admin' ? 'approved' : 'pending',
      submittedBy: req.user._id,
    };

    if (req.thumbnailFile) {
      const thumbMeta = await uploadBuffer({
        buffer: req.thumbnailFile.buffer,
        originalName: req.thumbnailFile.originalname,
        mimeType: req.thumbnailFile.mimetype,
        size: req.thumbnailFile.size,
        folder: `gallery/thumbnails/${sanitizeSegment(albumId)}`,
        module: 'gallery',
        recordId: itemId,
        uploadedBy: req.user._id,
      });
      itemData.thumbnailStoragePath = thumbMeta.storagePath;
      itemData.thumbnailUrl = thumbMeta.url;
    } else if (thumbnailUrl && thumbnailUrl.trim() && !thumbnailUrl.trim().startsWith('data:')) {
      itemData.thumbnailUrl = thumbnailUrl.trim();
    }

    if (externalUrl && externalUrl.trim()) {
      itemData.externalUrl = externalUrl.trim();
    }
    if (req.user.role === 'admin') {
      itemData.approvedBy = req.user._id;
      itemData.approvedAt = new Date().toISOString();
    }

    const item = await create('galleryItems', itemData, itemId);
    created(res, hydrateItem(item), req.user.role === 'admin' ? 'Item added' : 'Submitted for approval');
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
    if (externalUrl !== undefined) {
      updateData.externalUrl = (externalUrl || '').trim();
    }

    let oldThumbToDelete = null;
    if (req.thumbnailFile) {
      const thumbMeta = await uploadBuffer({
        buffer: req.thumbnailFile.buffer,
        originalName: req.thumbnailFile.originalname,
        mimeType: req.thumbnailFile.mimetype,
        size: req.thumbnailFile.size,
        folder: `gallery/thumbnails/${sanitizeSegment(existing.album)}`,
        module: 'gallery',
        recordId: req.params.id,
        uploadedBy: req.user._id,
      });
      if (existing.thumbnailStoragePath && isValidStoragePath(existing.thumbnailStoragePath)) {
        oldThumbToDelete = existing.thumbnailStoragePath;
      }
      updateData.thumbnailStoragePath = thumbMeta.storagePath;
      updateData.thumbnailUrl = thumbMeta.url;
    } else if (thumbnailUrl !== undefined && !String(thumbnailUrl).startsWith('data:')) {
      updateData.thumbnailUrl = (thumbnailUrl || '').trim();
      if (!updateData.thumbnailUrl && existing.thumbnailStoragePath && isValidStoragePath(existing.thumbnailStoragePath)) {
        oldThumbToDelete = existing.thumbnailStoragePath;
        updateData.thumbnailStoragePath = '';
      }
    }

    let oldFileToDelete = null;
    if (req.file) {
      const fileMeta = await uploadBuffer({
        buffer: req.file.buffer,
        originalName: req.file.originalname,
        mimeType: req.file.mimetype,
        size: req.file.size,
        folder: `gallery/items/${sanitizeSegment(existing.album)}`,
        module: 'gallery',
        recordId: req.params.id,
        uploadedBy: req.user._id,
      });
      if (existing.filePath && isValidStoragePath(existing.filePath)) {
        oldFileToDelete = existing.filePath;
      }
      updateData.filePath = fileMeta.storagePath;
      updateData.fileUrl = fileMeta.url;
      updateData.fileMeta = fileMeta;
    }

    const item = await update('galleryItems', req.params.id, updateData);
    if (oldFileToDelete) await deleteFile(oldFileToDelete);
    if (oldThumbToDelete) await deleteFile(oldThumbToDelete);
    ok(res, hydrateItem(item), 'Item updated');
  } catch (err) { next(err); }
};

exports.deleteItem = async (req, res, next) => {
  try {
    const item = await findById('galleryItems', req.params.id);
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });

    if (item.filePath && isValidStoragePath(item.filePath)) await deleteFile(item.filePath);
    if (item.thumbnailStoragePath && isValidStoragePath(item.thumbnailStoragePath)) {
      await deleteFile(item.thumbnailStoragePath);
    }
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
    ok(res, hydrateItem(item), 'Item approved');
  } catch (err) { next(err); }
};

exports.rejectItem = async (req, res, next) => {
  try {
    const item = await update('galleryItems', req.params.id, {
      status: 'rejected', approvedBy: req.user._id,
      approvedAt: new Date().toISOString(), rejectionReason: req.body.reason || '',
    });
    if (!item) return res.status(404).json({ success: false, message: 'Item not found' });
    ok(res, hydrateItem(item), 'Item rejected');
  } catch (err) { next(err); }
};

exports.pendingItems = async (req, res, next) => {
  try {
    let items = await findAll('galleryItems', { status: 'pending' });
    items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    ok(res, items.map(hydrateItem));
  } catch (err) { next(err); }
};

exports.serveMedia = async (req, res, next) => {
  try {
    const raw = req.query.path || req.params.filename;
    if (!raw || raw.includes('..')) {
      return res.status(400).json({ success: false, message: 'Invalid filename' });
    }
    const storagePath = raw.includes('/') ? raw : `gallery/${raw}`;
    if (!storagePath.startsWith('gallery/')) {
      return res.status(403).json({ success: false, message: 'Access denied' });
    }
    await streamFromStorage(storagePath, req, res, { download: false });
  } catch (err) { next(err); }
};
