import { useEffect, useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate, useParams } from 'react-router-dom';
import { classes as classesApi, students as studentsApi } from '../../services';
import toast from 'react-hot-toast';

async function loadAllStudents() {
  const firstPage = await studentsApi.list({ page: 1, limit: 100 });
  const firstData = firstPage.data?.data || [];
  const pagination = firstPage.data?.pagination || {};
  const totalPages = Math.max(1, Number(pagination.totalPages || pagination.pages || 1));
  if (totalPages === 1) return firstData;
  const rest = await Promise.all(
    Array.from({ length: totalPages - 1 }, (_, i) =>
      studentsApi.list({ page: i + 2, limit: 100 })
    )
  );
  return firstData.concat(...rest.map((r) => r.data?.data || []));
}

/* ── SVG decorations ─────────────────────────────────────── */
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

function GradCapIcon() {
  return (
    <svg viewBox="0 0 48 40" className="cb-card__cap" aria-hidden="true">
      <polygon points="24,4 46,16 24,28 2,16" fill="none" stroke="#e8f5e8" strokeWidth="2.5" strokeLinejoin="round"/>
      <path d="M10 21 L10 33 Q24 40 38 33 L38 21" fill="none" stroke="#e8f5e8" strokeWidth="2.5" strokeLinejoin="round"/>
      <line x1="46" y1="16" x2="46" y2="28" stroke="#e8f5e8" strokeWidth="2.5"/>
      <circle cx="46" cy="29" r="2.5" fill="#e8f5e8"/>
    </svg>
  );
}

function HeaderGradCap() {
  return (
    <svg viewBox="0 0 80 70" className="cb-header__gradcap" aria-hidden="true">
      <polygon points="40,6 76,26 40,46 4,26" fill="none" stroke="#e8f5e8" strokeWidth="3" strokeLinejoin="round"/>
      <path d="M16 34 L16 54 Q40 66 64 54 L64 34" fill="none" stroke="#e8f5e8" strokeWidth="3" strokeLinejoin="round"/>
      <line x1="76" y1="26" x2="76" y2="46" stroke="#e8f5e8" strokeWidth="3"/>
      <circle cx="76" cy="47" r="4" fill="#e8f5e8"/>
      <line x1="64" y1="54" x2="68" y2="66" stroke="#f0d870" strokeWidth="2.5"/>
      <circle cx="68" cy="67" r="3" fill="#f0d870"/>
      <line x1="68" y1="60" x2="74" y2="56" stroke="#f0d870" strokeWidth="2"/>
      <line x1="68" y1="58" x2="76" y2="58" stroke="#f0d870" strokeWidth="2"/>
      <line x1="68" y1="56" x2="74" y2="60" stroke="#f0d870" strokeWidth="2"/>
    </svg>
  );
}

function BookLogoIcon() {
  return (
    <svg viewBox="0 0 60 55" className="cb-logo__icon" aria-hidden="true">
      <path d="M5 45 Q5 8 30 5 Q55 8 55 45" fill="none" stroke="#e8f5e8" strokeWidth="2.5"/>
      <line x1="30" y1="5" x2="30" y2="45" stroke="#e8f5e8" strokeWidth="2"/>
      <path d="M12 15 Q20 12 30 14" fill="none" stroke="#e8f5e8" strokeWidth="1.8" opacity="0.7"/>
      <path d="M48 15 Q40 12 30 14" fill="none" stroke="#e8f5e8" strokeWidth="1.8" opacity="0.7"/>
      <path d="M10 25 Q20 22 30 24" fill="none" stroke="#e8f5e8" strokeWidth="1.5" opacity="0.6"/>
      <path d="M50 25 Q40 22 30 24" fill="none" stroke="#e8f5e8" strokeWidth="1.5" opacity="0.6"/>
      <path d="M5 45 Q30 50 55 45" fill="none" stroke="#e8f5e8" strokeWidth="2.5"/>
      <circle cx="30" cy="2" r="3" fill="#e8f5e8" opacity="0.9"/>
      <line x1="26" y1="0" x2="34" y2="0" stroke="#e8f5e8" strokeWidth="1.5" opacity="0.7"/>
    </svg>
  );
}

/* ── Stars ───────────────────────────────────────────────── */
const STARS = [
  { top: '12%', left: '88%', size: 22, delay: 0.4 },
  { top: '28%', left: '6%',  size: 18, delay: 0.9 },
  { top: '55%', left: '92%', size: 20, delay: 1.3 },
  { top: '8%',  left: '55%', size: 14, delay: 0.6 },
  { top: '72%', left: '4%',  size: 16, delay: 1.1 },
];

function ChalkStar({ top, left, size, delay }) {
  return (
    <svg
      viewBox="0 0 24 24"
      className="cb-star"
      style={{ top, left, width: size, height: size, animationDelay: `${delay}s` }}
      aria-hidden="true"
    >
      <polygon
        points="12,2 14.9,9.3 22.5,9.5 16.8,14.5 18.8,22 12,17.8 5.2,22 7.2,14.5 1.5,9.5 9.1,9.3"
        fill="none" stroke="#e8f5e8" strokeWidth="1.5" strokeLinejoin="round" opacity="0.65"
      />
    </svg>
  );
}

