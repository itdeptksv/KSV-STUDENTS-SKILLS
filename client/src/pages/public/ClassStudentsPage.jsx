import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLocation, useNavigate } from 'react-router-dom';
import { students as studentsApi, classes as classesApi } from '../../services';

/* ── Photo helper (same logic as StudentAvatar) ── */
const photoUrl = (student) => {
  if (!student?.photo) return null;
  if (student.photo.startsWith('data:')) return student.photo;
  return `/${student.photo}`;
};

/* ── Initials avatar ── */
function Initials({ name, size = 80 }) {
  const letters = name
    ? name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
    : '?';
  return (
    <div
      className="sid-photo__initials"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
      aria-label={name}
    >
      {letters}
    </div>
  );
}

/* ── Student ID Card ── */
function StudentCard({ student, index, onClick }) {
  const photo = photoUrl(student);
  const className  = student.class?.name  || student.className  || '—';
  const section    = student.section      || '';
  const classLabel = section ? `${className} - ${section}` : className;
  const admNo      = student.admissionNumber || student.rollNumber || '—';
  const year       = student.academicYear?.label || student.academicYear || '—';

  return (
    <div
      className="sid-card"
      style={{ animationDelay: `${index * 90}ms` }}
      onClick={onClick}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onClick()}
      aria-label={`View profile of ${student.name}`}
    >
      {/* Gold outer border layer */}
      <div className="sid-card__inner">

        {/* ── Header ── */}
        <div className="sid-card__header">
          <div className="sid-card__logos">
            <img
              src="/kanchi-sankara-schools-logo.jpeg"
              alt="Kanchi Sankara Schools Logo 1"
              className="sid-card__logo1"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
            <div className="sid-card__logo-divider" />
            <img
              src="/kanchi-sankara-schools-icon.svg"
              alt="Kanchi Sankara Schools Logo 2"
              className="sid-card__logo2"
              onError={(e) => { e.currentTarget.style.display = 'none'; }}
            />
          </div>
          <div className="sid-card__school-name">
            <span className="sid-card__school-main">KANCHI SANKARA</span>
            <span className="sid-card__school-sub">SCHOOLS</span>
            <span className="sid-card__location">WEST TIRUCHENDUR</span>
          </div>
          {/* Gold wave separator */}
          <div className="sid-card__wave" aria-hidden="true">
            <svg viewBox="0 0 320 18" preserveAspectRatio="none">
              <path d="M0,0 Q80,18 160,9 Q240,0 320,9 L320,18 L0,18 Z" fill="#f5f0e0"/>
            </svg>
          </div>
        </div>

        {/* ── Body ── */}
        <div className="sid-card__body">
          <div className="sid-card__photo-wrap">
            {photo ? (
              <img
                src={photo}
                alt={student.name}
                className="sid-card__photo"
              />
            ) : (
              <Initials name={student.name} size={80} />
            )}
          </div>
          <div className="sid-card__info">
            <p className="sid-card__name">{student.name}</p>
            <p className="sid-card__row">
              <span className="sid-card__label">Adm No</span>
              <span className="sid-card__colon">:</span>
              <span className="sid-card__value">{admNo}</span>
            </p>
            <p className="sid-card__row">
              <span className="sid-card__label">Class</span>
              <span className="sid-card__colon">:</span>
              <span className="sid-card__value">{classLabel}</span>
            </p>
          </div>
        </div>

        {/* ── Footer ── */}
        <div className="sid-card__footer">
          <div className="sid-card__footer-wave" aria-hidden="true">
            <svg viewBox="0 0 320 18" preserveAspectRatio="none">
              <path d="M0,9 Q80,0 160,9 Q240,18 320,9 L320,0 L0,0 Z" fill="#f5f0e0"/>
            </svg>
          </div>
          <div className="sid-card__year-pill">{year}</div>
        </div>

      </div>
    </div>
  );
}

