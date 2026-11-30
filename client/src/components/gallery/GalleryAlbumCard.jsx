import { useId } from 'react';
import { ChevronRight, Folder, Image as ImageIcon } from 'lucide-react';
import { SchoolSealLogo, SchoolShieldLogo } from './SchoolLogoCrop';

export default function GalleryAlbumCard({ album, count, areaName, hasCover, cover, onOpen }) {
  const waveGradId = useId();
  return (
    <button
      type="button"
      onClick={() => onOpen(album)}
      className="gal-card group"
      aria-label={`Open gallery ${album.title}`}
    >
      <div className="gal-card__inner">
        {/* ── Navy & Gold Header ── */}
        <div className="gal-card__header">
          <div className="gal-card__logos">
            <div className="gal-card__logo-seal">
              <SchoolSealLogo />
            </div>
            <div className="gal-card__logo-divider" aria-hidden="true" />
            <div className="gal-card__logo-shield">
              <SchoolShieldLogo />
            </div>
          </div>

          <div className="gal-card__school">
            <span className="gal-card__school-title">KANCHI SANKARA</span>
            <span className="gal-card__school-title">SCHOOLS</span>
            <div className="gal-card__loc-row">
              <span className="gal-card__loc-line" aria-hidden="true" />
              <span className="gal-card__loc-pill">WEST TIRUCHENDUR</span>
              <span className="gal-card__loc-line gal-card__loc-line--right" aria-hidden="true" />
            </div>
          </div>

          {/* Sweeping Golden Curved Divider */}
          <div className="gal-card__wave" aria-hidden="true">
            <svg viewBox="0 0 400 24" preserveAspectRatio="none">
              <defs>
                <linearGradient id={waveGradId} x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stopColor="#B8860B" />
                  <stop offset="35%" stopColor="#FFD978" />
                  <stop offset="65%" stopColor="#FFC629" />
                  <stop offset="100%" stopColor="#B8860B" />
                </linearGradient>
              </defs>
              <path
                d="M0,22 C110,22 230,2 400,2 L400,24 L0,24 Z"
                fill="#FFFDF8"
              />
              <path
                d="M0,21 C110,21 230,1 400,1"
                fill="none"
                stroke={`url(#${waveGradId})`}
                strokeWidth="3.5"
              />
            </svg>
          </div>
        </div>

        {/* ── Cream-White Exhibition Body ── */}
        <div className="gal-card__body">
          {/* Bottom-right navy & gold decorative corner swoosh */}
          <svg viewBox="0 0 120 44" className="gal-card__corner-swoosh" preserveAspectRatio="none" aria-hidden="true">
            <path d="M120,0 C82,22 42,36 0,44 L120,44 Z" fill="#061B49" />
            <path d="M120,0 C82,22 42,36 0,44" fill="none" stroke="#FFC629" strokeWidth="2.5" />
          </svg>

          {/* Left Large Thumbnail */}
          <div className="gal-card__thumb-wrap">
            {hasCover ? (
              <img
                src={cover}
                alt={album.title}
                loading="lazy"
                className="gal-card__thumb"
              />
            ) : (
              <div className="gal-card__thumb-fallback">
                <ImageIcon size={30} className="opacity-45" />
              </div>
            )}
            {!album.isPublic && (
              <span className="gal-card__privacy">Private</span>
            )}
          </div>

          {/* Right Info Stack */}
          <div className="gal-card__info">
            <div>
              <div className="gal-card__top">
                <h3 className="gal-card__title">{album.title}</h3>
                <span className="gal-card__count">
                  {count} Item{count === 1 ? '' : 's'}
                </span>
              </div>
              {album.description && (
                <p className="gal-card__desc">{album.description}</p>
              )}
            </div>

            <div>
              <div className="gal-card__divider" aria-hidden="true" />
              <div className="gal-card__footer">
                <span className="gal-card__cat">
                  <Folder size={15} className="gal-card__cat-icon" fill="#082B68" fillOpacity="0.18" />
                  <span className="gal-card__cat-name">{areaName || 'General Gallery'}</span>
                </span>
                <span className="gal-card__arrow" aria-hidden="true">
                  <ChevronRight size={16} strokeWidth={2.6} />
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </button>
  );
}
