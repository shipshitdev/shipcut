import {
  ArrowRight,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Check,
  Clock3,
  ExternalLink,
  Scissors,
  Sparkles,
} from '@shipcut/ui';

type PreviewFrame = {
  eyebrow: string;
  title: string;
  subtitle: string;
  accent: string;
  bullets: string[];
};

const previewFrames: PreviewFrame[] = [
  {
    eyebrow: 'Transcript Deck',
    title: 'Source to section map',
    subtitle: 'Captions first. Local Whisper only when needed.',
    accent: '#38bdf8',
    bullets: ['842 transcript segments', 'beat scoring + cleanup', 'edit plan generated'],
  },
  {
    eyebrow: 'Clip Board',
    title: 'Shorts pack',
    subtitle: '15s / 30s / 60s outputs with captions burned in.',
    accent: '#f59e0b',
    bullets: ['YouTube Shorts', 'Instagram Reels', 'TikTok + X'],
  },
  {
    eyebrow: 'Publish Handoff',
    title: 'Metadata bundle',
    subtitle: 'Every artifact stays grouped in one workspace.',
    accent: '#34d399',
    bullets: ['render path', 'title + description', 'upload-ready files'],
  },
];

const featureCards = [
  {
    icon: Clock3,
    label: 'Free-first transcript',
    title: 'Pull subtitles before you burn CPU.',
    text: 'ShipCut reuses source captions first, then falls back to local Whisper only when there is no good transcript to work from.',
  },
  {
    icon: Scissors,
    label: 'Narrative long-form',
    title: 'Condense the VOD into something watchable.',
    text: 'The pipeline scores sections, trims dead air, and rebuilds a meandering livestream into a tighter story without opening a full editor.',
  },
  {
    icon: Sparkles,
    label: 'Shorts + publish',
    title: 'Get clips and handoff packages in one pass.',
    text: 'Every run can output long-form, shorts, metadata, and upload-ready bundles for YouTube, Instagram, TikTok, and X.',
  },
];

const workflowSteps = [
  'Ingest source media or pull it from YouTube.',
  'Resolve transcript from subtitles or local Whisper.',
  'Score sections, choose hooks, and build edit plans.',
  'Render outputs and package platform metadata.',
];

const benefitBullets = [
  'Transcript-first selection keeps every cut decision explainable.',
  'Workspace folders keep source media, transcript, and outputs together.',
  'Publish bundles reduce the final upload grind after rendering.',
  'Desktop-first flow keeps large media local instead of shipping it to a SaaS.',
];