/* ── Blackboard decorations (reused from cb-* but scoped here) ── */
function GlobeIllustration() {
  return (
    <svg viewBox="0 0 90 110" className="cb-deco cb-deco--globe" aria-hidden="true">
      <ellipse cx="45" cy="55" rx="36" ry="36" fill="none" stroke="#e8f5e8" strokeWidth="2.2" opacity="0.7"/>
      <ellipse cx="45" cy="55" rx="18" ry="36" fill="none" stroke="#e8f5e8" strokeWidth="1.6" opacity="0.6"/>
      <line x1="9" y1="55" x2="81" y2="55" stroke="#e8f5e8" strokeWidth="1.6" opacity="0.6"/>
      <line x1="45" y1="19" x2="45" y2="91" stroke="#e8f5e8" strokeWidth="1.6" opacity="0.6"/>
      <ellipse cx="45" cy="55" rx="36" ry="12" fill="none" stroke="#e8f5e8" strokeWidth="1.4" opacity="0.5"/>
      <ellipse cx="45" cy="55" rx="36" ry="24" fill="none" stroke="#e8f5e8" strokeWidth="1.2" opacity="0.4"/>
      <line x1="45" y1="19" x2="45" y2="10" stroke="#e8f5e8" strokeWidth="2" opacity="0.7"/>
      <ellipse cx="45" cy="10" rx="3" ry="3" fill="#e8f5e8" opacity="0.7"/>
      <rect x="30" y="88" width="30" height="5" rx="2" fill="#e8f5e8" opacity="0.6"/>
      <rect x="38" y="93" width="14" height="8" rx="1" fill="#e8f5e8" opacity="0.5"/>
    </svg>
  );
}
function BooksIllustration() {
  return (
    <svg viewBox="0 0 100 80" className="cb-deco cb-deco--books" aria-hidden="true">
      <rect x="5" y="20" width="18" height="55" rx="2" fill="none" stroke="#e8f5e8" strokeWidth="2" opacity="0.75"/>
      <line x1="5" y1="28" x2="23" y2="28" stroke="#e8f5e8" strokeWidth="1.2" opacity="0.5"/>
      <rect x="25" y="10" width="20" height="65" rx="2" fill="none" stroke="#e8f5e8" strokeWidth="2" opacity="0.75"/>
      <line x1="25" y1="20" x2="45" y2="20" stroke="#e8f5e8" strokeWidth="1.2" opacity="0.5"/>
      <rect x="47" y="25" width="16" height="50" rx="2" fill="none" stroke="#e8f5e8" strokeWidth="2" opacity="0.75"/>
      <rect x="65" y="15" width="22" height="60" rx="2" fill="none" stroke="#e8f5e8" strokeWidth="2" opacity="0.75"/>
      <line x1="65" y1="26" x2="87" y2="26" stroke="#e8f5e8" strokeWidth="1.2" opacity="0.5"/>
      <line x1="5" y1="75" x2="90" y2="75" stroke="#e8f5e8" strokeWidth="2.5" opacity="0.6"/>
    </svg>
  );
}
function PencilIllustration() {
  return (
    <svg viewBox="0 0 40 160" className="cb-deco cb-deco--pencil" aria-hidden="true">
      <rect x="10" y="20" width="20" height="110" rx="3" fill="none" stroke="#e8f5e8" strokeWidth="2.2" opacity="0.75"/>
      <polygon points="10,130 30,130 20,155" fill="none" stroke="#e8f5e8" strokeWidth="2" opacity="0.75"/>
      <line x1="14" y1="148" x2="26" y2="148" stroke="#f0d870" strokeWidth="1.5" opacity="0.8"/>
      <rect x="10" y="20" width="20" height="14" rx="3" fill="none" stroke="#f0d870" strokeWidth="2" opacity="0.8"/>
      <line x1="10" y1="34" x2="30" y2="34" stroke="#e8f5e8" strokeWidth="1.5" opacity="0.5"/>
      <line x1="15" y1="50" x2="25" y2="50" stroke="#e8f5e8" strokeWidth="1" opacity="0.35"/>
      <line x1="15" y1="62" x2="25" y2="62" stroke="#e8f5e8" strokeWidth="1" opacity="0.35"/>
      <line x1="15" y1="74" x2="25" y2="74" stroke="#e8f5e8" strokeWidth="1" opacity="0.35"/>
    </svg>
  );
}
function PlantIllustration() {
  return (
    <svg viewBox="0 0 80 90" className="cb-deco cb-deco--plant" aria-hidden="true">
      <line x1="40" y1="85" x2="40" y2="30" stroke="#e8f5e8" strokeWidth="2.2" opacity="0.7"/>
      <path d="M40 60 Q20 45 18 25 Q32 30 40 60" fill="none" stroke="#e8f5e8" strokeWidth="2" opacity="0.7"/>
      <path d="M40 50 Q60 35 62 15 Q48 22 40 50" fill="none" stroke="#e8f5e8" strokeWidth="2" opacity="0.7"/>
      <path d="M40 72 Q25 65 22 50 Q34 55 40 72" fill="none" stroke="#e8f5e8" strokeWidth="1.8" opacity="0.6"/>
      <path d="M40 68 Q55 60 58 45 Q46 52 40 68" fill="none" stroke="#e8f5e8" strokeWidth="1.8" opacity="0.6"/>
      <ellipse cx="40" cy="87" rx="18" ry="5" fill="none" stroke="#e8f5e8" strokeWidth="1.8" opacity="0.5"/>
    </svg>
  );
}

