import { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../../context/AuthContext';
import { Eye, EyeOff, Mail, Lock, User, LogIn, ShieldCheck } from 'lucide-react';
import SchoolBrand from '../../components/common/SchoolBrand';
import toast from 'react-hot-toast';

const schema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(1, 'Password is required'),
});

/* ── Metallic lanyard clip + rope ── */
function Lanyard() {
  return (
    <div className="lp-lanyard" aria-hidden="true">
      <svg className="lp-lanyard__rope" width="80" height="68" viewBox="0 0 80 68" fill="none">
        {/* Left strap */}
        <path d="M40 0 C28 16 12 24 12 44 C12 58 24 68 40 68" stroke="#1e3a5f" strokeWidth="5.5" strokeLinecap="round" fill="none"/>
        {/* Right strap */}
        <path d="M40 0 C52 16 68 24 68 44 C68 58 56 68 40 68" stroke="#1e3a5f" strokeWidth="5.5" strokeLinecap="round" fill="none"/>
        {/* Gold highlight */}
        <path d="M40 0 C28 16 12 24 12 44 C12 58 24 68 40 68" stroke="#c8a84b" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.55"/>
        <path d="M40 0 C52 16 68 24 68 44 C68 58 56 68 40 68" stroke="#c8a84b" strokeWidth="1.5" strokeLinecap="round" fill="none" opacity="0.55"/>
      </svg>
      {/* Metallic clip */}
      <svg className="lp-lanyard__clip" width="32" height="24" viewBox="0 0 32 24" fill="none">
        <rect x="1" y="1" width="30" height="22" rx="5" fill="url(#cg)" stroke="#9a7a28" strokeWidth="1.5"/>
        <rect x="6" y="6" width="20" height="12" rx="2.5" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="1"/>
        <rect x="9" y="10" width="14" height="4" rx="2" fill="rgba(255,255,255,0.2)"/>
        <defs>
          <linearGradient id="cg" x1="0" y1="0" x2="0" y2="24" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#f0d870"/>
            <stop offset="45%" stopColor="#c8a84b"/>
            <stop offset="100%" stopColor="#8a6a10"/>
          </linearGradient>
        </defs>
      </svg>
    </div>
  );
}

/* ── Gold wave curves inside the navy header ── */
function HeaderWaves() {
  return (
    <svg className="lp-header__waves" viewBox="0 0 380 52" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 26 C60 4 120 48 190 26 C260 4 320 48 380 26 L380 52 L0 52 Z" fill="rgba(200,168,75,0.15)"/>
      <path d="M0 34 C70 10 150 54 230 30 C300 8 345 46 380 34 L380 52 L0 52 Z" fill="rgba(200,168,75,0.25)"/>
      <path d="M0 42 C90 20 170 58 260 38 C320 22 355 48 380 42 L380 52 L0 52 Z" fill="rgba(200,168,75,0.42)"/>
    </svg>
  );
}

/* ── Gold wave curves at card footer ── */
function FooterWaves() {
  return (
    <svg className="lp-footer__waves" viewBox="0 0 380 36" preserveAspectRatio="none" aria-hidden="true">
      <path d="M0 18 C80 2 160 34 240 18 C300 6 345 28 380 18 L380 36 L0 36 Z" fill="rgba(200,168,75,0.20)"/>
      <path d="M0 26 C90 8 180 40 270 22 C325 10 358 32 380 26 L380 36 L0 36 Z" fill="rgba(200,168,75,0.40)"/>
    </svg>
  );
}