function createPreviewImage(frame: PreviewFrame): string {
  const svg = `
    <svg width="1280" height="820" viewBox="0 0 1280 820" fill="none" xmlns="http://www.w3.org/2000/svg">
      <rect width="1280" height="820" rx="30" fill="#0A0C0F"/>
      <rect x="28" y="28" width="1224" height="764" rx="24" fill="#101318" stroke="rgba(255,255,255,0.08)"/>
      <rect x="60" y="68" width="260" height="34" rx="17" fill="rgba(255,255,255,0.04)"/>
      <circle cx="86" cy="85" r="8" fill="${frame.accent}"/>
      <rect x="106" y="79" width="110" height="12" rx="6" fill="rgba(255,255,255,0.8)"/>
      <rect x="60" y="148" width="454" height="248" rx="24" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)"/>
      <rect x="90" y="178" width="196" height="16" rx="8" fill="rgba(255,255,255,0.12)"/>
      <rect x="90" y="214" width="330" height="14" rx="7" fill="rgba(255,255,255,0.72)"/>
      <rect x="90" y="248" width="280" height="12" rx="6" fill="rgba(255,255,255,0.18)"/>
      <rect x="90" y="310" width="170" height="36" rx="18" fill="${frame.accent}"/>
      <rect x="90" y="450" width="1130" height="118" rx="22" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.06)"/>
      <rect x="90" y="610" width="1130" height="130" rx="22" fill="rgba(255,255,255,0.02)" stroke="rgba(255,255,255,0.06)"/>
      <rect x="554" y="148" width="318" height="250" rx="24" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)"/>
      <rect x="910" y="148" width="310" height="250" rx="24" fill="rgba(255,255,255,0.03)" stroke="rgba(255,255,255,0.06)"/>
      <rect x="582" y="176" width="170" height="14" rx="7" fill="rgba(255,255,255,0.7)"/>
      <rect x="938" y="176" width="150" height="14" rx="7" fill="rgba(255,255,255,0.7)"/>
      <rect x="582" y="214" width="260" height="12" rx="6" fill="rgba(255,255,255,0.14)"/>
      <rect x="938" y="214" width="220" height="12" rx="6" fill="rgba(255,255,255,0.14)"/>
      <rect x="582" y="266" width="258" height="80" rx="20" fill="${frame.accent}" fill-opacity="0.18"/>
      <rect x="938" y="266" width="224" height="80" rx="20" fill="${frame.accent}" fill-opacity="0.18"/>
      <text x="90" y="134" fill="rgba(255,255,255,0.58)" font-family="DM Sans, sans-serif" font-size="18" letter-spacing="3.2">${frame.eyebrow.toUpperCase()}</text>
      <text x="90" y="291" fill="white" font-family="DM Sans, sans-serif" font-size="42" font-weight="700">${frame.title}</text>
      <text x="90" y="488" fill="rgba(255,255,255,0.92)" font-family="DM Sans, sans-serif" font-size="30" font-weight="600">${frame.subtitle}</text>
      <text x="90" y="654" fill="rgba(255,255,255,0.88)" font-family="JetBrains Mono, monospace" font-size="20">01  ${frame.bullets[0]}</text>
      <text x="90" y="688" fill="rgba(255,255,255,0.88)" font-family="JetBrains Mono, monospace" font-size="20">02  ${frame.bullets[1]}</text>
      <text x="90" y="722" fill="rgba(255,255,255,0.88)" font-family="JetBrains Mono, monospace" font-size="20">03  ${frame.bullets[2]}</text>
    </svg>
  `;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function Hero() {
  const [leadFrame, ...supportFrames] = previewFrames;

  return (
    <main className="shipcut-web">
      <section className="shipcut-web__hero">
        <div className="shipcut-web__hero-copy">
          <div className="shipcut-web__signal-row">
            <Badge className="shipcut-web__chip">ShipCut</Badge>
            <Badge className="shipcut-web__chip shipcut-web__chip--dim">Desktop-first video pipeline</Badge>
          </div>

          <h1 className="shipcut-web__title">Turn one livestream into the whole content stack.</h1>

          <p className="shipcut-web__lede">
            Feed in a YouTube URL or a raw file. ShipCut resolves transcript first, finds the
            strongest beats, renders a long-form cut, generates shorts, and packages the publish
            handoff without pushing you through a giant editing suite.
          </p>

          <div className="shipcut-web__actions">
            <Button asChild className="shipcut-web__button shipcut-web__button--primary">
              <a href="/docs/getting-started">
                Read the docs
                <ArrowRight size={14} />
              </a>
            </Button>
            <Button asChild className="shipcut-web__button shipcut-web__button--secondary">
              <a href="#visual-stack">
                Open the visual stack
                <ArrowRight size={14} />
              </a>
            </Button>
            <Button asChild className="shipcut-web__button shipcut-web__button--secondary">
              <a href="https://github.com/shipshitdev/shipcut" target="_blank" rel="noreferrer">
                View on GitHub
                <ExternalLink size={14} />
              </a>
            </Button>
          </div>

          <div className="shipcut-web__chips">
            <Badge className="shipcut-web__chip">YouTube or MP4 in</Badge>
            <Badge className="shipcut-web__chip">Transcript-first flow</Badge>
            <Badge className="shipcut-web__chip">Long-form + shorts out</Badge>
            <Badge className="shipcut-web__chip">Publish bundles included</Badge>
          </div>
        </div>

        <div className="shipcut-web__hero-visual">
          <Card className="shipcut-web__monitor shipcut-web__monitor--large">
            <CardContent className="shipcut-web__monitor-content">
              <img
                src={createPreviewImage(leadFrame)}
                alt={leadFrame.title}
                className="shipcut-web__monitor-image"
              />
              <div className="shipcut-web__monitor-caption">
                <span>{leadFrame.eyebrow}</span>
                <strong>{leadFrame.title}</strong>
                <p>{leadFrame.subtitle}</p>
              </div>
            </CardContent>
          </Card>

          <div className="shipcut-web__hero-stack">
            {supportFrames.map((frame) => (
              <Card key={frame.title} className="shipcut-web__monitor shipcut-web__monitor--small">
                <CardContent className="shipcut-web__monitor-content">
                  <img
                    src={createPreviewImage(frame)}
                    alt={frame.title}
                    className="shipcut-web__monitor-image"
                  />
                  <div className="shipcut-web__monitor-caption">
                    <span>{frame.eyebrow}</span>
                    <strong>{frame.title}</strong>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      </section>

      <section className="shipcut-web__gallery" id="visual-stack">
        {previewFrames.map((frame, index) => (
          <Card key={frame.title} className="shipcut-web__gallery-card">
            <CardContent className="shipcut-web__gallery-card-content">
              <div className="shipcut-web__gallery-image-wrap">
                <img
                  src={createPreviewImage(frame)}
                  alt={frame.title}
                  className="shipcut-web__gallery-image"
                />
              </div>
              <div className="shipcut-web__gallery-copy">
                <Badge className="shipcut-web__chip">{`0${index + 1}`}</Badge>
                <h2>{frame.title}</h2>
                <p>{frame.subtitle}</p>
                <ul className="shipcut-web__check-list">
                  {frame.bullets.map((bullet) => (
                    <li key={bullet}>
                      <Check size={14} />
                      <span>{bullet}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </CardContent>
          </Card>
        ))}
      </section>

      <section className="shipcut-web__feature-grid">
        {featureCards.map((item) => {
          const Icon = item.icon;

          return (
            <Card key={item.title} className="shipcut-web__feature-card">
              <CardHeader className="shipcut-web__feature-header">
                <div className="shipcut-web__feature-icon">
                  <Icon size={16} />
                </div>
                <Badge className="shipcut-web__chip shipcut-web__chip--dim">{item.label}</Badge>
                <CardTitle className="shipcut-web__feature-title">{item.title}</CardTitle>
                <CardDescription className="shipcut-web__feature-text">{item.text}</CardDescription>
              </CardHeader>
            </Card>
          );
        })}
      </section>

      <section className="shipcut-web__detail-grid">
        <Card className="shipcut-web__detail-card">
          <CardHeader className="shipcut-web__detail-header">
            <Badge className="shipcut-web__chip">How it works</Badge>
            <CardTitle className="shipcut-web__detail-title">One source, four passes.</CardTitle>
            <CardDescription className="shipcut-web__detail-text">
              ShipCut stays transcript-first the whole way through, which keeps the workflow fast
              and local-friendly.
            </CardDescription>
          </CardHeader>
          <CardContent className="shipcut-web__step-list">
            {workflowSteps.map((step, index) => (
              <div key={step} className="shipcut-web__step">
                <span>{`Step ${index + 1}`}</span>
                <p>{step}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="shipcut-web__detail-card">
          <CardHeader className="shipcut-web__detail-header">
            <Badge className="shipcut-web__chip">Why it matters</Badge>
            <CardTitle className="shipcut-web__detail-title">
              Built for repurposing, not timeline obsession.
            </CardTitle>
            <CardDescription className="shipcut-web__detail-text">
              The goal is faster reuse of existing video, not replacing a full editor when you need
              frame-perfect finishing.
            </CardDescription>
          </CardHeader>
          <CardContent className="shipcut-web__benefit-grid">
            {benefitBullets.map((item) => (
              <div key={item} className="shipcut-web__benefit">
                {item}
              </div>
            ))}
          </CardContent>
        </Card>
      </section>
    </main>
  );
}