const STARS = [
  { top: '10%', left: '87%', size: 22, delay: 0.4 },
  { top: '26%', left: '5%',  size: 18, delay: 0.9 },
  { top: '54%', left: '91%', size: 20, delay: 1.3 },
  { top: '7%',  left: '54%', size: 14, delay: 0.6 },
  { top: '70%', left: '3%',  size: 16, delay: 1.1 },
];
function ChalkStar({ top, left, size, delay }) {
  return (
    <svg viewBox="0 0 24 24" className="cb-star"
      style={{ top, left, width: size, height: size, animationDelay: `${delay}s` }}
      aria-hidden="true">
      <polygon points="12,2 14.9,9.3 22.5,9.5 16.8,14.5 18.8,22 12,17.8 5.2,22 7.2,14.5 1.5,9.5 9.1,9.3"
        fill="none" stroke="#e8f5e8" strokeWidth="1.5" strokeLinejoin="round" opacity="0.65"/>
    </svg>
  );
}

/* ── Student illustrations (boy + girl chalk drawings) ── */
function StudentIllustrations() {
  return (
    <svg viewBox="0 0 140 100" className="sid-header__students" aria-hidden="true">
      {/* Boy */}
      <circle cx="38" cy="22" r="14" fill="none" stroke="#e8f5e8" strokeWidth="2.2"/>
      <path d="M20 95 Q20 60 38 55 Q56 60 56 95" fill="none" stroke="#e8f5e8" strokeWidth="2.2"/>
      <line x1="20" y1="70" x2="8"  y2="82" stroke="#e8f5e8" strokeWidth="2"/>
      <line x1="56" y1="70" x2="68" y2="82" stroke="#e8f5e8" strokeWidth="2"/>
      <path d="M26 95 L26 100 M50 95 L50 100" stroke="#e8f5e8" strokeWidth="2"/>
      <path d="M30 55 Q38 50 46 55" fill="none" stroke="#e8f5e8" strokeWidth="1.5"/>
      {/* Tie */}
      <path d="M36 55 L34 68 L38 72 L42 68 L40 55" fill="none" stroke="#e8f5e8" strokeWidth="1.5"/>
      {/* Girl */}
      <circle cx="102" cy="22" r="14" fill="none" stroke="#e8f5e8" strokeWidth="2.2"/>
      <path d="M84 95 Q84 60 102 55 Q120 60 120 95" fill="none" stroke="#e8f5e8" strokeWidth="2.2"/>
      <line x1="84"  y1="70" x2="72"  y2="82" stroke="#e8f5e8" strokeWidth="2"/>
      <line x1="120" y1="70" x2="132" y2="82" stroke="#e8f5e8" strokeWidth="2"/>
      <path d="M90 95 L90 100 M114 95 L114 100" stroke="#e8f5e8" strokeWidth="2"/>
      {/* Hair pigtails */}
      <path d="M90 14 Q88 6 84 8" fill="none" stroke="#e8f5e8" strokeWidth="1.8"/>
      <path d="M114 14 Q116 6 120 8" fill="none" stroke="#e8f5e8" strokeWidth="1.8"/>
      <circle cx="84" cy="8" r="2.5" fill="#e8f5e8" opacity="0.8"/>
      <circle cx="120" cy="8" r="2.5" fill="#e8f5e8" opacity="0.8"/>
      {/* Smiles */}
      <path d="M32 26 Q38 31 44 26" fill="none" stroke="#e8f5e8" strokeWidth="1.5"/>
      <path d="M96 26 Q102 31 108 26" fill="none" stroke="#e8f5e8" strokeWidth="1.5"/>
    </svg>
  );
}

/* ── Chalk tray ── */
function ChalkTray() {
  return (
    <div className="cb-tray" aria-hidden="true">
      <div className="cb-tray__inner">
        <div className="cb-chalk cb-chalk--white" />
        <div className="cb-chalk cb-chalk--white cb-chalk--short" />
        <div className="cb-chalk cb-chalk--yellow" />
        <div className="cb-chalk cb-chalk--yellow cb-chalk--short" />
        <div className="cb-duster" />
      </div>
    </div>
  );
}

/* ══════════════════════════════════════════════════════════
   Main Page
   ══════════════════════════════════════════════════════════ */