/* ── Subtle campus building silhouette ── */
function CampusIllustration() {
  return (
    <div className="lp-campus" aria-hidden="true">
      <svg viewBox="0 0 900 220" preserveAspectRatio="xMidYMax meet">
        {/* Main building body */}
        <rect x="300" y="90" width="300" height="130" rx="3" fill="#1e3a5f" opacity="0.055"/>
        {/* Portico / top band */}
        <rect x="340" y="58" width="220" height="34" rx="2" fill="#1e3a5f" opacity="0.07"/>
        {/* Roof triangle */}
        <polygon points="450,22 560,58 340,58" fill="#1e3a5f" opacity="0.065"/>
        {/* Flagpole */}
        <rect x="448" y="4" width="4" height="20" fill="#c8a84b" opacity="0.45"/>
        <polygon points="452,4 474,12 452,20" fill="#c8a84b" opacity="0.45"/>
        {/* Main windows row 1 */}
        {[320,368,416,464,512].map(x => (
          <rect key={x} x={x} y="108" width="24" height="30" rx="2" fill="#c8a84b" opacity="0.09"/>
        ))}
        {/* Main windows row 2 */}
        {[320,368,416,464,512].map(x => (
          <rect key={x+1000} x={x} y="158" width="24" height="30" rx="2" fill="#1e3a5f" opacity="0.07"/>
        ))}
        {/* Door */}
        <rect x="432" y="185" width="36" height="35" rx="3" fill="#1e3a5f" opacity="0.10"/>
        <circle cx="464" cy="204" r="3" fill="#c8a84b" opacity="0.35"/>
        {/* Left wing */}
        <rect x="140" y="130" width="160" height="90" rx="2" fill="#1e3a5f" opacity="0.045"/>
        <rect x="165" y="112" width="110" height="20" rx="2" fill="#1e3a5f" opacity="0.055"/>
        {[160,198,236].map(x => (
          <rect key={x} x={x} y="148" width="20" height="24" rx="2" fill="#1e3a5f" opacity="0.055"/>
        ))}
        {/* Right wing */}
        <rect x="600" y="130" width="160" height="90" rx="2" fill="#1e3a5f" opacity="0.045"/>
        <rect x="625" y="112" width="110" height="20" rx="2" fill="#1e3a5f" opacity="0.055"/>
        {[620,658,696].map(x => (
          <rect key={x} x={x} y="148" width="20" height="24" rx="2" fill="#1e3a5f" opacity="0.055"/>
        ))}
        {/* Trees */}
        <ellipse cx="80" cy="168" rx="30" ry="40" fill="#1e3a5f" opacity="0.04"/>
        <rect x="77" y="168" width="6" height="28" fill="#1e3a5f" opacity="0.05"/>
        <ellipse cx="820" cy="168" rx="30" ry="40" fill="#1e3a5f" opacity="0.04"/>
        <rect x="817" y="168" width="6" height="28" fill="#1e3a5f" opacity="0.05"/>
        <ellipse cx="30" cy="185" rx="22" ry="28" fill="#1e3a5f" opacity="0.035"/>
        <ellipse cx="870" cy="185" rx="22" ry="28" fill="#1e3a5f" opacity="0.035"/>
        {/* Ground */}
        <rect x="0" y="218" width="900" height="2" fill="#1e3a5f" opacity="0.05"/>
      </svg>
    </div>
  );
}

/* ── Page bottom wave + taglines ── */
function BottomWave() {
  return (
    <div className="lp-bottom-wave" aria-hidden="true">
      <svg viewBox="0 0 1440 110" preserveAspectRatio="none">
        <path d="M0 55 C240 0 480 110 720 55 C960 0 1200 110 1440 55 L1440 110 L0 110 Z" fill="#1e3a5f" opacity="0.88"/>
        <path d="M0 72 C200 30 500 100 800 65 C1100 30 1300 90 1440 72 L1440 110 L0 110 Z" fill="#c8a84b" opacity="0.16"/>
      </svg>
      <div className="lp-bottom-wave__text">
        <span>Empowering Educators&hellip;</span>
        <span className="lp-bottom-wave__sep">✦</span>
        <span>Building a Better Future&hellip;</span>
      </div>
    </div>
  );
}

