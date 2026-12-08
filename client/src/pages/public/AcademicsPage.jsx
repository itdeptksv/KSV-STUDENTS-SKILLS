import { useCallback, useEffect, useMemo, useState } from 'react';
import { academic as academicApi, submissions as submissionsApi } from '../../services';
import api from '../../services/api';
import { getFileDataUrl } from '../../services/indexedDb';
import Modal from '../../components/common/Modal';
import { PageLoader } from '../../components/common/Spinner';
import { ArrowLeft, Download, FileText, Image, Video } from 'lucide-react';
import toast from 'react-hot-toast';
import { downloadBlob, formatDate } from '../../utils/helpers';
import { getSubmissionFileType, getSubmissionFileUrl, normalizeSubmissionFiles } from '../../utils/submissionFiles';
import './AcademicsPage.css';

const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
].map((label, index) => ({ value: String(index + 1), label }));

const SHELF_ONE = [
  { value: '1', label: 'January', color: '#1b2f55', height: '198px', isStartYear: false },
  { value: '2', label: 'February', color: '#1f4d3a', height: '208px', isStartYear: false },
  { value: '3', label: 'March', color: '#6a4326', height: '196px', isStartYear: false },
  { value: '4', label: 'April', color: '#6b1f2a', height: '206px', isStartYear: false },
  { value: '5', label: 'May', color: '#1b2f55', height: '200px', isStartYear: false },
  { value: '6', label: 'June', color: '#1f4d3a', height: '208px', isStartYear: true },
];

const SHELF_TWO = [
  { value: '7', label: 'July', color: '#6a4326', height: '198px', isStartYear: true },
  { value: '8', label: 'August', color: '#6b1f2a', height: '210px', isStartYear: true },
  { value: '9', label: 'September', color: '#1b2f55', height: '196px', isStartYear: true },
  { value: '10', label: 'October', color: '#1f4d3a', height: '206px', isStartYear: true },
  { value: '11', label: 'November', color: '#6a4326', height: '200px', isStartYear: true },
  { value: '12', label: 'December', color: '#6b1f2a', height: '206px', isStartYear: true },
];

const BG_SHELF_Y = [115, 275, 435, 595, 755];
const BG_BOOK_PALETTE = [
  '#7d2027', '#1f4d3a', '#1b2f55', '#8f5c24', '#6a4326',
  '#b59b72', '#4c1e24', '#26495c', '#573619', '#8c3b2b',
];

function getAcademicYears(label) {
  const match = String(label || '').match(/(\d{4})\s*-\s*(\d{2,4})/);
  if (!match) return { startYear: '2024', endYear: '2025' };
  const startYear = match[1];
  const rawEnd = match[2];
  const endYear = rawEnd.length === 2 ? `${startYear.slice(0, 2)}${rawEnd}` : rawEnd;
  return { startYear, endYear };
}

