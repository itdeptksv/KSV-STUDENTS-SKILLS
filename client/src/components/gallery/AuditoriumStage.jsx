import { SchoolSealLogo, SchoolShieldLogo } from './SchoolLogoCrop';

const SPARKLES = [
  { top: '9%', left: '29%', size: 12, delay: '0s' },
  { top: '14%', left: '26%', size: 8, delay: '0.8s' },
  { top: '8%', left: '70%', size: 13, delay: '0.4s' },
  { top: '16%', left: '73%', size: 8, delay: '1.2s' },
  { top: '24%', left: '19%', size: 9, delay: '1.6s' },
  { top: '23%', left: '81%', size: 9, delay: '0.6s' },
  { top: '38%', left: '14%', size: 10, delay: '1.9s' },
  { top: '36%', left: '86%', size: 10, delay: '1.1s' },
];

function TopGoldenValance() {
  return (
    <div className="gal-valance" aria-hidden="true">
      <svg viewBox="0 0 1440 120" preserveAspectRatio="none" className="gal-valance__svg">
        <defs>
          <linearGradient id="gal-gold-swag" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8C5D08" />
            <stop offset="28%" stopColor="#D49B1A" />
            <stop offset="60%" stopColor="#FFC629" />
            <stop offset="85%" stopColor="#FFD978" />
            <stop offset="100%" stopColor="#9A680A" />
          </linearGradient>
          <linearGradient id="gal-gold-deep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#5E3C04" />
            <stop offset="50%" stopColor="#B8860B" />
            <stop offset="100%" stopColor="#FFC629" />
          </linearGradient>
          <radialGradient id="gal-spot-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="35%" stopColor="#FFF3C4" />
            <stop offset="70%" stopColor="#FFC629" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#FFC629" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* Back shadow drape */}
        <path
          d="M0,0 L1440,0 L1440,56 Q1310,98 1180,52 Q1030,104 880,50 Q720,106 560,50 Q410,104 260,52 Q130,98 0,56 Z"
          fill="url(#gal-gold-deep)"
          opacity="0.92"
        />

        {/* Scalloped golden swags */}
        <path
          d="M0,0 L300,0 Q150,92 0,52 Z"
          fill="url(#gal-gold-swag)"
        />
        <path
          d="M220,0 L560,0 Q390,94 220,38 Z"
          fill="url(#gal-gold-swag)"
        />
        <path
          d="M490,0 L950,0 Q720,86 490,34 Z"
          fill="url(#gal-gold-swag)"
        />
        <path
          d="M880,0 L1220,0 Q1050,94 880,38 Z"
          fill="url(#gal-gold-swag)"
        />
        <path
          d="M1140,0 L1440,0 L1440,52 Q1290,92 1140,34 Z"
          fill="url(#gal-gold-swag)"
        />

        {/* Fold highlights inside swags */}
        <path d="M55,0 Q150,64 255,0" fill="none" stroke="#FFF8E8" strokeOpacity="0.35" strokeWidth="2.5" />
        <path d="M275,0 Q390,68 505,0" fill="none" stroke="#FFF8E8" strokeOpacity="0.35" strokeWidth="2.5" />
        <path d="M555,0 Q720,58 885,0" fill="none" stroke="#FFF8E8" strokeOpacity="0.32" strokeWidth="2.5" />
        <path d="M935,0 Q1050,68 1165,0" fill="none" stroke="#FFF8E8" strokeOpacity="0.35" strokeWidth="2.5" />
        <path d="M1185,0 Q1290,64 1390,0" fill="none" stroke="#FFF8E8" strokeOpacity="0.35" strokeWidth="2.5" />

        {/* Trim piping */}
        <path
          d="M0,52 Q150,92 270,40 Q390,94 525,36 Q720,86 915,36 Q1050,94 1170,40 Q1290,92 1440,52"
          fill="none"
          stroke="#FFD978"
          strokeWidth="3"
          opacity="0.9"
        />

        {/* Mounted top spotlights */}
        {[240, 415, 1025, 1200].map((cx, i) => (
          <g key={i}>
            <circle cx={cx} cy="24" r="24" fill="url(#gal-spot-glow)" />
            <ellipse cx={cx} cy="22" rx="9" ry="7" fill="#FFF8E8" />
          </g>
        ))}
      </svg>
    </div>
  );
}