/* ── Main component ── */
export default function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
  });

  if (user) return <Navigate to="/skills" replace />;

  const onSubmit = async ({ email, password }) => {
    setLoading(true);
    try {
      const loggedUser = await login(email, password);
      toast.success(`Welcome, ${loggedUser.name}!`);
      navigate('/skills', { replace: true });
    } catch (err) {
      toast.error(err.response?.data?.message || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="lp-page">

      {/* Background decorations */}
      <CampusIllustration />
      <BottomWave />

      {/* Centered card column */}
      <div className="lp-card-wrap">
        <Lanyard />

        {/* ════ Staff ID Badge ════ */}
        <main className="lp-card" role="main" aria-label="Staff Portal login">

          {/* Laminate shine sweep */}
          <div className="lp-card__shine" aria-hidden="true" />

          {/* ── Navy header band ── */}
          <div className="lp-header">

            {/* Punch hole */}
            <div className="lp-header__hole-row" aria-hidden="true">
              <span className="lp-header__hole" />
            </div>

            {/* STAFF ID chip */}
            <span className="lp-header__chip">✦ STAFF ID ✦</span>

            {/* Animated school logo */}
            <SchoolBrand size="login" align="center" className="lp-header__logo school-logo" />

            {/* School name block */}
            <div className="lp-header__school">
              <span className="lp-header__school-main">KANCHI</span>
              <span className="lp-header__school-sub">Skill Education</span>
            </div>

            {/* Gold-bordered staff avatar */}
            <div className="lp-header__avatar-ring" aria-label="Staff photo placeholder">
              <div className="lp-header__avatar">
                <User size={38} strokeWidth={1.4} />
              </div>
              <span className="lp-header__avatar-badge">
                <ShieldCheck size={11} strokeWidth={2.5} />
              </span>
            </div>

            {/* Gold wave curves */}
            <HeaderWaves />
          </div>

          {/* ── White form body ── */}
          <div className="lp-body">

            <header className="lp-body__header">
              <h1 className="lp-body__title">Login</h1>
            </header>

            <form onSubmit={handleSubmit(onSubmit)} className="lp-form" noValidate>

              {/* Email Address */}
              <div className="lp-field-group">
                <label htmlFor="lp-email" className="lp-label">Email Address</label>
                <div className="lp-field">
                  <Mail size={16} className="lp-field__icon" aria-hidden="true" />
                  <input
                    id="lp-email"
                    {...register('email')}
                    type="email"
                    autoComplete="email"
                    placeholder="staff@school.edu"
                    aria-invalid={errors.email ? 'true' : 'false'}
                    aria-describedby={errors.email ? 'lp-email-err' : undefined}
                    className="lp-field__input"
                  />
                </div>
                {errors.email && (
                  <p id="lp-email-err" className="lp-error" role="alert">{errors.email.message}</p>
                )}
              </div>

              {/* Password */}
              <div className="lp-field-group">
                <label htmlFor="lp-password" className="lp-label">Password</label>
                <div className="lp-field">
                  <Lock size={16} className="lp-field__icon" aria-hidden="true" />
                  <input
                    id="lp-password"
                    {...register('password')}
                    type={showPass ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    aria-invalid={errors.password ? 'true' : 'false'}
                    aria-describedby={errors.password ? 'lp-pw-err' : undefined}
                    className="lp-field__input lp-field__input--pw"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPass(v => !v)}
                    className="lp-field__toggle"
                    aria-label={showPass ? 'Hide password' : 'Show password'}
                  >
                    {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                  </button>
                </div>
                {errors.password && (
                  <p id="lp-pw-err" className="lp-error" role="alert">{errors.password.message}</p>
                )}
              </div>

              {/* Sign In button */}
              <button type="submit" disabled={loading} className="lp-btn">
                {loading ? (
                  <>
                    <span className="lp-btn__spinner" aria-hidden="true" />
                    Signing in&hellip;
                  </>
                ) : (
                  <>
                    <LogIn size={17} aria-hidden="true" />
                    Sign In
                  </>
                )}
              </button>

            </form>

            {/* Authorized note */}
            <p className="lp-body__note">
              <ShieldCheck size={13} aria-hidden="true" />
              Authorized personnel only
            </p>
          </div>

          {/* ── Card footer band ── */}
          <div className="lp-footer">
            <FooterWaves />
            <div className="lp-footer__content">
              <span className="lp-footer__name">KANCHI</span>
              <span className="lp-footer__sub">Skill Education</span>
            </div>
          </div>

        </main>
      </div>

    </div>
  );
}
