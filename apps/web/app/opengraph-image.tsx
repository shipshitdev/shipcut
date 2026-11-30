import { ImageResponse } from 'next/og';

export const dynamic = 'force-static';
export const alt = 'ShipCut — One livestream in. Long-form recap and shorts out.';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OgImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        padding: '72px',
        background:
          'radial-gradient(circle at top left, rgba(56,189,248,0.18), transparent 55%), radial-gradient(circle at bottom right, rgba(168,85,247,0.16), transparent 55%), #09090b',
        color: '#fafafa',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: 64,
            height: 64,
            borderRadius: 16,
            background: 'linear-gradient(135deg, #0d1117, #161b22)',
            border: '1px solid rgba(255,255,255,0.08)',
          }}
        >
          <svg
            role="img"
            aria-label="ShipCut"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 1024 1024"
            width="48"
            height="48"
          >
            <defs>
              <linearGradient id="og-accent" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#38bdf8" />
                <stop offset="100%" stopColor="#a855f7" />
              </linearGradient>
            </defs>
            <rect
              x="212"
              y="474"
              width="600"
              height="76"
              rx="20"
              fill="none"
              stroke="url(#og-accent)"
              strokeWidth="14"
            />
            <circle
              cx="470"
              cy="328"
              r="58"
              fill="none"
              stroke="url(#og-accent)"
              strokeWidth="32"
            />
            <circle
              cx="470"
              cy="696"
              r="58"
              fill="none"
              stroke="url(#og-accent)"
              strokeWidth="32"
            />
            <line
              x1="488"
              y1="376"
              x2="552"
              y2="494"
              stroke="url(#og-accent)"
              strokeWidth="32"
              strokeLinecap="round"
            />
            <line
              x1="488"
              y1="648"
              x2="552"
              y2="530"
              stroke="url(#og-accent)"
              strokeWidth="32"
              strokeLinecap="round"
            />
            <line
              x1="552"
              y1="494"
              x2="722"
              y2="420"
              stroke="url(#og-accent)"
              strokeWidth="32"
              strokeLinecap="round"
            />
            <line
              x1="552"
              y1="530"
              x2="722"
              y2="604"
              stroke="url(#og-accent)"
              strokeWidth="32"
              strokeLinecap="round"
            />
          </svg>
        </div>
        <div
          style={{
            fontSize: 22,
            fontWeight: 500,
            letterSpacing: '0.18em',
            textTransform: 'uppercase',
            color: '#fafafa',
          }}
        >
          ShipCut
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
        <div
          style={{
            fontSize: 76,
            fontWeight: 600,
            letterSpacing: '-0.05em',
            lineHeight: 1.05,
            color: '#fafafa',
            maxWidth: 1000,
          }}
        >
          One livestream in. Long-form recap and shorts out.
        </div>
        <div
          style={{
            fontSize: 26,
            color: '#a1a1aa',
            lineHeight: 1.35,
            maxWidth: 900,
          }}
        >
          Transcript-first desktop pipeline. Long-form recap, vertical shorts, and publish bundle
          from one source.
        </div>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          color: '#71717a',
          fontSize: 20,
          letterSpacing: '0.14em',
          textTransform: 'uppercase',
        }}
      >
        <div>shipcut.shipshit.dev</div>
        <div>Desktop · Mac · Linux</div>
      </div>
    </div>,
    { ...size },
  );
}