export default function ClassStudentsPage() {
  const { loading } = useAuth();
  const navigate    = useNavigate();
  const location    = useLocation();
  const classId     = location.pathname.split('/')[3];

  const [students,   setStudents]   = useState([]);
  const [className,  setClassName]  = useState('');
  const [search,     setSearch]     = useState('');
  const [loaded,     setLoaded]     = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      classesApi.list({ all: true }),
      studentsApi.list({ class: classId, limit: 200 }),
    ]).then(([classRes, studRes]) => {
      if (cancelled) return;
      const cls = (classRes.data?.data || []).find((c) => c._id === classId);
      setClassName(cls?.name || 'Class');
      setStudents(studRes.data?.data || []);
    }).catch(() => {});
    return () => { cancelled = true; };
  }, [classId]);

  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 80);
    return () => clearTimeout(t);
  }, []);

  const filtered = students.filter((s) =>
    s.name?.toLowerCase().includes(search.toLowerCase())
  );

  const goBack = () => navigate('/profile');

  if (loading) {
    return (
      <div className="cb-loading">
        <div className="cb-loading__spinner" />
        <p>Loading…</p>
      </div>
    );
  }

  return (
    <div className="cb-page">
      {/* SVG chalk filter */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <filter id="cb-chalk-filter" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" result="noise"/>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        </defs>
      </svg>

      <div className="cb-frame">
        <div className="cb-board">
          <div className="cb-board__dust" aria-hidden="true" />

          {/* Stars */}
          {STARS.map((s, i) => <ChalkStar key={i} {...s} />)}

          {/* Decorations */}
          <GlobeIllustration />
          <BooksIllustration />
          <PencilIllustration />
          <PlantIllustration />

          {/* Slogan */}
          <div className="cb-slogan" aria-label="Learn Grow Achieve">
            <span className="cb-slogan__learn">Learn</span>
            <span className="cb-slogan__grow">Grow</span>
            <span className="cb-slogan__achieve">Achieve</span>
          </div>

          {/* ── Page Header ── */}
          <header className={`sid-header ${loaded ? 'sid-header--visible' : ''}`}>
            {/* School logos block */}
            <div className="sid-header__brand">
              <img
                src="/kanchi-sankara-schools-logo.jpeg"
                alt="Kanchi Sankara Schools"
                className="sid-header__logo1"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
              <div className="sid-header__brand-divider" aria-hidden="true" />
              <img
                src="/kanchi-sankara-schools-icon.svg"
                alt="Kanchi Sankara Vidhyashram"
                className="sid-header__logo2"
                onError={(e) => { e.currentTarget.style.display = 'none'; }}
              />
              <div className="sid-header__brand-text">
                <span className="sid-header__brand-name">KANCHI SANKARA SCHOOLS</span>
                <span className="sid-header__brand-loc">WEST TIRUCHENDUR</span>
              </div>
            </div>

            {/* Title */}
            <div className="sid-header__center">
              <h1 className={`sid-title ${loaded ? 'sid-title--reveal' : ''}`}>
                {className} – Students
              </h1>
              <div className="sid-title__underline" aria-hidden="true" />
            </div>

            {/* Student illustrations */}
            <StudentIllustrations />

            {/* Back button */}
            <button className="cb-back sid-back" onClick={goBack} aria-label="Back to class selection">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              Back to Class Selection
            </button>
          </header>

          {/* ── Search bar ── */}
          <div className={`sid-search-wrap ${loaded ? 'sid-search-wrap--visible' : ''}`}>
            {/* Decorative arrows */}
            <svg viewBox="0 0 40 20" className="sid-search__arrow" aria-hidden="true">
              <path d="M38 10 L2 10 M2 10 L10 4 M2 10 L10 16" stroke="#f0d870" strokeWidth="2.5" fill="none" strokeLinecap="round"/>
            </svg>
            <div className="sid-search">
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#e8f5e8" strokeWidth="2" className="sid-search__icon" aria-hidden="true">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                type="text"
                className="sid-search__input"
                placeholder="Search students..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                aria-label="Search students"
              />
            </div>
          </div>

          {/* ── Student ID Cards Grid ── */}
          {filtered.length > 0 ? (
            <div className={`sid-grid ${loaded ? 'sid-grid--visible' : ''}`} role="list">
              {filtered.map((student, i) => (
                <StudentCard
                  key={student._id}
                  student={student}
                  index={i}
                  onClick={() => navigate(`/profile/student/${student._id}`, {
                    state: { profileParent: `/profile/class/${classId}/students` },
                  })}
                />
              ))}
            </div>
          ) : (
            <div className="sid-empty">
              <svg viewBox="0 0 24 24" width="48" height="48" fill="none" stroke="#e8f5e8" strokeWidth="1.5" opacity="0.5" aria-hidden="true">
                <path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/>
              </svg>
              <p className="sid-empty__text">
                {search ? `No students found matching "${search}"` : 'No students in this class yet.'}
              </p>
            </div>
          )}
        </div>

        <ChalkTray />
      </div>
    </div>
  );
}