function LibraryBackground() {
  const columns = [0, 180, 360, 540, 720, 900, 1080, 1260];
  return (
    <div className="kr-bg" aria-hidden="true">
      <svg
        className="kr-bg__shelves"
        viewBox="0 0 1440 900"
        preserveAspectRatio="xMidYMid slice"
      >
        <defs>
          <radialGradient id="kr-bokeh-warm" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#ffd97d" stopOpacity="0.6" />
            <stop offset="50%" stopColor="#d9822b" stopOpacity="0.2" />
            <stop offset="100%" stopColor="#d9822b" stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect width="1440" height="900" fill="#1e1006" />

        {/* Wooden vertical rack pillars */}
        {columns.map((x) => (
          <rect key={`col-${x}`} x={x} y={0} width={16} height={900} fill="#3d210d" />
        ))}

        {/* Horizontal shelves and varied books */}
        {BG_SHELF_Y.map((shelfY, rowIdx) => {
          const books = [];
          let cursorX = 18;
          let i = 0;
          while (cursorX < 1420) {
            if (cursorX % 180 < 18) {
              cursorX += 16;
              continue;
            }
            const seed = (rowIdx * 31 + i * 17) % 10;
            const width = 16 + ((seed * 3) % 16);
            const height = 98 + ((seed * 7) % 40);
            const color = BG_BOOK_PALETTE[(rowIdx + i) % BG_BOOK_PALETTE.length];
            books.push(
              <g key={`b-${rowIdx}-${i}`}>
                <rect
                  x={cursorX}
                  y={shelfY - height}
                  width={width - 2}
                  height={height}
                  rx={2}
                  fill={color}
                />
                <rect
                  x={cursorX}
                  y={shelfY - height + 12}
                  width={width - 2}
                  height={3}
                  fill="#d4af37"
                  opacity={0.35}
                />
                <rect
                  x={cursorX}
                  y={shelfY - 16}
                  width={width - 2}
                  height={3}
                  fill="#d4af37"
                  opacity={0.35}
                />
              </g>
            );
            cursorX += width;
            i += 1;
          }
          return (
            <g key={`row-${shelfY}`}>
              {books}
              <rect x={0} y={shelfY} width={1440} height={16} fill="#4d2911" />
              <rect x={0} y={shelfY} width={1440} height={2} fill="#8a5226" opacity={0.65} />
            </g>
          );
        })}

        {/* Warm glowing bokeh circles */}
        <circle cx="95" cy="240" r="140" fill="url(#kr-bokeh-warm)" />
        <circle cx="1345" cy="240" r="140" fill="url(#kr-bokeh-warm)" />
        <circle cx="280" cy="480" r="95" fill="url(#kr-bokeh-warm)" opacity="0.5" />
        <circle cx="1160" cy="510" r="105" fill="url(#kr-bokeh-warm)" opacity="0.5" />
      </svg>
      <div className="kr-bg__vignette" />
    </div>
  );
}