function SideCurtain({ side }) {
  return (
    <div className={`gal-curtain gal-curtain--${side}`} aria-hidden="true">
      <svg viewBox="0 0 140 800" preserveAspectRatio="none" className="gal-curtain__svg">
        <defs>
          <linearGradient id={`gal-curtain-grad-${side}`} x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#020B21" />
            <stop offset="22%" stopColor="#082B68" />
            <stop offset="42%" stopColor="#031332" />
            <stop offset="68%" stopColor="#0D3E8F" />
            <stop offset="88%" stopColor="#061B49" />
            <stop offset="100%" stopColor="#134CA8" />
          </linearGradient>
        </defs>
        <path
          d="M0,0 L140,0 Q118,175 102,315 Q92,430 122,560 Q135,660 112,800 L0,800 Z"
          fill={`url(#gal-curtain-grad-${side})`}
        />
        <path
          d="M28,0 Q20,260 36,520 Q42,660 28,800"
          fill="none"
          stroke="rgba(255,255,255,0.12)"
          strokeWidth="6"
        />
        <path
          d="M68,0 Q54,280 72,530 Q84,660 66,800"
          fill="none"
          stroke="rgba(2,10,28,0.65)"
          strokeWidth="10"
        />
        <path
          d="M140,0 Q118,175 102,315 Q92,430 122,560 Q135,660 112,800"
          fill="none"
          stroke="#FFC629"
          strokeOpacity="0.6"
          strokeWidth="2.5"
        />
      </svg>
    </div>
  );
}

function SchoolBanner({ side }) {
  const isLeft = side === 'left';
  return (
    <aside className={`gal-banner gal-banner--${side}`} aria-hidden="true">
      <div className="gal-banner__rod" />
      <svg viewBox="0 0 120 22" className="gal-banner__cords">
        <path d="M18,0 L60,18 L102,0" fill="none" stroke="#FFC629" strokeWidth="1.8" />
        <circle cx="60" cy="4" r="3" fill="#FFD978" />
      </svg>
      <div className="gal-banner__body">
        <div className={`gal-banner__crest ${isLeft ? 'gal-banner__crest--seal' : 'gal-banner__crest--shield'}`}>
          {isLeft ? <SchoolSealLogo /> : <SchoolShieldLogo />}
        </div>
        <span className="gal-banner__title">KANCHI SANKARA</span>
        <span className="gal-banner__title">SCHOOLS</span>
        <span className="gal-banner__loc">WEST TIRUCHENDUR</span>
        {/* Traditional oil lamp (kuthuvilakku) watermark */}
        <svg viewBox="0 0 48 58" className="gal-banner__lamp">
          <path d="M24,4 Q28,12 24,18 Q20,12 24,4 Z" fill="#FFC629" />
          <path d="M14,20 Q24,26 34,20 L29,26 L19,26 Z" fill="#B8860B" />
          <rect x="22" y="26" width="4" height="18" rx="1" fill="#B8860B" />
          <path d="M12,48 Q24,42 36,48 L39,53 L9,53 Z" fill="#B8860B" />
        </svg>
      </div>
    </aside>
  );
}

