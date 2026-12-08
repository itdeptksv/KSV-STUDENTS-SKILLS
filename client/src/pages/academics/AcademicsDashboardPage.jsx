import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { academic as academicApi, submissions as submissionsApi } from '../../services';
import { useAuth } from '../../context/AuthContext';
import Card from '../../components/common/Card';
import Badge from '../../components/common/Badge';
import Button from '../../components/common/Button';
import Select from '../../components/common/Select';
import Input from '../../components/common/Input';
import Modal from '../../components/common/Modal';
import ConfirmDialog from '../../components/common/ConfirmDialog';
import EmptyState from '../../components/common/EmptyState';
import { PageLoader } from '../../components/common/Spinner';
import StudentAvatar from '../../components/students/StudentAvatar';
import {
  FileText, Image, Plus, Upload, Video, X, Pencil, Trash2,
  BookOpen, ChevronLeft, Download, Calendar,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { formatDate } from '../../utils/helpers';
import { getSubmissionFileUrl, normalizeSubmissionFiles } from '../../utils/submissionFiles';

const MONTHS = [
  'January','February','March','April','May','June',
  'July','August','September','October','November','December',
].map((label, index) => ({ value: String(index + 1), label }));

const ALLOWED_TYPES = [
  'image/jpeg', 'image/png', 'image/webp', 'image/gif',
  'application/pdf',
  'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'video/mp4', 'video/quicktime', 'video/webm',
  'audio/mpeg', 'audio/mp3', 'audio/wav', 'audio/ogg', 'audio/aac', 'audio/mp4',
];
const MAX_FILE_SIZE = 50 * 1024 * 1024;
const MAX_FILES = 200;

/* Spine colour palette — one per month, navy/gold/teal theme */
const SPINE_COLORS = [
  '#1e3a5f','#162d4a','#0f2240','#1a4a6e',
  '#c8a84b','#a8893a','#0d9488','#0b7a70',
  '#2a5298','#1e3a5f','#c8a84b','#162d4a',
];

const fileTypeIcon = (file) => {
  if (file.type?.startsWith('image/') || file.mimeType?.startsWith('image/'))
    return <Image size={15} className="text-green-600" />;
  if (file.type === 'application/pdf' || file.mimeType === 'application/pdf')
    return <FileText size={15} className="text-red-600" />;
  if (file.type?.startsWith('video/') || file.mimeType?.startsWith('video/'))
    return <Video size={15} className="text-blue-600" />;
  return <FileText size={15} className="text-slate-400" />;
};

const fileError = (file) => {
  if (!ALLOWED_TYPES.includes(file.type)) return 'Unsupported file type. Use Image, PDF, Word, Excel, Audio, or Video.';
  if (file.size > MAX_FILE_SIZE) return 'Files must be 50 MB or smaller.';
  return '';
};

/* ── Single book on the shelf ── */
function BookCard({ month, fileCount, entryCount, isOpen, onClick, spineColor }) {
  const isEmpty = entryCount === 0;
  return (
    <button
      className={`bs-book${isOpen ? ' bs-book--open' : ''}${isEmpty ? ' bs-book--empty' : ''}`}
      onClick={onClick}
      aria-label={`${month.label} — ${entryCount} entr${entryCount === 1 ? 'y' : 'ies'}, ${fileCount} file${fileCount === 1 ? '' : 's'}. Click to open.`}
      aria-pressed={isOpen}
      style={{ '--spine-color': spineColor }}
    >
      {/* 3-D spine (left edge) */}
      <span className="bs-book__spine" aria-hidden="true">
        <span className="bs-book__spine-text">{month.label.slice(0, 3).toUpperCase()}</span>
      </span>

      {/* Front cover */}
      <span className="bs-book__cover" aria-hidden="true">
        {/* gold top band */}
        <span className="bs-book__cover-band" />
        {/* brand title — always visible on closed cover */}
        <span className="bs-book__cover-brand">
          <span className="bs-book__cover-brand-k">Kanchi</span>
          <span className="bs-book__cover-brand-r">Reads</span>
        </span>
        {/* thin gold rule */}
        <span className="bs-book__cover-rule" />
        {/* month name */}
        <span className="bs-book__cover-month">{month.label}</span>
        {/* counts */}
        <span className="bs-book__cover-counts">
          <span>{entryCount} entr{entryCount === 1 ? 'y' : 'ies'}</span>
          <span className="bs-book__cover-dot">·</span>
          <span>{fileCount} file{fileCount === 1 ? '' : 's'}</span>
        </span>
        {isEmpty && <span className="bs-book__cover-empty">No work yet</span>}
        {/* gold bottom band */}
        <span className="bs-book__cover-band bs-book__cover-band--bottom" />
      </span>

      {/* Pages block (visible when open) */}
      <span className="bs-book__pages" aria-hidden="true" />
    </button>
  );
}

/* ── Month detail panel (shown after book opens) ── */
function MonthDetail({
  month, yearLabel, submissions, listLoading,
  batchGroups, isAdmin, saving, deletingBatch,
  onEditBatch, onDeleteBatch,
  onReplaceFile, onDeleteFile, replacingFileId,
  onClose, renderFile,
}) {
  return (
    <div className="bs-detail" role="region" aria-label={`${month.label} student work`}>
      {/* Header */}
      <div className="bs-detail__header">
        <button className="bs-detail__back" onClick={onClose} aria-label="Back to bookshelf">
          <ChevronLeft size={18} />
          <span>Bookshelf</span>
        </button>
        <div className="bs-detail__title-wrap">
          <BookOpen size={20} className="bs-detail__title-icon" />
          <h2 className="bs-detail__title">{month.label}</h2>
          {yearLabel && <span className="bs-detail__year-chip">{yearLabel}</span>}
        </div>
        <span className="bs-detail__count">
          {submissions.length} submission{submissions.length !== 1 ? 's' : ''}
        </span>
      </div>

      {/* Admin batch manager */}
      {isAdmin && batchGroups.length > 0 && (
        <div className="bs-detail__batches">
          <p className="bs-detail__batches-label">Upload batches</p>
          <div className="divide-y divide-slate-100">
            {batchGroups.map((batch) => (
              <div key={batch.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <p className="text-sm text-slate-700">
                  {batch.fileCount} file{batch.fileCount !== 1 ? 's' : ''} · {formatDate(batch.createdAt)}
                </p>
                <div className="flex gap-2">
                  <Button type="button" variant="secondary" size="sm"
                    disabled={saving || deletingBatch}
                    onClick={() => onEditBatch(batch)}>
                    Edit/Update
                  </Button>
                  <Button type="button" variant="danger" size="sm"
                    disabled={saving || deletingBatch}
                    onClick={() => onDeleteBatch(batch)}>
                    Delete
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submissions list */}
      {listLoading ? (
        <div className="flex min-h-48 items-center justify-center"><PageLoader /></div>
      ) : !submissions.length ? (
        <EmptyState
          title="No student work yet"
          description="Uploaded work for this month will appear here."
        />
      ) : (
        <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
          {submissions.map((submission) => {
            const student = submission.student || {};
            const cls = submission.class || {};
            return (
              <article key={submission._id} className="flex flex-wrap items-center justify-between gap-4 px-4 py-4">
                <div className="flex min-w-[200px] items-center gap-3">
                  <StudentAvatar student={student} size="sm" showName={false} />
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-800">{student.name || 'Unassigned work'}</p>
                    <p className="text-xs text-slate-500">
                      {cls.name || 'No class'}{student.admissionNumber ? ` · ${student.admissionNumber}` : ''}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-slate-400">{formatDate(submission.createdAt)}</span>
                  {normalizeSubmissionFiles(submission).map((file, idx) => {
                    const fileKey = file.id || file.fileName || file.originalName || String(idx);
                    const isReplacing = replacingFileId === `${submission._id}:${fileKey}`;
                    return (
                      <div key={`${submission._id}-${idx}`}
                        className="flex items-center gap-2 rounded-lg bg-slate-50 px-2 py-1.5">
                        {renderFile(file)}
                        <span className="max-w-40 truncate text-xs text-slate-600">{file.originalName}</span>
                        {isAdmin && (
                          <span className="flex items-center gap-0.5">
                            <button type="button" disabled={saving || isReplacing}
                              onClick={() => onReplaceFile(submission._id, file)}
                              className="rounded p-1 text-slate-500 hover:bg-white hover:text-primary disabled:opacity-50"
                              title="Replace file" aria-label={`Replace ${file.originalName}`}>
                              <Pencil size={13} />
                            </button>
                            <button type="button" disabled={saving || deletingBatch}
                              onClick={() => onDeleteFile(submission._id, file)}
                              className="rounded p-1 text-slate-500 hover:bg-white hover:text-red-600 disabled:opacity-50"
                              title="Delete file" aria-label={`Delete ${file.originalName}`}>
                              <Trash2 size={13} />
                            </button>
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   Main page
   ══════════════════════════════════════════════════════════ */
export default function AcademicsDashboardPage() {
  const { user } = useAuth();
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedMonth, setSelectedMonth] = useState(() => String(new Date().getMonth() + 1));
  const [files, setFiles] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [listLoading, setListLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [yearModalOpen, setYearModalOpen] = useState(false);
  const [savingYear, setSavingYear] = useState(false);
  const [yearDraft, setYearDraft] = useState({ label: '', startDate: '', endDate: '' });
  const [editingBatchId, setEditingBatchId] = useState('');
  const [batchToDelete, setBatchToDelete] = useState(null);
  const [deletingBatch, setDeletingBatch] = useState(false);
  /* per-file replace / delete */
  const [replacingFile, setReplacingFile] = useState(null); // { submissionId, fileKey, name }
  const [fileToDelete, setFileToDelete] = useState(null);   // { submissionId, fileKey, name }
  const [deletingFile, setDeletingFile] = useState(false);

  /* bookshelf state */
  const [openMonth, setOpenMonth] = useState(null);   // null = shelf view
  const [animating, setAnimating] = useState(false);

  /* per-month submission counts — loaded once per year */
  const [monthCounts, setMonthCounts] = useState({}); // { "1": { files, entries }, ... }

  /* ref to the upload card so "Edit" can scroll it into view */
  const uploadRef = useRef(null);
  /* hidden input used to pick a replacement file */
  const fileInputRef = useRef(null);

  const isAdmin = user?.role === 'admin';

  /* ── Load years ── */
  useEffect(() => {
    let active = true;
    (async () => {
      setLoading(true);
      try {
        const res = await academicApi.listYears();
        if (!active) return;
        const avail = res.data.data || [];
        setYears(avail);
        setSelectedYear(c => c || avail.find(y => y.isCurrent)?._id || avail[0]?._id || '');
      } catch { toast.error('Failed to load academic years'); }
      finally { if (active) setLoading(false); }
    })();
    return () => { active = false; };
  }, []);

  /* ── Load per-month counts for the shelf ── */
  const refreshShelfCounts = useCallback(async () => {
    if (!selectedYear) return;
    try {
      const res = await submissionsApi.list({ academicYear: selectedYear, limit: 1000, page: 1 });
      const all = res.data.data || [];
      const counts = {};
      MONTHS.forEach(m => { counts[m.value] = { files: 0, entries: 0 }; });
      all.forEach(sub => {
        const key = String(sub.month);
        if (counts[key]) {
          counts[key].entries += 1;
          counts[key].files += normalizeSubmissionFiles(sub).length;
        }
      });
      setMonthCounts(counts);
    } catch { /* silent — shelf still renders with 0 counts */ }
  }, [selectedYear]);

  useEffect(() => { refreshShelfCounts(); }, [refreshShelfCounts]);

  /* ── Load submissions for the open month ── */
  const loadMonthlySubmissions = useCallback(async () => {
    if (!selectedYear || !selectedMonth) { setSubmissions([]); return; }
    setSubmissions([]);
    setListLoading(true);
    try {
      const first = await submissionsApi.list({ academicYear: selectedYear, month: selectedMonth, limit: 500, page: 1 });
      const list = first.data.data || [];
      const pages = first.data.pagination?.pages || 1;
      for (let p = 2; p <= pages; p++) {
        const next = await submissionsApi.list({ academicYear: selectedYear, month: selectedMonth, limit: 500, page: p });
        list.push(...(next.data.data || []));
      }
      setSubmissions(list);
    } catch { toast.error('Failed to load submissions for this month'); }
    finally { setListLoading(false); }
  }, [selectedYear, selectedMonth]);

  useEffect(() => { loadMonthlySubmissions(); }, [loadMonthlySubmissions]);

  const batchGroups = useMemo(() => {
    const groups = new Map();
    submissions.forEach(sub => {
      const bid = sub.batchId || `legacy:${sub._id}`;
      if (!groups.has(bid)) groups.set(bid, { id: bid, academicYear: sub.academicYear?._id || sub.academicYear || selectedYear, month: sub.month || selectedMonth, createdAt: sub.createdAt, submissions: [], fileCount: 0 });
      const b = groups.get(bid);
      b.submissions.push(sub);
      b.fileCount += normalizeSubmissionFiles(sub).length;
      if (new Date(sub.createdAt) < new Date(b.createdAt)) b.createdAt = sub.createdAt;
    });
    return [...groups.values()].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
  }, [submissions, selectedYear, selectedMonth]);

  /* ── Book click: open with animation ── */
  const handleBookClick = (monthValue) => {
    if (animating) return;
    if (openMonth === monthValue) { handleCloseBook(); return; }
    setAnimating(true);
    setSelectedMonth(monthValue);
    setOpenMonth(monthValue);
    setTimeout(() => setAnimating(false), 520);
  };

  const handleCloseBook = () => {
    setOpenMonth(null);
  };

  /* ── File helpers ── */
  const addFiles = (selected) => {
    const incoming = Array.from(selected);
    setFiles(cur => {
      if (cur.length + incoming.length > MAX_FILES) { toast.error(`Max ${MAX_FILES} files per batch.`); return cur; }
      return cur.concat(incoming.map(f => ({ id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, file: f, error: fileError(f) })));
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selectedYear || !selectedMonth) { toast.error('Select an academic year and month.'); return; }
    if (!files.length) { toast.error('Select at least one file.'); return; }
    if (files.some(i => i.error)) { toast.error('Fix file errors before uploading.'); return; }
    const fd = new FormData();
    const yr = years.find(y => y._id === selectedYear);
    fd.append('academicYear', selectedYear);
    fd.append('academicYearLabel', yr?.label || selectedYear);
    fd.append('month', selectedMonth);
    if (editingBatchId) fd.append('batchId', editingBatchId);
    files.forEach(i => fd.append('files', i.file));
    setSaving(true);
    try {
      await submissionsApi.createBatch(fd);
      toast.success(editingBatchId ? `Added ${files.length} file(s) to batch.` : `${files.length} file(s) uploaded.`);
      setFiles([]); setEditingBatchId('');
      await loadMonthlySubmissions();
      /* refresh shelf counts */
      setMonthCounts(c => {
        const key = selectedMonth;
        const prev = c[key] || { files: 0, entries: 0 };
        return { ...c, [key]: { files: prev.files + files.length, entries: prev.entries + files.length } };
      });
    } catch (err) { toast.error(err.response?.data?.message || 'Upload failed'); }
    finally { setSaving(false); }
  };

  const cancelBatchUpdate = () => { setFiles([]); setEditingBatchId(''); };

  /* ── Per-file replace / delete ── */
  const startReplaceFile = (submissionId, file) => {
    const fileKey = file.id || file.fileName || file.originalName;
    setReplacingFile({ submissionId, fileKey, name: file.originalName || 'file' });
    const input = fileInputRef.current;
    if (input) { input.value = ''; input.click(); }
  };

  const handleReplaceFileChange = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !replacingFile) return;
    const { submissionId, fileKey } = replacingFile;
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      await submissionsApi.replaceFile(submissionId, fileKey, fd);
      toast.success('File replaced.');
      setReplacingFile(null);
      await loadMonthlySubmissions();
      await refreshShelfCounts();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to replace file');
    } finally { setSaving(false); }
  };

  const confirmDeleteFile = async () => {
    if (!fileToDelete) return;
    setDeletingFile(true);
    try {
      await submissionsApi.removeFile(fileToDelete.submissionId, fileToDelete.fileKey);
      toast.success('File deleted.');
      setFileToDelete(null);
      await loadMonthlySubmissions();
      await refreshShelfCounts();
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to delete file'); }
    finally { setDeletingFile(false); }
  };

  const confirmDeleteBatch = async () => {
    if (!batchToDelete) return;
    setDeletingBatch(true);
    try {
      await submissionsApi.removeBatch(batchToDelete.id);
      toast.success('Batch deleted.');
      if (editingBatchId === batchToDelete.id) cancelBatchUpdate();
      setBatchToDelete(null);
      await loadMonthlySubmissions();
    } catch (err) { toast.error(err.response?.data?.message || 'Delete failed'); }
    finally { setDeletingBatch(false); }
  };

  const handleCreateYear = async (e) => {
    e.preventDefault();
    if (!yearDraft.label.trim() || !yearDraft.startDate || !yearDraft.endDate) { toast.error('Fill all fields.'); return; }
    if (new Date(yearDraft.startDate) > new Date(yearDraft.endDate)) { toast.error('End date must be after start date.'); return; }
    setSavingYear(true);
    try {
      const res = await academicApi.createYear({ label: yearDraft.label.trim(), startDate: yearDraft.startDate, endDate: yearDraft.endDate });
      const created = res.data.data;
      setYears(c => [created, ...c.filter(y => y._id !== created._id)].sort((a, b) => new Date(b.startDate) - new Date(a.startDate)));
      setSelectedYear(created._id);
      setYearDraft({ label: '', startDate: '', endDate: '' });
      setYearModalOpen(false);
      toast.success('Academic year created');
    } catch (err) { toast.error(err.response?.data?.message || 'Failed to create year'); }
    finally { setSavingYear(false); }
  };

  const renderFile = (file) => {
    const url = getSubmissionFileUrl(file, import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api/v1');
    if ((file.mimeType || '').startsWith('image/') && url)
      return <img src={url} alt={file.originalName} className="h-12 w-12 rounded-lg border object-cover" />;
    return fileTypeIcon(file);
  };

  if (loading) return <PageLoader />;

  const yearOptions = years.map(y => ({ value: y._id, label: y.label }));
  const currentYearLabel = years.find(y => y._id === selectedYear)?.label || '';
  const openMonthObj = MONTHS.find(m => m.value === openMonth);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8">

      {/* Hidden input used when replacing a single file */}
      <input
        ref={fileInputRef}
        type="file"
        className="hidden"
        accept=".jpg,.jpeg,.png,.webp,.pdf,.mp4,.mov"
        onChange={handleReplaceFileChange}
      />

      {/* ── Page header ── */}
      <div className="flex items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Kanchi Reads — Monthly Student Work</h1>
          <p className="mt-1 text-sm text-slate-500">Browse twelve months of student work on the bookshelf below.</p>
        </div>
        <Badge variant="blue">{user?.role.replace('_', ' ')}</Badge>
      </div>

      {/* ── Year selector + Download year ── */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="flex items-end gap-2">
          <div className="min-w-[200px]">
            <Select
              id="shelf-academic-year"
              label="Academic year"
              placeholder="Select a year"
              options={yearOptions}
              value={selectedYear}
              onChange={e => { setSelectedYear(e.target.value); setOpenMonth(null); }}
              disabled={!years.length}
            />
          </div>
          {isAdmin && (
            <Button type="button" variant="secondary" size="sm"
              onClick={() => setYearModalOpen(true)} disabled={savingYear}>
              <Plus size={14} /> Add Year
            </Button>
          )}
        </div>
        {selectedYear && (
          <Button type="button" variant="secondary" size="sm"
            onClick={() => toast('Download year feature coming soon.')}>
            <Download size={14} /> Download year
          </Button>
        )}
      </div>

      {/* ── Upload card (admin / teacher) ── */}
      <div
        ref={uploadRef}
        className={`scroll-mt-6 rounded-2xl transition-shadow duration-300 ${
          editingBatchId ? 'ring-2 ring-teal-400 ring-offset-2' : ''
        }`}
      >
      <Card>
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <Upload size={19} className="text-teal-600" />
          <h2 className="font-semibold text-slate-800">
            {editingBatchId ? 'Update monthly upload batch' : 'Upload monthly work'}
          </h2>
          {editingBatchId && (
            <button onClick={cancelBatchUpdate} className="ml-auto text-xs text-slate-400 hover:text-slate-600">
              Cancel update
            </button>
          )}
        </div>
        <form onSubmit={handleSave} className="space-y-5 p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <Select id="upload-year" label="Academic year" required placeholder="Select year"
              options={yearOptions} value={selectedYear}
              onChange={e => setSelectedYear(e.target.value)}
              disabled={!years.length || saving || Boolean(editingBatchId)} />
            <Select id="upload-month" label="Month" required options={MONTHS} value={selectedMonth}
              onChange={e => setSelectedMonth(e.target.value)}
              disabled={saving || Boolean(editingBatchId)} />
          </div>
          <div>
            <label htmlFor="monthly-work-files" className="mb-2 block text-sm font-medium text-slate-700">
              Student work files
            </label>
            <input id="monthly-work-files" type="file" multiple
              accept=".jpg,.jpeg,.png,.webp,.pdf,.mp4,.mov"
              disabled={saving || files.length >= MAX_FILES}
              onChange={e => { addFiles(e.target.files || []); e.target.value = ''; }}
              className="block w-full rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600 file:mr-3 file:rounded-md file:border-0 file:bg-teal-50 file:px-3 file:py-2 file:font-medium file:text-teal-700"
            />
            <p className="mt-1 text-xs text-slate-400">JPEG, PNG, WebP, PDF, MP4, MOV · 10 MB each · max {MAX_FILES} files.</p>
          </div>
          {files.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-slate-700">Selected files</span>
                <span className="text-xs text-slate-500">{files.length} selected</span>
              </div>
              {files.map(item => (
                <div key={item.id} className="flex items-center gap-2 rounded-xl border border-slate-200 p-3">
                  {fileTypeIcon(item.file)}
                  <span className="min-w-0 flex-1 truncate text-sm text-slate-700">{item.file.name}</span>
                  <button type="button" disabled={saving}
                    onClick={() => setFiles(c => c.filter(f => f.id !== item.id))}
                    className="rounded p-1 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    aria-label={`Remove ${item.file.name}`}>
                    <X size={15} />
                  </button>
                  {item.error && <p className="w-full text-xs text-red-600">{item.error}</p>}
                </div>
              ))}
            </div>
          )}
          <div className="flex justify-end border-t border-slate-100 pt-4">
            <Button type="submit" loading={saving} disabled={saving || !files.length || !selectedYear}>
              <Upload size={16} /> {editingBatchId ? 'Update batch' : 'Upload batch'}
            </Button>
          </div>
        </form>
      </Card>
      </div>

      {/* ══════════════════════════════════════════
          BOOKSHELF
          ══════════════════════════════════════════ */}
      <section aria-label="Monthly student work bookshelf">
        <div className="bs-shelf-header">
          <div className="bs-shelf-header__left">
            <BookOpen size={20} className="bs-shelf-header__icon" />
            <h2 className="bs-shelf-header__title">Monthly Student Work</h2>
            {currentYearLabel && (
              <span className="bs-shelf-header__year">
                <Calendar size={13} />
                {currentYearLabel}
              </span>
            )}
          </div>
          <p className="bs-shelf-header__hint">Click a book to open it</p>
        </div>

        {/* Shelf + books */}
        {!openMonth ? (
          <div className="bs-shelf" role="list">
            {MONTHS.map((month, idx) => {
              const counts = monthCounts[month.value] || { files: 0, entries: 0 };
              return (
                <div key={month.value} role="listitem">
                  <BookCard
                    month={month}
                    fileCount={counts.files}
                    entryCount={counts.entries}
                    isOpen={false}
                    onClick={() => handleBookClick(month.value)}
                    spineColor={SPINE_COLORS[idx]}
                  />
                </div>
              );
            })}
            {/* Shelf plank */}
            <div className="bs-shelf__plank" aria-hidden="true" />
          </div>
        ) : (
          /* ── Open book detail view ── */
          <MonthDetail
            month={openMonthObj}
            yearLabel={currentYearLabel}
            submissions={submissions}
            listLoading={listLoading}
            batchGroups={batchGroups}
            isAdmin={isAdmin}
            saving={saving}
            onEditBatch={(batch) => {
              setEditingBatchId(batch.id);
              setFiles([]);
              uploadRef.current?.scrollIntoView?.({ behavior: 'smooth' });
            }}
            onDeleteBatch={(batch) => setBatchToDelete({ ...batch, yearLabel: currentYearLabel, monthLabel: openMonthObj?.label })}
            onReplaceFile={startReplaceFile}
            onDeleteFile={(submissionId, file) => setFileToDelete({
              submissionId,
              fileKey: file.id || file.fileName || file.originalName,
              name: file.originalName || 'file',
            })}
            replacingFileId={replacingFile ? `${replacingFile.submissionId}:${replacingFile.fileKey}` : ''}
            deletingBatch={deletingBatch || deletingFile}
            onClose={handleCloseBook}
            renderFile={renderFile}
          />
        )}
      </section>

      {/* ── Add academic year modal ── */}
      {isAdmin && (
        <Modal open={yearModalOpen} onClose={() => setYearModalOpen(false)} title="Add Academic Year" size="sm">
          <form onSubmit={handleCreateYear} className="space-y-4">
            <Input id="new-year-label" label="Label (e.g. 2026-27)" required
              value={yearDraft.label}
              onChange={e => setYearDraft(c => ({ ...c, label: e.target.value }))} />
            <Input id="new-year-start" label="Start Date" type="date" required
              value={yearDraft.startDate}
              onChange={e => setYearDraft(c => ({ ...c, startDate: e.target.value }))} />
            <Input id="new-year-end" label="End Date" type="date" required
              value={yearDraft.endDate}
              onChange={e => setYearDraft(c => ({ ...c, endDate: e.target.value }))} />
            <div className="flex justify-end gap-3">
              <Button variant="secondary" type="button"
                onClick={() => setYearModalOpen(false)} disabled={savingYear}>Cancel</Button>
              <Button type="submit" loading={savingYear}>Create</Button>
            </div>
          </form>
        </Modal>
      )}

      <ConfirmDialog
        open={Boolean(batchToDelete)}
        onClose={() => { if (!deletingBatch) setBatchToDelete(null); }}
        title="Delete monthly upload batch"
        message={batchToDelete
          ? `Delete the ${batchToDelete.yearLabel} · ${batchToDelete.monthLabel} batch (${batchToDelete.fileCount} file${batchToDelete.fileCount === 1 ? '' : 's'})? Other uploads remain.`
          : ''}
        loading={deletingBatch}
        onConfirm={confirmDeleteBatch}
      />

      <ConfirmDialog
        open={Boolean(fileToDelete)}
        onClose={() => { if (!deletingFile) setFileToDelete(null); }}
        title="Delete file"
        message={fileToDelete
          ? `Delete "${fileToDelete.name}"? Only this file is removed; the rest of the upload stays.`
          : ''}
        loading={deletingFile}
        onConfirm={confirmDeleteFile}
      />
    </div>
  );
}