const safePathSegment = (value) => String(value || 'Student')
  .replace(/[<>:"/\\|?*]/g, '_')
  .replace(/\.\.+/g, '.')
  .trim() || 'Student';

const getSubmissionMonth = (submission) => Number(
  submission.month || new Date(submission.createdAt).getMonth() + 1
);

const getArchivePath = (submission, file, usedPaths) => {
  const date = submission.createdAt
    ? new Date(submission.createdAt).toISOString().slice(0, 10)
    : 'undated';
  const student = safePathSegment(submission.student?.name || 'Student');
  const className = safePathSegment(submission.class?.name || 'Class');
  const name = safePathSegment(file.originalName || 'student-work');
  const basePath = `${className}/${student}/${date}/${name}`;
  let path = basePath;
  let suffix = 2;
  while (usedPaths.has(path.toLowerCase())) {
    const dot = basePath.lastIndexOf('.');
    path = dot > basePath.lastIndexOf('/')
      ? `${basePath.slice(0, dot)} (${suffix})${basePath.slice(dot)}`
      : `${basePath} (${suffix})`;
    suffix += 1;
  }
  usedPaths.add(path.toLowerCase());
  return path;
};

const fetchOriginalFile = async (file) => {
  const url = getSubmissionFileUrl(file, api.defaults.baseURL)
    || (file.id ? await getFileDataUrl(file.id) : null);
  if (!url) throw new Error(`No downloadable file was found for ${file.originalName || 'a student submission'}.`);

  const response = await fetch(url);
  if (!response.ok) {
    throw new Error(`Could not download ${file.originalName || 'a student file'} (HTTP ${response.status}).`);
  }
  const blob = await response.blob();
  if (!blob.size) throw new Error(`${file.originalName || 'A student file'} is empty.`);
  return blob;
};

const getFileIcon = (file) => {
  const type = getSubmissionFileType(file);
  if (type === 'image') return <Image size={18} className="text-green-400" />;
  if (type === 'video') return <Video size={18} className="text-blue-400" />;
  return <FileText size={18} className={type === 'pdf' ? 'text-red-400' : 'text-amber-200'} />;
};

export default function AcademicsPage() {
  const [years, setYears] = useState([]);
  const [selectedYear, setSelectedYear] = useState('');
  const [selectedMonth, setSelectedMonth] = useState('');
  const [openingMonth, setOpeningMonth] = useState('');
  const [submissions, setSubmissions] = useState([]);
  const [loadingYears, setLoadingYears] = useState(true);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadingFile, setDownloadingFile] = useState('');
  const [viewingFile, setViewingFile] = useState('');
  const [viewer, setViewer] = useState(null);

  useEffect(() => {
    let active = true;
    academicApi.listYears()
      .then((response) => {
        if (!active) return;
        const availableYears = response.data.data || [];
        setYears(availableYears);
        setSelectedYear(availableYears.find((year) => year.isCurrent)?._id || availableYears[0]?._id || '');
      })
      .catch(() => toast.error('Failed to load academic years'))
      .finally(() => {
        if (active) setLoadingYears(false);
      });
    return () => { active = false; };
  }, []);

  const loadYearSubmissions = useCallback(async () => {
    if (!selectedYear) {
      setSubmissions([]);
      return;
    }
    setLoadingSubmissions(true);
    try {
      const response = await submissionsApi.list({ academicYear: selectedYear, limit: 1000, page: 1 });
      const list = response.data.data || [];
      const pages = response.data.pagination?.pages || 1;
      for (let page = 2; page <= pages; page += 1) {
        const next = await submissionsApi.list({ academicYear: selectedYear, limit: 1000, page });
        list.push(...(next.data.data || []));
      }
      setSubmissions(list);
    } catch {
      toast.error('Failed to load student work for this academic year');
    } finally {
      setLoadingSubmissions(false);
    }
  }, [selectedYear]);

  useEffect(() => {
    loadYearSubmissions();
  }, [loadYearSubmissions]);

  const monthCounts = useMemo(() => {
    const counts = new Map();
    submissions.forEach((submission) => {
      const month = getSubmissionMonth(submission);
      const current = counts.get(month) || { submissions: 0, files: 0 };
      current.submissions += 1;
      current.files += normalizeSubmissionFiles(submission).length;
      counts.set(month, current);
    });
    return counts;
  }, [submissions]);

  const monthSubmissions = useMemo(
    () => submissions.filter((submission) => getSubmissionMonth(submission) === Number(selectedMonth)),
    [submissions, selectedMonth]
  );
  const yearFiles = useMemo(
    () => submissions.flatMap((submission) => normalizeSubmissionFiles(submission).map((file) => ({ submission, file }))),
    [submissions]
  );
  const monthFiles = useMemo(
    () => monthSubmissions.flatMap((submission) => normalizeSubmissionFiles(submission).map((file) => ({ submission, file }))),
    [monthSubmissions]
  );

  useEffect(() => {
    const viewerUrl = viewer?.url;
    return () => {
      if (viewerUrl?.startsWith('blob:') && typeof URL.revokeObjectURL === 'function') {
        URL.revokeObjectURL(viewerUrl);
      }
    };
  }, [viewer?.url]);

  const handleDownloadCollection = async (collectionFiles, collectionName, successMessage, errorMessage) => {
    if (!collectionFiles.length) return;
    setDownloading(true);
    try {
      const JSZip = (await import('jszip')).default;
      const archive = new JSZip();
      const usedPaths = new Set();
      for (const { submission, file } of collectionFiles) {
        archive.file(getArchivePath(submission, file, usedPaths), await fetchOriginalFile(file));
      }
      const blob = await archive.generateAsync({ type: 'blob', compression: 'STORE' });
      const yearLabel = years.find((year) => year._id === selectedYear)?.label || 'Academic-Year';
      downloadBlob(blob, `${safePathSegment(yearLabel)}_${collectionName}_Kanchi_Reads.zip`);
      toast.success(successMessage(collectionFiles.length));
    } catch (error) {
      toast.error(error.message || errorMessage);
    } finally {
      setDownloading(false);
    }
  };

  const handleDownloadYear = () => handleDownloadCollection(
    yearFiles,
    'Year',
    (count) => `Downloaded ${count} student work file${count === 1 ? '' : 's'} for the academic year.`,
    'Failed to download the selected academic year'
  );

  const handleDownloadMonth = () => {
    const monthLabel = MONTHS.find((month) => month.value === selectedMonth)?.label || 'Month';
    return handleDownloadCollection(
      monthFiles,
      monthLabel,
      (count) => `Downloaded ${count} student work file${count === 1 ? '' : 's'}.`,
      'Failed to download the selected month'
    );
  };

  const handleDownloadFile = async (file) => {
    setDownloadingFile(file.originalName || 'student-work');
    try {
      downloadBlob(await fetchOriginalFile(file), file.originalName || 'student-work');
    } catch (error) {
      toast.error(error.message || 'Failed to download student work');
    } finally {
      setDownloadingFile('');
    }
  };

  const handleViewFile = async (file) => {
    const fileName = file.originalName || 'student-work';
    setViewingFile(fileName);
    try {
      const blob = await fetchOriginalFile(file);
      setViewer({
        file,
        url: URL.createObjectURL(blob),
        type: getSubmissionFileType(file),
      });
    } catch (error) {
      toast.error(error.message || 'Failed to open student work');
    } finally {
      setViewingFile('');
    }
  };

  if (loadingYears) return <PageLoader />;

  const selectedYearLabel = years.find((year) => year._id === selectedYear)?.label || '2024-25';
  const { startYear, endYear } = getAcademicYears(selectedYearLabel);
  const activeBookCount = yearFiles.length || 12;

  const renderShelf = (shelfBooks) => (
    <div className="kr-shelf" role="list">
      <div className="kr-shelf__inner">
        {shelfBooks.map((book) => {
          const count = monthCounts.get(Number(book.value)) || { submissions: 0, files: 0 };
          const isOpening = openingMonth === book.value;
          const bookYear = book.isStartYear ? startYear : endYear;
          const bookBadgeCount = count.files || 1;
          const bookBadgeText = `${bookBadgeCount} ${bookBadgeCount === 1 ? 'Book' : 'Books'}`;

          return (
            <div key={book.value} role="listitem" className="kr-book-item">
              <button
                type="button"
                className={`kr-book-wrap${isOpening ? ' kr-book-wrap--opening' : ''}`}
                onClick={() => {
                  if (openingMonth) return;
                  setOpeningMonth(book.value);
                  setTimeout(() => {
                    setOpeningMonth('');
                    setSelectedMonth(book.value);
                  }, 260);
                }}
                aria-label={`${book.label} — ${count.submissions} entr${count.submissions === 1 ? 'y' : 'ies'}, ${count.files} file${count.files === 1 ? '' : 's'}. Click to open.`}
                aria-pressed={isOpening}
              >
                <span
                  className="kr-book"
                  style={{ '--book-color': book.color, '--book-height': book.height }}
                >
                  <span className="kr-book__spine-bands kr-book__spine-bands--top" aria-hidden="true" />
                  <span className="kr-book__spine-bands kr-book__spine-bands--bottom" aria-hidden="true" />
                  <span className="kr-book__inner-frame" aria-hidden="true" />
                  <span className="kr-book__label" aria-hidden="true">
                    KANCHI<br />READS
                  </span>
                  <span className="kr-book__month" aria-hidden="true">{book.label}</span>
                  <span className="kr-book__year" aria-hidden="true">{bookYear}</span>
                  <span className="kr-book__badge" aria-hidden="true">{bookBadgeText}</span>
                  <span className="kr-book__pages" aria-hidden="true" />
                  <span className="sr-only">
                    {book.label} {count.submissions} entr{count.submissions === 1 ? 'y' : 'ies'}, {count.files} file{count.files === 1 ? '' : 's'}
                  </span>
                </span>
              </button>
            </div>
          );
        })}
      </div>
      <div className="kr-shelf__plank" aria-hidden="true" />
    </div>
  );

  return (
    <div className="kr-page">
      <LibraryBackground />

      {/* Two hanging brass dome lamps */}
      <div className="kr-lamps" aria-hidden="true">
        <div className="kr-lamp kr-lamp--left">
          <div className="kr-lamp__cord" />
          <div className="kr-lamp__collar" />
          <div className="kr-lamp__shade" />
          <div className="kr-lamp__glow" />
        </div>
        <div className="kr-lamp kr-lamp--right">
          <div className="kr-lamp__cord" />
          <div className="kr-lamp__collar" />
          <div className="kr-lamp__shade" />
          <div className="kr-lamp__glow" />
        </div>
      </div>

      <div className="kr-content">
        <header className="kr-header">
          <div>
            <h1 className="kr-title">Kanchi Reads</h1>
            <h2 className="sr-only">Monthly student work</h2>
            <p className="kr-subtitle">
              Academic year {selectedYearLabel} · 12 months · {activeBookCount} {activeBookCount === 1 ? 'book' : 'books'}
            </p>
          </div>

          <div className="kr-header__right">
            <label htmlFor="kanchi-academic-year" className="kr-year-label">
              Academic year
            </label>
            <div className="kr-year-row">
              <select
                id="kanchi-academic-year"
                className="kr-year-select"
                value={selectedYear}
                onChange={(event) => {
                  setSelectedYear(event.target.value);
                  setSelectedMonth('');
                }}
                disabled={!years.length}
              >
                {!years.length ? (
                  <option value="">No years</option>
                ) : (
                  years.map((year) => (
                    <option key={year._id} value={year._id}>
                      {year.label}
                    </option>
                  ))
                )}
              </select>

              <button
                type="button"
                className="kr-download-btn"
                disabled={!yearFiles.length || downloading}
                onClick={handleDownloadYear}
              >
                <Download size={15} />
                {downloading ? 'Preparing…' : 'Download year'}
              </button>
            </div>
          </div>
        </header>

        {!years.length ? (
          <div className="kr-bookcase">
            <div className="kr-empty">
              No academic years found. Academic years will appear here when they are set up by the school.
            </div>
          </div>
        ) : loadingSubmissions ? (
          <div className="kr-bookcase">
            <div className="kr-loader"><PageLoader /></div>
          </div>
        ) : !selectedMonth ? (
          <section className="kr-bookcase" aria-label="Months">
            {renderShelf(SHELF_ONE)}
            {renderShelf(SHELF_TWO)}
          </section>
        ) : (
          <section className="kr-month-panel" aria-label="Selected month student work">
            <div className="kr-month-panel__header">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  className="kr-month-panel__back"
                  onClick={() => setSelectedMonth('')}
                >
                  <ArrowLeft size={14} /> Bookshelf
                </button>
                <div>
                  <h3 className="kr-month-panel__title">
                    {MONTHS.find((month) => month.value === selectedMonth)?.label} · {selectedYearLabel}
                  </h3>
                  <p className="kr-month-panel__sub">
                    {monthFiles.length} work file{monthFiles.length === 1 ? '' : 's'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  className="kr-month-panel__dl"
                  disabled={!monthFiles.length || downloading}
                  onClick={handleDownloadMonth}
                >
                  <Download size={14} /> {downloading ? 'Preparing download…' : 'Download month'}
                </button>
              </div>
            </div>

            <div className="kr-month-panel__body">
              {!monthSubmissions.length ? (
                <div className="kr-empty">
                  No submissions this month. Student work uploaded for this month will appear here.
                </div>
              ) : (
                monthSubmissions.map((submission) => {
                  const student = submission.student || {};
                  const cls = submission.class || {};
                  const unassigned = !student.name && !cls.name;
                  return (
                    <article key={submission._id} className="kr-submission">
                      <div className="kr-submission__meta">
                        <div>
                          <h4 className="kr-submission__name">
                            {student.name || (unassigned ? 'Unassigned work' : 'Student')}
                          </h4>
                          <p className="kr-submission__class">
                            {cls.name || (unassigned ? 'No class or student assignment' : 'Class')}
                            {submission.section || student.section ? ` · Section ${submission.section || student.section}` : ''}
                            {student.admissionNumber ? ` · Admission No. ${student.admissionNumber}` : ''}
                          </p>
                        </div>
                        <time className="kr-submission__date">{formatDate(submission.createdAt)}</time>
                      </div>

                      <div>
                        {normalizeSubmissionFiles(submission).map((file, index) => {
                          const url = getSubmissionFileUrl(file, api.defaults.baseURL);
                          const isImage = getSubmissionFileType(file) === 'image';
                          const fileName = file.originalName || 'Student work';
                          return (
                            <div key={`${submission._id}-${index}`} className="kr-file-item">
                              <div className="kr-file-item__left">
                                {isImage && url
                                  ? <img src={url} alt="" className="kr-file-thumb" />
                                  : getFileIcon(file)}
                                <div className="min-w-0">
                                  <p className="kr-file-name">{fileName}</p>
                                  <p className="kr-file-sub">
                                    {unassigned ? 'No class or student assignment' : `${cls.name || 'Class'} · ${student.name || 'Student'}`}
                                  </p>
                                </div>
                              </div>

                              <div className="kr-file-actions">
                                <button
                                  type="button"
                                  className="kr-file-btn"
                                  aria-label={`View ${fileName}`}
                                  disabled={!url || viewingFile === fileName}
                                  title={!url ? 'File unavailable (no Storage path)' : undefined}
                                  onClick={() => handleViewFile(file)}
                                >
                                  {viewingFile === fileName ? 'Opening…' : 'View'}
                                </button>
                                <button
                                  type="button"
                                  className="kr-file-btn"
                                  aria-label={`Download ${fileName}`}
                                  disabled={!url || downloadingFile === (file.originalName || 'student-work')}
                                  title={!url ? 'File unavailable (no Storage path)' : undefined}
                                  onClick={() => handleDownloadFile(file)}
                                >
                                  <Download size={13} /> Download
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </article>
                  );
                })
              )}
            </div>
          </section>
        )}
      </div>

      <div className="kr-desk" aria-hidden="true" />

      <Modal
        open={Boolean(viewer)}
        onClose={() => setViewer(null)}
        title={viewer?.file.originalName || 'Student work'}
        size="xl"
        className="h-[90vh]"
      >
        {viewer?.type === 'image' && (
          <div className="flex min-h-64 items-center justify-center">
            <img
              src={viewer.url}
              alt={viewer.file.originalName || 'Student work'}
              className="max-h-[70vh] max-w-full object-contain"
            />
          </div>
        )}
        {viewer?.type === 'pdf' && (
          <iframe
            title={`PDF page viewer for ${viewer.file.originalName || 'student work'}`}
            src={`${viewer.url}#page=1&toolbar=1&navpanes=0`}
            className="h-[72vh] w-full rounded-lg border border-slate-200"
          />
        )}
        {viewer?.type === 'video' && (
          <video
            aria-label={`Video player for ${viewer.file.originalName || 'student work'}`}
            src={viewer.url}
            controls
            playsInline
            className="mx-auto max-h-[72vh] max-w-full"
          >
            Your browser does not support this video format.
          </video>
        )}
        {viewer?.type === 'audio' && (
          <div className="flex flex-col items-center justify-center gap-3 py-8">
            <audio
              aria-label={`Audio player for ${viewer.file.originalName || 'student work'}`}
              src={viewer.url}
              controls
              className="w-full max-w-md"
            >
              Your browser does not support this audio format.
            </audio>
          </div>
        )}
        {viewer && !['image', 'pdf', 'video', 'audio'].includes(viewer.type) && (
          <p className="text-sm text-slate-600">This file type cannot be previewed in the browser. Download the file to view it.</p>
        )}
      </Modal>
    </div>
  );
}
