export function LogoMark({ className = 'h-8 w-8' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 1024 1024"
      aria-hidden="true"
      className={className}
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="shipcut-bg" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0d1117" />
          <stop offset="100%" stopColor="#161b22" />
        </linearGradient>
        <linearGradient id="shipcut-accent" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#38bdf8" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
        <linearGradient id="shipcut-glow" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.28" />
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0.16" />
        </linearGradient>
        <filter id="shipcut-soft-glow" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="18" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect width="1024" height="1024" rx="230" ry="230" fill="url(#shipcut-bg)" />
      <rect
        width="1024"
        height="1024"
        rx="230"
        ry="230"
        fill="none"
        stroke="url(#shipcut-accent)"
        strokeWidth="2"
        opacity="0.18"
      />
      <ellipse
        cx="512"
        cy="512"
        rx="260"
        ry="260"
        fill="url(#shipcut-glow)"
        filter="url(#shipcut-soft-glow)"
      />

      {/* Filmstrip bar with perforations */}
      <rect x="212" y="474" width="600" height="76" rx="20" fill="none" stroke="url(#shipcut-accent)" strokeWidth="10" opacity="0.85" />
      <circle cx="262" cy="512" r="10" fill="url(#shipcut-accent)" opacity="0.75" />
      <circle cx="322" cy="512" r="10" fill="url(#shipcut-accent)" opacity="0.75" />
      <circle cx="382" cy="512" r="10" fill="url(#shipcut-accent)" opacity="0.75" />
      <circle cx="642" cy="512" r="10" fill="url(#shipcut-accent)" opacity="0.75" />
      <circle cx="702" cy="512" r="10" fill="url(#shipcut-accent)" opacity="0.75" />
      <circle cx="762" cy="512" r="10" fill="url(#shipcut-accent)" opacity="0.75" />

      {/* Scissor handles */}
      <circle cx="470" cy="328" r="58" fill="none" stroke="url(#shipcut-accent)" strokeWidth="28" />
      <circle cx="470" cy="696" r="58" fill="none" stroke="url(#shipcut-accent)" strokeWidth="28" />

      {/* Scissor blades meeting at filmstrip */}
      <line x1="488" y1="376" x2="552" y2="494" stroke="url(#shipcut-accent)" strokeWidth="28" strokeLinecap="round" />
      <line x1="488" y1="648" x2="552" y2="530" stroke="url(#shipcut-accent)" strokeWidth="28" strokeLinecap="round" />
      <line x1="552" y1="494" x2="722" y2="420" stroke="url(#shipcut-accent)" strokeWidth="28" strokeLinecap="round" />
      <line x1="552" y1="530" x2="722" y2="604" stroke="url(#shipcut-accent)" strokeWidth="28" strokeLinecap="round" />

      <line x1="312" y1="800" x2="712" y2="800" stroke="url(#shipcut-accent)" strokeWidth="2" opacity="0.2" />
    </svg>
  );
}
