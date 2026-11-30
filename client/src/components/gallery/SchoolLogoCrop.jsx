import schoolLogosImg from '../../assets/student profile logo.jpeg';

/**
 * Renders the circular Kanchi Sri Sankara Academy seal cropped cleanly
 * from the shared school crest asset.
 */
export function SchoolSealLogo({ className = 'w-full h-full' }) {
  return (
    <svg
      viewBox="88 26 650 564"
      className={className}
      role="img"
      aria-label="Kanchi Sri Sankara Academy Logo"
      preserveAspectRatio="xMidYMid meet"
    >
      <image href={schoolLogosImg} x="0" y="0" width="1536" height="1024" />
    </svg>
  );
}

/**
 * Renders the Kanchi Sankara Vidhyashram shield crest cropped cleanly
 * from the shared school crest asset.
 */
export function SchoolShieldLogo({ className = 'w-full h-full' }) {
  return (
    <svg
      viewBox="785 20 648 568"
      className={className}
      role="img"
      aria-label="Kanchi Sankara Vidhyashram Crest"
      preserveAspectRatio="xMidYMid meet"
    >
      <image href={schoolLogosImg} x="0" y="0" width="1536" height="1024" />
    </svg>
  );
}
