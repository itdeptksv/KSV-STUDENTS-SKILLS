import { useEffect, useState, useCallback } from 'react';
import { gallery as galleryApi, skills as skillsApi, academic } from '../../services';
import Button from '../../components/common/Button';
import Badge from '../../components/common/Badge';
import EmptyState from '../../components/common/EmptyState';
import { PageLoader } from '../../components/common/Spinner';
import Modal from '../../components/common/Modal';
import Input from '../../components/common/Input';
import Select from '../../components/common/Select';
import { useForm, useWatch } from 'react-hook-form';
import { fileToDataUrl } from '../../services/indexedDb';
import {
  Plus, CheckCircle, XCircle, Image, Video, Play, Trash2, Edit2 as Edit, Eye,
  X as XIcon, Upload, Monitor, Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../../context/AuthContext';

const IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp';
const VIDEO_ACCEPT = 'video/mp4,video/webm,video/quicktime,video/x-matroska';

function revoke(url) {
  if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
}

// External video URL helpers (YouTube, Vimeo, direct MP4/WEBM)
const YT_REGEX = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{6,})/;
const VIMEO_ID_REGEX = /vimeo\.com\/(\d+)/;
const DIRECT_VIDEO_REGEX = /(^data:video\/)|\.(mp4|webm|mov|mkv)(\?|$)/i;

function normalizeExternalUrl(url) {
  if (!url) return { embedUrl: '', kind: '', valid: false, original: url };
  const trimmed = url.trim();
  if (!trimmed) return { embedUrl: '', kind: '', valid: false, original: url };

  const ytMatch = trimmed.match(YT_REGEX);
  if (ytMatch) {
    return { embedUrl: `https://www.youtube-nocookie.com/embed/${ytMatch[1]}`, kind: 'youtube', valid: true, original: trimmed };
  }

  const vMatch = trimmed.match(VIMEO_ID_REGEX);
  if (vMatch) {
    return { embedUrl: `https://player.vimeo.com/video/${vMatch[1]}`, kind: 'vimeo', valid: true, original: trimmed };
  }

  if (DIRECT_VIDEO_REGEX.test(trimmed)) {
    return { embedUrl: trimmed, kind: 'direct', valid: true, original: trimmed };
  }

  return { embedUrl: '', kind: '', valid: false, original: trimmed };
}

function isValidExternalVideoUrl(url) {
  return normalizeExternalUrl(url).valid;
}

function getYouTubeId(url) {
  const m = (url || '').trim().match(YT_REGEX);
  return m ? m[1] : '';
}

function youtubeThumb(id) {
  return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : '';
}

// Extract a still frame from an uploaded video file and return it as a JPEG
// data URL. Resolves to '' if the frame cannot be captured (caller falls back
// to a play-icon placeholder, never a blank area).
function generateVideoThumbnail(file) {
  return new Promise((resolve) => {
    if (!file || !file.type?.startsWith('video/')) { resolve(''); return; }
    let settled = false;
    const done = (val) => { if (!settled) { settled = true; resolve(val); } };
    let url = '';
    try { url = URL.createObjectURL(file); } catch { done(''); return; }
    const video = document.createElement('video');
    video.preload = 'auto';
    video.muted = true;
    video.playsInline = true;
    const cleanup = () => { try { URL.revokeObjectURL(url); } catch { /* ignore */ } };
    const capture = () => {
      try {
        const w = video.videoWidth || 640;
        const h = video.videoHeight || 360;
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        canvas.getContext('2d').drawImage(video, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.7);
        cleanup();
        done(dataUrl);
      } catch { cleanup(); done(''); }
    };
    video.onloadeddata = () => {
      try { video.currentTime = Math.min(1, video.duration || 0.1); } catch { capture(); }
    };
    video.onseeked = capture;
    video.onerror = () => { cleanup(); done(''); };
    video.src = url;
    // Safety timeout so a stuck load never blocks the UI.
    setTimeout(() => { if (!settled) { cleanup(); done(''); } }, 6000);
  });
}