function FloorParCan({ side }) {
  return (
    <svg viewBox="0 0 64 64" className={`gal-stage-par gal-stage-par--${side}`} aria-hidden="true">
      <defs>
        <radialGradient id={`par-beam-${side}`} cx="75%" cy="25%" r="65%">
          <stop offset="0%" stopColor="#FFF8E8" stopOpacity="0.95" />
          <stop offset="45%" stopColor="#FFD978" stopOpacity="0.5" />
          <stop offset="100%" stopColor="#FFC629" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="44" cy="20" r="20" fill={`url(#par-beam-${side})`} />
      <path d="M16,42 L34,20 L48,32 L30,52 Z" fill="#1C2434" stroke="#475569" strokeWidth="1.5" />
      <ellipse cx="41" cy="26" rx="6" ry="8" transform="rotate(-40 41 26)" fill="#FFF3C4" />
      <path d="M14,54 L36,54 M20,54 L20,44 M30,54 L30,44" stroke="#0F172A" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

function FlowerCluster({ className }) {
  return (
    <svg viewBox="0 0 220 74" className={className} aria-hidden="true">
      {/* Greenery base */}
      <g fill="#1B5E20">
        <ellipse cx="32" cy="56" rx="28" ry="13" transform="rotate(-12 32 56)" />
        <ellipse cx="82" cy="52" rx="34" ry="16" />
        <ellipse cx="136" cy="52" rx="34" ry="16" />
        <ellipse cx="186" cy="56" rx="28" ry="13" transform="rotate(12 186 56)" />
      </g>
      <g fill="#2E7D32">
        <ellipse cx="56" cy="46" rx="24" ry="12" transform="rotate(-18 56 46)" />
        <ellipse cx="110" cy="44" rx="28" ry="14" />
        <ellipse cx="164" cy="46" rx="24" ry="12" transform="rotate(18 164 46)" />
      </g>
      {/* Royal Blue blossoms */}
      {[
        [24, 52, 9], [52, 40, 10], [74, 54, 11], [98, 36, 11],
        [124, 46, 11], [148, 38, 10], [172, 54, 10], [196, 50, 9],
      ].map(([cx, cy, r], i) => (
        <g key={`b-${i}`}>
          <circle cx={cx} cy={cy} r={r} fill="#1D4ED8" />
          <circle cx={cx} cy={cy} r={r * 0.65} fill="#3B82F6" />
          <circle cx={cx} cy={cy} r={r * 0.25} fill="#FFD978" />
        </g>
      ))}
      {/* Cream-white daisies */}
      {[
        [38, 48, 8], [64, 34, 8], [88, 50, 9], [112, 54, 9],
        [136, 34, 8], [160, 46, 9], [184, 42, 8],
      ].map(([cx, cy, r], i) => (
        <g key={`w-${i}`}>
          <circle cx={cx} cy={cy} r={r} fill="#FFF8E8" />
          <circle cx={cx} cy={cy} r={r * 0.35} fill="#FFC629" />
        </g>
      ))}
      {/* Golden-yellow marigolds */}
      {[
        [44, 58, 7], [80, 38, 7], [108, 42, 8], [134, 56, 7], [154, 56, 7],
      ].map(([cx, cy, r], i) => (
        <g key={`y-${i}`}>
          <circle cx={cx} cy={cy} r={r} fill="#FFC629" />
          <circle cx={cx} cy={cy} r={r * 0.45} fill="#FFF3C4" />
        </g>
      ))}
    </svg>
  );
}

export default function AuditoriumStage({ children }) {
  return (
    <div className="gal-stage">
      {/* Vignette */}
      <div className="gal-stage__vignette" aria-hidden="true" />

      {/* Spotlight beams */}
      <div className="gal-beams" aria-hidden="true">
        <div className="gal-beam gal-beam--l1" />
        <div className="gal-beam gal-beam--l2" />
        <div className="gal-beam gal-beam--r2" />
        <div className="gal-beam gal-beam--r1" />
      </div>

      {/* Sparkles */}
      <div className="gal-sparkles" aria-hidden="true">
        {SPARKLES.map((s, idx) => (
          <svg
            key={idx}
            viewBox="0 0 24 24"
            className="gal-sparkle"
            style={{ top: s.top, left: s.left, width: s.size, height: s.size, animationDelay: s.delay }}
          >
            <path d="M12 0 L14.6 9.4 L24 12 L14.6 14.6 L12 24 L9.4 14.6 L0 12 L9.4 9.4 Z" fill="currentColor" />
          </svg>
        ))}
      </div>

      {/* Golden top drapes & royal-blue side curtains */}
      <TopGoldenValance />
      <SideCurtain side="left" />
      <SideCurtain side="right" />

      {/* Left & Right Traditional School Banners */}
      <SchoolBanner side="left" />
      <SchoolBanner side="right" />

      {/* Glossy Wooden Stage Floor */}
      <div className="gal-floor" aria-hidden="true">
        <div className="gal-floor__deck" />
      </div>

      {/* Corner stage floor lights & flowers */}
      <FloorParCan side="left" />
      <FloorParCan side="right" />
      <FlowerCluster className="gal-flowers-corner gal-flowers-corner--left" />
      <FlowerCluster className="gal-flowers-corner gal-flowers-corner--right" />

      {/* Bottom stage apron floral garlands */}
      <div className="gal-flowers-edge" aria-hidden="true">
        <FlowerCluster className="gal-flowers-edge__cluster" />
        <FlowerCluster className="gal-flowers-edge__center" />
        <FlowerCluster className="gal-flowers-edge__cluster" />
      </div>

      {/* Main foreground gallery content */}
      <div className="gal-content">{children}</div>
    </div>
  );
}