/* ── Chalk tray items ────────────────────────────────────── */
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

/* ── Main component ──────────────────────────────────────── */
export default function ClassSelectionPage() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();

  const [classes, setClasses] = useState([]);
  const [studentCounts, setStudentCounts] = useState(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    classesApi.list({ all: true })
      .then((r) => { if (!cancelled) setClasses(r.data?.data || []); })
      .catch(() => { if (!cancelled) toast.error('Failed to load classes'); });

    loadAllStudents()
      .then((students) => {
        if (cancelled) return;
        setStudentCounts(
          students.reduce((acc, s) => {
            const id = s.class?._id || s.class;
            if (id) acc[id] = (acc[id] || 0) + 1;
            return acc;
          }, {})
        );
      })
      .catch(() => { if (!cancelled) toast.error('Failed to load student counts'); });

    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setLoaded(true), 80);
    return () => clearTimeout(t);
  }, []);

  const canShowCount = (classId) => {
    if (studentCounts === null) return false;
    if (user?.role !== 'class_teacher') return true;
    return (user.assignedClasses || []).some((a) => (a?._id || a) === classId);
  };

  const handleSelect = (classId) => navigate(`/profile/class/${classId}/students`);
  const goBack = () => navigate('/home');

  if (loading) {
    return (
      <div className="cb-loading">
        <div className="cb-loading__spinner" />
        <p>Loading…</p>
      </div>
    );
  }

  /* Build 3-column layout matching reference exactly */
  const col1 = classes.filter((_, i) => i % 3 === 0);
  const col2 = classes.filter((_, i) => i % 3 === 1);
  const col3 = classes.filter((_, i) => i % 3 === 2);

  const renderCard = (cls, idx) => {
    const count = canShowCount(cls._id) ? (studentCounts?.[cls._id] ?? 0) : null;
    return (
      <button
        key={cls._id}
        className={`cb-card ${loaded ? 'cb-card--visible' : ''}`}
        style={{ animationDelay: `${idx * 70}ms` }}
        onClick={() => handleSelect(cls._id)}
        aria-label={`Select ${cls.name}`}
      >
        <GradCapIcon />
        <span className="cb-card__name">{cls.name}</span>
        {count !== null && (
          <span className="cb-card__count">({count} students)</span>
        )}
      </button>
    );
  };

  return (
    <div className="cb-page">
      {/* SVG chalk filter — must be in DOM for CSS filter:url() */}
      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
        <defs>
          <filter id="cb-chalk-filter" x="-5%" y="-5%" width="110%" height="110%">
            <feTurbulence type="fractalNoise" baseFrequency="0.65" numOctaves="3" stitchTiles="stitch" result="noise"/>
            <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" xChannelSelector="R" yChannelSelector="G"/>
          </filter>
        </defs>
      </svg>
      {/* Wooden frame */}
      <div className="cb-frame">
        {/* Board surface */}
        <div className="cb-board">
          {/* Chalk dust texture overlay */}
          <div className="cb-board__dust" aria-hidden="true" />

          {/* Stars */}
          {STARS.map((s, i) => <ChalkStar key={i} {...s} />)}

          {/* Decorations */}
          <GlobeIllustration />
          <BooksIllustration />
          <PencilIllustration />
          <PlantIllustration />

          {/* Learn / Grow / Achieve */}
          <div className="cb-slogan" aria-label="Learn Grow Achieve">
            <span className="cb-slogan__learn">Learn</span>
            <span className="cb-slogan__grow">Grow</span>
            <span className="cb-slogan__achieve">Achieve</span>
          </div>

          {/* ── Header ── */}
          <header className={`cb-header ${loaded ? 'cb-header--visible' : ''}`}>
            {/* Logo */}
            <div className="cb-logo">
              <BookLogoIcon />
              <div className="cb-logo__text">
                <span className="cb-logo__ksv">KSV</span>
                <span className="cb-logo__sub">Skill Education</span>
              </div>
            </div>

            {/* Divider */}
            <div className="cb-header__divider" aria-hidden="true" />

            {/* Title */}
            <div className="cb-header__center">
              <h1 className={`cb-title ${loaded ? 'cb-title--reveal' : ''}`}>
                Select a Class
              </h1>
              <div className="cb-title__underline" aria-hidden="true" />
            </div>

            {/* Grad cap */}
            <HeaderGradCap />

            {/* Back button */}
            <button className="cb-back" onClick={goBack} aria-label="Go back">
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              Back
            </button>
          </header>

          {/* ── Class grid ── */}
          <div className="cb-grid" role="list" aria-label="Class selection">
            <div className="cb-grid__col" role="group">
              {col1.map((cls, i) => renderCard(cls, i * 3))}
            </div>
            <div className="cb-grid__col" role="group">
              {col2.map((cls, i) => renderCard(cls, i * 3 + 1))}
            </div>
            <div className="cb-grid__col" role="group">
              {col3.map((cls, i) => renderCard(cls, i * 3 + 2))}
            </div>
          </div>
        </div>

        {/* Chalk tray */}
        <ChalkTray />
      </div>
    </div>
  );
}