function ConfirmModal({ open, onClose, onConfirm, title, message, confirmLabel = 'Delete', loading = false }) {
  if (!open) return null;
  return (
    <Modal open={open} onClose={onClose} title={title} size="sm">
      <p className="text-slate-700 mb-6">{message}</p>
      <div className="flex justify-end gap-3">
        <Button variant="secondary" type="button" onClick={onClose} disabled={loading}>
          Cancel
        </Button>
        <Button type="button" onClick={onConfirm} loading={loading} disabled={loading}>
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}

export default function GalleryAdminPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [albums, setAlbums] = useState([]);
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [albumModal, setAlbumModal] = useState(false);
  const [editAlbumModal, setEditAlbumModal] = useState(false);
  const [submitModal, setSubmitModal] = useState(false);
  const [editItemModal, setEditItemModal] = useState(false);
  const [viewingAlbum, setViewingAlbum] = useState(null);
  const [editingAlbum, setEditingAlbum] = useState(null);
  const [editingItem, setEditingItem] = useState(null);
  const [albumItems, setAlbumItems] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [lightbox, setLightbox] = useState(null);

  const [delAlbumConfirm, setDelAlbumConfirm] = useState(null);
  const [delItemConfirm, setDelItemConfirm] = useState(null);

  const [skillAreas, setSkillAreas] = useState([]);
  const [years, setYears] = useState([]);
  const [tab, setTab] = useState('albums');

  // File preview states
  const [coverFile, setCoverFile] = useState(null);
  const [coverPreview, setCoverPreview] = useState(null);
  const [itemFile, setItemFile] = useState(null);
  const [itemPreview, setItemPreview] = useState(null);
  const [itemThumbnail, setItemThumbnail] = useState(null);
  const [thumbFileData, setThumbFileData] = useState(null);
  const [thumbFile, setThumbFile] = useState(null);
  const [thumbRemoved, setThumbRemoved] = useState(false);

  const albumForm = useForm({ defaultValues: { title: '', description: '', skillArea: '', academicYear: '', isPublic: true } });
  const editAlbumForm = useForm();
  const itemForm = useForm({ defaultValues: { title: '', type: 'photo', caption: '', skillArea: '', externalUrl: '' } });
  const editItemForm = useForm();
  const itemType = useWatch({ control: itemForm.control, name: 'type' });
  const editType = useWatch({ control: editItemForm.control, name: 'type' });

  useEffect(() => {
    Promise.all([skillsApi.listAreas(), academic.listYears()])
      .then(([a, y]) => { setSkillAreas(a.data.data || []); setYears(y.data.data || []); });
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [a, p] = await Promise.all([
        galleryApi.listAlbums(),
        user?.role === 'admin' ? galleryApi.pendingItems() : Promise.resolve({ data: { data: [] } }),
      ]);
      setAlbums(a.data.data || []);
      setPending(p.data.data || []);
    } catch { toast.error('Failed to load albums'); }
    finally { setLoading(false); }
  }, [user]);

  useEffect(() => { load(); }, [load]);

  const loadAlbumItems = useCallback(async (album) => {
    setViewingAlbum(album);
    setAlbumItems([]);
    setItemsLoading(true);
    try {
      const r = await galleryApi.listItems(album._id);
      setAlbumItems(r.data.data || []);
    } catch { toast.error('Failed to load album items'); }
    finally { setItemsLoading(false); }
  }, []);

  const areaOptions = skillAreas.map((a) => ({ value: a._id, label: a.name }));
  const yearOptions = years.map((y) => ({ value: y._id, label: y.label }));
  const typeOptions = ['photo', 'video'].map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }));

  const isImageUrl = (url) => /\.(jpe?g|png|webp|gif)(\?|$)/i.test(url || '');
  const isVideoUrl = (url) => /\.(mp4|webm|mov|mkv)(\?|$)/i.test(url || '');

  // ── Album create ──
  const handleCoverChange = (file) => {
    setCoverFile(file);
    revoke(coverPreview);
    setCoverPreview(file ? URL.createObjectURL(file) : null);
  };

  const handleCoverRemove = () => {
    setCoverFile(null);
    revoke(coverPreview);
    setCoverPreview(null);
  };

  const onCreateAlbum = async (values) => {
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', values.title);
      if (values.description) fd.append('description', values.description);
      if (values.skillArea) fd.append('skillArea', values.skillArea);
      if (values.academicYear) fd.append('academicYear', values.academicYear);
      fd.append('isPublic', String(values.isPublic !== 'false'));
      if (coverFile) fd.append('coverImage', coverFile);

      await galleryApi.createAlbum(fd);
      toast.success('Album created');
      setAlbumModal(false);
      albumForm.reset();
      setCoverFile(null);
      revoke(coverPreview);
      setCoverPreview(null);
      load();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to create album'); }
    finally { setSaving(false); }
  };

  // ── Album edit ──
  const openEditAlbum = (album) => {
    setEditingAlbum(album);
    editAlbumForm.reset({
      title: album.title, description: album.description || '',
      skillArea: album.skillArea || '', academicYear: album.academicYear || '',
      isPublic: album.isPublic !== false,
    });
    setCoverFile(null);
    revoke(coverPreview);
    setCoverPreview(album.coverImageUrl || null);
    setEditAlbumModal(true);
  };

  const onUpdateAlbum = async (values) => {
    if (!editingAlbum) return;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('title', values.title);
      if (values.description !== undefined) fd.append('description', values.description);
      if (values.skillArea) fd.append('skillArea', values.skillArea);
      if (values.academicYear) fd.append('academicYear', values.academicYear);
      fd.append('isPublic', String(values.isPublic !== 'false'));
      if (coverFile) fd.append('coverImage', coverFile);

      await galleryApi.updateAlbum(editingAlbum._id, fd);
      toast.success('Album updated');
      const refreshed = editingAlbum;
      setEditAlbumModal(false);
      setEditingAlbum(null);
      setCoverFile(null);
      revoke(coverPreview);
      setCoverPreview(null);
      load();
      loadAlbumItems(refreshed);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to update album'); }
    finally { setSaving(false); }
  };

  const handleDeleteAlbum = async (album) => {
    setDelAlbumConfirm(album);
  };
  const confirmDeleteAlbum = async () => {
    if (!delAlbumConfirm) return;
    setSaving(true);
    try {
      await galleryApi.deleteAlbum(delAlbumConfirm._id);
      toast.success('Album deleted');
      setDelAlbumConfirm(null);
      load();
      if (viewingAlbum && viewingAlbum._id === delAlbumConfirm._id) setViewingAlbum(null);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to delete album'); }
    finally { setSaving(false); }
  };

  // ── Item add ──
  const handleItemFileChange = (file) => {
    setItemFile(file);
    revoke(itemPreview);
    setItemPreview(file ? URL.createObjectURL(file) : null);
    if (file && file.type?.startsWith('video/')) {
      setItemThumbnail(null);
      generateVideoThumbnail(file).then((thumb) => setItemThumbnail(thumb || null));
    } else {
      setItemThumbnail(null);
    }
  };
  const handleItemFileRemove = () => {
    setItemFile(null);
    revoke(itemPreview);
    setItemPreview(null);
    setItemThumbnail(null);
  };

  // ── Manual video thumbnail (image) ──
  const handleThumbFileChange = (file) => {
    if (!file) { setThumbFileData(null); setThumbFile(null); return; }
    setThumbRemoved(false);
    setThumbFile(file);
    fileToDataUrl(file).then((dataUrl) => setThumbFileData(dataUrl || null)).catch(() => setThumbFileData(null));
  };
  const handleThumbRemove = () => {
    setThumbFileData(null);
    setThumbFile(null);
    setThumbRemoved(true);
  };

  // Resolve the thumbnail to persist. A manual upload wins; otherwise a
  // generated frame / YouTube thumbnail is used; an explicit removal clears it.
  const resolveThumb = (values, existing) => {
    if (thumbRemoved) return '';
    if (thumbFileData) return thumbFileData;
    const ytId = getYouTubeId(values.externalUrl);
    if (itemFile && itemFile.type?.startsWith('video/')) return itemThumbnail || existing?.thumbnailUrl || '';
    if (ytId) return youtubeThumb(ytId);
    if (values.externalUrl && values.externalUrl.trim()) return '';
    const hadYt = getYouTubeId(existing?.externalUrl);
    if (hadYt && !ytId) return '';
    return existing?.thumbnailUrl || '';
  };

  const openAddItem = (album) => {
    setViewingAlbum(album);
    itemForm.reset({ title: '', type: 'photo', caption: '', skillArea: '', externalUrl: '' });
    setItemFile(null);
    revoke(itemPreview);
    setItemPreview(null);
    setItemThumbnail(null);
    setThumbFileData(null);
    setThumbRemoved(false);
    setSubmitModal(true);
  };

  const onSubmitItem = async (values) => {
    if (!viewingAlbum) return;

    // Validation before setting saving state
    if (values.type === 'video') {
      const hasUrl = values.externalUrl && values.externalUrl.trim();
      const urlValid = hasUrl ? isValidExternalVideoUrl(values.externalUrl) : false;
      if (!hasUrl && !itemFile) {
        toast.error('Provide an external video URL or upload a video file.');
        return;
      }
      if (hasUrl && !urlValid) {
        toast.error('Invalid video URL. Supported: YouTube, Vimeo, or direct MP4/WEBM.');
        return;
      }
    } else {
      if (!itemFile) {
        toast.error('Please upload an image file.');
        return;
      }
    }

    setSaving(true);
    try {

      const fd = new FormData();
      fd.append('title', values.title);
      fd.append('type', values.type);
      if (values.caption) fd.append('caption', values.caption);
      if (values.skillArea) fd.append('skillArea', values.skillArea);
      if (values.externalUrl && values.externalUrl.trim()) fd.append('externalUrl', values.externalUrl.trim());
      if (itemFile) fd.append('file', itemFile);
      if (thumbFile && !thumbRemoved) fd.append('thumbnail', thumbFile);
      fd.append('thumbnailUrl', resolveThumb(values, null));

      await galleryApi.submitItem(viewingAlbum._id, fd);
      toast.success('Item added');
      setSubmitModal(false);
      itemForm.reset();
      setItemFile(null);
      revoke(itemPreview);
      setItemPreview(null);
      loadAlbumItems(viewingAlbum);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to add item'); }
    finally { setSaving(false); }
  };

  // ── Item edit ──
  const openEditItem = (item) => {
    setEditingItem(item);
    editItemForm.reset({
      _id: item._id,
      title: item.title || '', caption: item.caption || '',
      type: item.type || 'photo', skillArea: item.skillArea || '',
      externalUrl: item.externalUrl || '',
    });
    setItemFile(null);
    revoke(itemPreview);
    setItemPreview(item.fileUrl || null);
    setItemThumbnail(item.thumbnailUrl || youtubeThumb(getYouTubeId(item.externalUrl)) || null);
    setThumbFileData(null);
    setThumbRemoved(false);
    setEditItemModal(true);
  };

  const onUpdateItem = async (values) => {
    const item = editingItem;
    if (!item) return;

    const hasExistingMedia = item.fileUrl || item.externalUrl || item.filePath;
    // Validation before setting saving state
    if (values.type === 'video') {
      const hasUrl = values.externalUrl && values.externalUrl.trim();
      const urlValid = hasUrl ? isValidExternalVideoUrl(values.externalUrl) : false;
      if (!hasUrl && !itemFile && !hasExistingMedia) {
        toast.error('Provide an external video URL or upload a video file.');
        return;
      }
      if (hasUrl && !urlValid) {
        toast.error('Invalid video URL. Supported: YouTube, Vimeo, or direct MP4/WEBM.');
        return;
      }
    } else {
      if (!itemFile && !hasExistingMedia) {
        toast.error('Please upload an image file.');
        return;
      }
    }

    setSaving(true);
    try {

      const fd = new FormData();
      fd.append('title', values.title);
      if (values.caption !== undefined) fd.append('caption', values.caption);
      fd.append('type', values.type);
      if (values.skillArea) fd.append('skillArea', values.skillArea);
      // Always send the external URL field so a cleared value removes the
      // saved URL. An empty string clears it; a non-empty value replaces it.
      fd.append('externalUrl', (values.externalUrl || '').trim());
      if (itemFile) fd.append('file', itemFile);
      if (thumbFile && !thumbRemoved) fd.append('thumbnail', thumbFile);
      fd.append('thumbnailUrl', resolveThumb(values, item));

      await galleryApi.updateItem(item._id, fd);
      toast.success('Item updated');
      setEditItemModal(false);
      setEditingItem(null);
      setItemFile(null);
      revoke(itemPreview);
      setItemPreview(null);
      loadAlbumItems(viewingAlbum);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to update item'); }
    finally { setSaving(false); }
  };

  const handleDeleteItem = (item) => {
    setDelItemConfirm(item);
  };
  const confirmDeleteItem = async () => {
    if (!delItemConfirm) return;
    setSaving(true);
    try {
      await galleryApi.deleteItem(delItemConfirm._id);
      toast.success('Item deleted');
      setDelItemConfirm(null);
      loadAlbumItems(viewingAlbum);
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to delete item'); }
    finally { setSaving(false); }
  };

  const openLightbox = (item) => { setLightbox(item); };

  if (loading) return <PageLoader />;

  return (
    <div>
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => { setViewingAlbum(null); setTab('albums'); }}
          className="text-left"
          title="Go to Albums"
        >
          <h1 className="text-2xl font-bold text-slate-800 transition-colors hover:text-primary">Gallery</h1>
          <p className="text-sm text-slate-500">Manage albums and the student work inside them.</p>
        </button>
        <div className="flex items-center gap-3">
          {isAdmin && (
            <Button
              className="transition-all duration-150 active:scale-95 motion-reduce:transform-none"
              onClick={() => { setViewingAlbum(null); setAlbumModal(true); albumForm.reset(); setCoverFile(null); revoke(coverPreview); setCoverPreview(null); }}
            >
              <Plus size={16} />New Album
            </Button>
          )}
          <Button
            variant="outline"
            className="transition-all duration-150 active:scale-95 motion-reduce:transform-none"
            onClick={() => { setViewingAlbum(null); setTab('albums'); }}
          >
            {tab === 'albums' ? 'Albums' : 'View Albums'}
          </Button>
        </div>
      </div>

      {viewingAlbum ? (
        // ── Album item view ──
        <>
          <div className="mb-6">
            <button onClick={() => setViewingAlbum(null)} className="text-primary hover:text-primary/80 text-sm mb-2 inline-flex items-center gap-1 transition-all duration-150 active:scale-95 motion-reduce:transform-none">
              <XIcon size={14} /> Back to Albums
            </button>
            <div className="mt-2 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between animate-entrance-slide">
              <div>
                <h2 className="text-xl font-semibold text-slate-800">{viewingAlbum.title}</h2>
                {viewingAlbum.description && <p className="text-slate-500 text-sm">{viewingAlbum.description}</p>}
              </div>
              <div className="flex items-center gap-2">
                {viewingAlbum.skillArea && <Badge variant="gray" size="sm">{skillAreas.find((a) => a._id === viewingAlbum.skillArea)?.name || viewingAlbum.skillArea}</Badge>}
                {viewingAlbum.academicYear && <Badge variant="gray" size="sm">{years.find((y) => y._id === viewingAlbum.academicYear)?.label || viewingAlbum.academicYear}</Badge>}
              </div>
            </div>
            <div className="mt-4 flex items-center gap-3 animate-entrance-slide delay-1">
              <Button className="transition-all duration-150 active:scale-95 motion-reduce:transform-none" onClick={() => openAddItem(viewingAlbum)}><Plus size={14} />Add Item</Button>
              {isAdmin && (
                <>
                  <Button variant="outline" className="transition-all duration-150 active:scale-95 motion-reduce:transform-none" onClick={() => openEditAlbum(viewingAlbum)}><Edit size={14} />Edit Album</Button>
                  <Button variant="destructive" size="sm" className="transition-all duration-150 active:scale-95 motion-reduce:transform-none" onClick={() => handleDeleteAlbum(viewingAlbum)}><Trash2 size={14} />Delete</Button>
                </>
              )}
            </div>
          </div>

          {itemsLoading ? <PageLoader className="my-8" /> : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {albumItems.length === 0 ? (
                <EmptyState title="No items in this album" description="Add images or videos to this album." />
              ) : (
                albumItems.map((item, i) => {
                  const mediaUrl = item.type === 'video'
                    ? (item.externalUrl || item.fileUrl || null)
                    : (item.fileUrl || item.externalUrl || null);
                  const hasMedia = !!mediaUrl;
                  const info = hasMedia ? normalizeExternalUrl(mediaUrl) : { embedUrl: '', kind: '', valid: false };
                  const isVideoItem = info.kind !== '';
                  const image = hasMedia && !isVideoItem && (isImageUrl(mediaUrl) || item.type === 'photo');
                  const ytThumb = info.kind === 'youtube' ? youtubeThumb(getYouTubeId(mediaUrl)) : '';
                  const thumb = item.thumbnailUrl || ytThumb || '';
                  return (
                    <div
                      key={item._id}
                      onClick={() => { if (image || isVideoItem) openLightbox({ ...item, url: mediaUrl, kind: info.kind }); }}
                      className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-transform duration-150 hover-lift active:scale-[0.99] motion-reduce:transform-none animate-stagger"
                      style={{ animationDelay: `${Math.min(i, 16) * 55}ms` }}
                    >
                      <div
                        className="relative h-48 overflow-hidden bg-slate-900"
                        onClick={(e) => { e.stopPropagation(); if (image || isVideoItem) openLightbox({ ...item, url: mediaUrl, kind: info.kind }); }}
                      >
                        {isVideoItem ? (
                          <>
                            {thumb ? (
                              <img src={thumb} alt={item.title} className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
                            ) : (
                              <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                                <Video size={32} className="text-slate-300" />
                              </div>
                            )}
                            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                              <span className="flex items-center justify-center w-12 h-12 rounded-full bg-black/60 text-white shadow-lg">
                                <Play size={22} className="ml-0.5" fill="currentColor" />
                              </span>
                            </div>
                          </>
                        ) : image ? (
                          <img src={mediaUrl} alt={item.title} className="w-full h-full object-cover cursor-pointer transition-transform duration-500 group-hover:scale-105 motion-reduce:transform-none" />
                        ) : (
                          <div className="w-full h-full bg-slate-100 flex items-center justify-center">
                            <Image size={32} className="text-slate-400" />
                          </div>
                        )}
                        <div className="absolute top-2 right-2 flex gap-1">
                          {isAdmin && (
                            <button onClick={(e) => { e.stopPropagation(); openEditItem(item); }} className="p-1.5 bg-white/90 rounded hover:bg-white text-slate-700 transition-transform duration-150 active:scale-90 motion-reduce:transform-none" title="Edit item">
                              <Edit size={14} />
                            </button>
                          )}
                          <button onClick={(e) => { e.stopPropagation(); if (image || isVideoItem) openLightbox({ ...item, url: mediaUrl, kind: info.kind }); }} className="p-1.5 bg-white/90 rounded hover:bg-white text-slate-700 transition-transform duration-150 active:scale-90 motion-reduce:transform-none" title="Preview">
                            <Eye size={14} />
                          </button>
                        </div>
                      </div>
                      <div className="p-3">
                        <p className="text-sm font-medium text-slate-800 line-clamp-1">{item.title}</p>
                        {item.caption && <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">{item.caption}</p>}
                        <div className="mt-2 flex items-center justify-between">
                          <span className="text-[10px] uppercase font-bold text-slate-400">{item.type}</span>
                          {isAdmin && (
                            <button onClick={(e) => { e.stopPropagation(); handleDeleteItem(item); }} className="p-1 text-red-500 hover:bg-red-50 rounded" title="Delete item">
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}
        </>
      ) : tab === 'pending' ? (
        // ── Pending approval view ──
        pending.length === 0 ? <EmptyState title="No pending items" /> : (
          <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-xs uppercase">
                <tr>{['Title', 'Type', 'Album', 'Submitted By', 'Actions'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                ))}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pending.map((item) => (
                  <tr key={item._id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-medium text-slate-800">{item.title}</td>
                    <td className="px-4 py-3 text-slate-500 capitalize">{item.type}</td>
                    <td className="px-4 py-3 text-slate-500">{item.album?.title || 'Album'}</td>
                    <td className="px-4 py-3 text-slate-500">{item.submittedBy?.name || '—'}</td>
                    <td className="px-4 py-3">
                      <div className="flex gap-1">
                        <button onClick={() => galleryApi.approveItem(item._id).then(() => { toast.success('Approved'); load(); })} className="p-1.5 hover:bg-green-50 rounded text-green-600"><CheckCircle size={15} /></button>
                        <button onClick={() => { const reason = prompt('Rejection reason:'); if (reason !== null) galleryApi.rejectItem(item._id, { reason }).then(() => { toast.success('Rejected'); load(); }); }} className="p-1.5 hover:bg-red-50 rounded text-red-600"><XCircle size={15} /></button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )
      ) : (
        // ── Albums grid ──
        albums.length === 0 ? <EmptyState title="No albums yet" description="Create a new album to get started." /> : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {albums.map((album, i) => {
              const cover = album.coverImageUrl || album.coverImage;
              const area = album.skillArea
                ? (skillAreas.find((a) => a._id === album.skillArea)?.name || album.skillArea)
                : '';
              const year = album.academicYear
                ? (years.find((y) => y._id === album.academicYear)?.label || album.academicYear)
                : '';
              return (
                <div
                  key={album._id}
                  onClick={() => loadAlbumItems(album)}
                  className="group flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm transition-transform duration-150 hover-lift active:scale-[0.99] motion-reduce:transform-none animate-stagger"
                  style={{ animationDelay: `${Math.min(i, 16) * 55}ms` }}
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                    {cover ? (
                      <img
                        src={cover}
                        alt={album.title}
                        loading="lazy"
                        className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center">
                        <Image size={32} className="text-slate-300" />
                      </div>
                    )}
                    <Badge variant={album.isPublic ? 'green' : 'gray'} className="absolute left-3 top-3 shadow-sm">
                      {album.isPublic ? 'Public' : 'Private'}
                    </Badge>
                    <div className="absolute right-3 top-3 flex gap-1">
                      <button
                        onClick={(e) => { e.stopPropagation(); loadAlbumItems(album); }}
                        className="rounded-lg bg-white/90 p-1.5 text-slate-700 shadow-sm hover:bg-white"
                        title="View items"
                      >
                        <Monitor size={14} />
                      </button>
                      {isAdmin && (
                        <button
                          onClick={(e) => { e.stopPropagation(); openEditAlbum(album); }}
                          className="rounded-lg bg-white/90 p-1.5 text-slate-700 shadow-sm hover:bg-white"
                          title="Edit album"
                        >
                          <Edit size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="line-clamp-1 text-base font-semibold text-slate-800 transition-colors group-hover:text-primary">
                      {album.title || 'Untitled album'}
                    </h3>
                    {album.description && (
                      <p className="mt-1 line-clamp-2 text-sm text-slate-500">{album.description}</p>
                    )}
                    {(area || year) && (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {area && <Badge variant="primary" size="sm">{area}</Badge>}
                        {year && <Badge variant="gray" size="sm">{year}</Badge>}
                      </div>
                    )}
                    <div className="mt-auto flex flex-wrap items-center gap-2 pt-4">
                      <Button size="sm" onClick={(e) => { e.stopPropagation(); openAddItem(album); }}>
                        <Plus size={13} />Add Item
                      </Button>
                      {isAdmin && (
                        <>
                          <Button size="sm" variant="outline" onClick={(e) => { e.stopPropagation(); openEditAlbum(album); }}>
                            <Edit size={13} />
                          </Button>
                          <Button size="sm" variant="destructive" onClick={(e) => { e.stopPropagation(); handleDeleteAlbum(album); }}>
                            <Trash2 size={13} />
                          </Button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      )}

      {/* ── New Album Modal ── */}
      <Modal open={albumModal} onClose={() => { setAlbumModal(false); albumForm.reset(); setCoverFile(null); revoke(coverPreview); setCoverPreview(null); }} title="New Album" size="md">
        <form onSubmit={albumForm.handleSubmit(onCreateAlbum)} className="space-y-5">
          <Input label="Title" required {...albumForm.register('title', { required: true })} />
          <Input label="Description" {...albumForm.register('description')} />
          <Select label="Skill Area" options={areaOptions} placeholder="Select skill area" {...albumForm.register('skillArea')} />
          <Select label="Academic Year" options={yearOptions} placeholder="Select academic year" {...albumForm.register('academicYear')} />
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-700">Thumbnail Image <span className="text-red-500 ml-0.5">*</span></label>
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center hover:border-blue-500 transition-colors cursor-pointer relative group">
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleCoverChange(file);
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {coverPreview ? (
                <div className="relative">
                  <img src={coverPreview} alt="Preview" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                  <button type="button" onClick={handleCoverRemove} className="absolute -right-1 -top-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600" title="Remove image">
                    <XIcon size={12} />
                  </button>
                </div>
              ) : (
                <>
                  <Upload size={24} className="text-slate-400 mb-2" />
                  <span className="text-sm text-slate-500">Upload thumbnail (JPG, PNG, WEBP)</span>
                </>
              )}
              <p className="text-xs text-slate-400 mt-2">16:9 thumbnail preview</p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2">
            <input
              id="isPublic"
              type="checkbox"
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              {...albumForm.register('isPublic')}
            />
            <label htmlFor="isPublic" className="text-sm text-slate-700">Make album public</label>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="secondary" type="button" onClick={() => { setAlbumModal(false); albumForm.reset(); setCoverFile(null); revoke(coverPreview); setCoverPreview(null); }}>Cancel</Button>
            <Button type="submit" loading={saving}>Create</Button>
          </div>
        </form>
      </Modal>

      {/* ── Edit Album Modal ── */}
      <Modal open={editAlbumModal} onClose={() => { setEditAlbumModal(false); setEditingAlbum(null); setCoverFile(null); revoke(coverPreview); setCoverPreview(null); }} title="Edit Album" size="md">
        <form onSubmit={editAlbumForm.handleSubmit(onUpdateAlbum)} className="space-y-5">
          <Input label="Title" required {...editAlbumForm.register('title', { required: true })} />
          <Input label="Description" {...editAlbumForm.register('description')} />
          <Select label="Skill Area" options={areaOptions} placeholder="Select skill area" {...editAlbumForm.register('skillArea')} />
          <Select label="Academic Year" options={yearOptions} placeholder="Select academic year" {...editAlbumForm.register('academicYear')} />
          <div className="flex items-center gap-2 mt-2">
            <input
              id="editIsPublic"
              type="checkbox"
              className="rounded border-slate-300 text-blue-600 focus:ring-blue-500"
              {...editAlbumForm.register('isPublic')}
            />
            <label htmlFor="editIsPublic" className="text-sm text-slate-700">Make album public</label>
          </div>
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-700">Replace Thumbnail Image</label>
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center hover:border-blue-500 transition-colors cursor-pointer relative group">
              <input
                type="file"
                accept={IMAGE_ACCEPT}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleCoverChange(file);
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {coverPreview ? (
                <div className="relative">
                  <img src={coverPreview} alt="Preview" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                  <button type="button" onClick={handleCoverRemove} className="absolute -right-1 -top-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600" title="Remove image">
                    <XIcon size={12} />
                  </button>
                </div>
              ) : (
                <>
                  <Upload size={24} className="text-slate-400 mb-2" />
                  <span className="text-sm text-slate-500">Upload thumbnail (JPG, PNG, WEBP)</span>
                </>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="secondary" type="button" onClick={() => { setEditAlbumModal(false); setEditingAlbum(null); setCoverFile(null); revoke(coverPreview); setCoverPreview(null); }}>Cancel</Button>
            <Button type="submit" loading={saving}>Update</Button>
          </div>
        </form>
      </Modal>

      {/* ── Add / Edit Item Modal ── */}
      <Modal open={submitModal} onClose={() => { setSubmitModal(false); itemForm.reset(); setItemFile(null); revoke(itemPreview); setItemPreview(null); }} title={viewingAlbum ? `Add Item to "${viewingAlbum.title}"` : 'Add Item'} size="md">
        <form onSubmit={itemForm.handleSubmit(onSubmitItem)} className="space-y-5">
          <Input label="Title" required {...itemForm.register('title', { required: true })} />
          <Select label="Type" required options={typeOptions} {...itemForm.register('type', { required: true })} />
          <Input label="Caption" {...itemForm.register('caption')} />
          <Select label="Skill Area" options={areaOptions} placeholder="Select skill area" {...itemForm.register('skillArea')} />
          <Input label="External Video URL" {...itemForm.register('externalUrl')} placeholder="https://..." />
          {itemType === 'video' && (
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-700">Upload Video Thumbnail <span className="text-xs font-normal text-slate-400">(optional)</span></label>
              <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center hover:border-blue-500 transition-colors cursor-pointer relative group">
                <input
                  type="file"
                  accept={IMAGE_ACCEPT}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleThumbFileChange(f); }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                {(thumbFileData || itemThumbnail) && !thumbRemoved ? (
                  <div className="relative">
                    <img src={thumbFileData || itemThumbnail} alt="Video thumbnail" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                    <button type="button" onClick={handleThumbRemove} className="absolute -right-1 -top-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600" title="Remove thumbnail">
                      <XIcon size={12} />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload size={24} className="text-slate-400 mb-2" />
                    <span className="text-sm text-slate-500">Upload thumbnail (JPG, PNG, WEBP)</span>
                  </>
                )}
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-700">Media File</label>
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center hover:border-blue-500 transition-colors cursor-pointer relative group">
              <input
                type="file"
                accept={`${IMAGE_ACCEPT},${VIDEO_ACCEPT}`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleItemFileChange(file);
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {itemThumbnail ? (
                <div className="relative">
                  <img src={itemThumbnail} alt="Video thumbnail" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                  <button type="button" onClick={handleItemFileRemove} className="absolute -right-1 -top-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600" title="Remove file">
                    <XIcon size={12} />
                  </button>
                </div>
              ) : itemPreview ? (
                <div className="relative">
                  {isVideoUrl(itemPreview) || itemFile?.type?.startsWith('video/') ? (
                    <video src={itemPreview} className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                  ) : (
                    <img src={itemPreview} alt="Preview" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                  )}
                  <button type="button" onClick={handleItemFileRemove} className="absolute -right-1 -top-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600" title="Remove file">
                    <XIcon size={12} />
                  </button>
                </div>
              ) : (
                <>
                  <Upload size={24} className="text-slate-400 mb-2" />
                  <span className="text-sm text-slate-500">Image or video (JPG, PNG, WEBP, MP4, WEBM)</span>
                </>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="secondary" type="button" onClick={() => { setSubmitModal(false); itemForm.reset(); setItemFile(null); revoke(itemPreview); setItemPreview(null); }}>Cancel</Button>
            <Button type="submit" loading={saving}>Save Item</Button>
          </div>
        </form>
      </Modal>

      {/* ── Edit Item Modal ── */}
      <Modal open={editItemModal} onClose={() => { setEditItemModal(false); setEditingItem(null); setItemFile(null); revoke(itemPreview); setItemPreview(null); }} title="Edit Item" size="md">
        <form onSubmit={editItemForm.handleSubmit(onUpdateItem)} className="space-y-5">
          <Input label="Title" required {...editItemForm.register('title', { required: true })} />
          <Select label="Type" required options={typeOptions} {...editItemForm.register('type', { required: true })} />
          <Input label="Caption" {...editItemForm.register('caption')} />
          <Select label="Skill Area" options={areaOptions} placeholder="Select skill area" {...editItemForm.register('skillArea')} />
          <Input label="External Video URL" {...editItemForm.register('externalUrl')} placeholder="https://..." />
          {editType === 'video' && (
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium text-slate-700">Upload Video Thumbnail <span className="text-xs font-normal text-slate-400">(optional)</span></label>
              <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center hover:border-blue-500 transition-colors cursor-pointer relative group">
                <input
                  type="file"
                  accept={IMAGE_ACCEPT}
                  onChange={(e) => { const f = e.target.files?.[0]; if (f) handleThumbFileChange(f); }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
                {(thumbFileData || itemThumbnail) && !thumbRemoved ? (
                  <div className="relative">
                    <img src={thumbFileData || itemThumbnail} alt="Video thumbnail" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                    <button type="button" onClick={handleThumbRemove} className="absolute -right-1 -top-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600" title="Remove thumbnail">
                      <XIcon size={12} />
                    </button>
                  </div>
                ) : (
                  <>
                    <Upload size={24} className="text-slate-400 mb-2" />
                    <span className="text-sm text-slate-500">Leave blank to keep existing thumbnail</span>
                  </>
                )}
              </div>
            </div>
          )}
          <div className="flex flex-col gap-2">
            <label className="text-sm font-medium text-slate-700">Replace Media File</label>
            <div className="border-2 border-dashed border-slate-300 rounded-lg p-4 flex flex-col items-center justify-center hover:border-blue-500 transition-colors cursor-pointer relative group">
              <input
                type="file"
                accept={`${IMAGE_ACCEPT},${VIDEO_ACCEPT}`}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleItemFileChange(file);
                }}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
              {itemThumbnail ? (
                <div className="relative">
                  <img src={itemThumbnail} alt="Video thumbnail" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                  <button type="button" onClick={handleItemFileRemove} className="absolute -right-1 -top-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600" title="Remove file">
                    <XIcon size={12} />
                  </button>
                </div>
              ) : itemPreview ? (
                <div className="relative">
                  {isVideoUrl(itemPreview) || itemFile?.type?.startsWith('video/') ? (
                    <video src={itemPreview} className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                  ) : (
                    <img src={itemPreview} alt="Preview" className="w-32 h-32 object-cover rounded-lg border border-slate-200" />
                  )}
                  <button type="button" onClick={handleItemFileRemove} className="absolute -right-1 -top-1 bg-red-500 text-white rounded-full p-1 hover:bg-red-600" title="Remove file">
                    <XIcon size={12} />
                  </button>
                </div>
              ) : (
                <>
                  <Upload size={24} className="text-slate-400 mb-2" />
                  <span className="text-sm text-slate-500">Leave blank to keep existing media</span>
                </>
              )}
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button variant="secondary" type="button" onClick={() => { setEditItemModal(false); setEditingItem(null); setItemFile(null); revoke(itemPreview); setItemPreview(null); }}>Cancel</Button>
            <Button type="submit" loading={saving}>Update Item</Button>
          </div>
        </form>
      </Modal>

      {/* ── Delete Album Confirm ── */}
      <ConfirmModal
        open={!!delAlbumConfirm}
        onClose={() => setDelAlbumConfirm(null)}
        onConfirm={confirmDeleteAlbum}
        title="Delete Album"
        message={`Are you sure you want to delete "${delAlbumConfirm?.title}"? All items in this album will be removed permanently.`}
        confirmLabel="Delete Album"
        loading={saving}
      />

      {/* ── Delete Item Confirm ── */}
      <ConfirmModal
        open={!!delItemConfirm}
        onClose={() => setDelItemConfirm(null)}
        onConfirm={confirmDeleteItem}
        title="Delete Item"
        message={`Are you sure you want to delete "${delItemConfirm?.title}"? This cannot be undone.`}
        confirmLabel="Delete Item"
        loading={saving}
      />

      {/* ── Lightbox ── */}
      <Modal open={!!lightbox} onClose={() => setLightbox(null)} title={lightbox?.title || ''} size="lg">
        <div className="flex flex-col items-center gap-3">
          {lightbox && lightbox.kind === 'youtube' ? (
            <iframe
              className="w-full max-w-2xl max-h-[60vh]"
              src={normalizeExternalUrl(lightbox.url).embedUrl}
              title={lightbox.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            />
          ) : lightbox && lightbox.kind === 'vimeo' ? (
            <iframe
              className="w-full max-w-2xl max-h-[60vh]"
              src={normalizeExternalUrl(lightbox.url).embedUrl}
              title={lightbox.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
            />
          ) : lightbox && lightbox.kind === 'direct' ? (
            <video src={lightbox.url} className="w-full max-w-2xl max-h-[60vh] object-contain" controls autoPlay />
          ) : lightbox && lightbox.url ? (
            <img src={lightbox.url} alt={lightbox.title} className="w-full max-w-2xl max-h-[60vh] object-contain" />
          ) : null}
        </div>
      </Modal>

      {saving && (
        <div className="fixed inset-0 z-60 bg-black/40 flex items-center justify-center">
          <div className="bg-white p-4 rounded-lg flex items-center gap-3">
            <Loader2 size={20} className="animate-spin" />
            <span className="text-slate-700 font-medium">Saving...</span>
          </div>
        </div>
      )}
    </div>
  );
}
