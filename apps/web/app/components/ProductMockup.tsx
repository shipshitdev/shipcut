const stages = [
  { key: 'ingest', label: 'Ingest', state: 'done' as const },
  { key: 'transcript', label: 'Transcript', state: 'done' as const },
  { key: 'analysis', label: 'Analysis', state: 'done' as const },
  { key: 'long', label: 'Long Cut', state: 'active' as const },
  { key: 'shorts', label: 'Shorts', state: 'pending' as const },
  { key: 'publish', label: 'Publish', state: 'pending' as const },
];

const shorts = [
  { title: 'Hook · 0:12–0:38', target: 'YouTube Short', tone: '#ef4444' },
  { title: 'Beat · 4:22–4:58', target: 'TikTok', tone: '#38bdf8' },
  { title: 'Payoff · 12:01–12:44', target: 'Instagram Reel', tone: '#ec4899' },
];

const nodeTone: Record<'done' | 'active' | 'pending', string> = {
  done: 'bg-[#3fb950]/15 ring-[#3fb950]/50 text-[#3fb950]',
  active: 'bg-[#58a6ff]/15 ring-[#58a6ff]/60 text-[#58a6ff]',
  pending: 'bg-white/[0.03] ring-white/10 text-white/40',
};

export function ProductMockup() {
  return (
    <div className="mx-auto w-full max-w-[1500px] overflow-hidden rounded-[24px] border border-white/8 bg-primary shadow-[0_24px_80px_rgba(0,0,0,0.35)]">
      <div className="flex h-9 items-center gap-2 border-b border-white/6 bg-[#0a0a0c] px-4">
        <span className="h-3 w-3 rounded-full bg-[#ff5f57]/80" />
        <span className="h-3 w-3 rounded-full bg-[#febc2e]/80" />
        <span className="h-3 w-3 rounded-full bg-[#28c840]/80" />
        <div className="ml-4 text-[11px] tracking-[0.18em] text-white/40 uppercase">
          ShipCut · Founder Keynote Livestream
        </div>
      </div>

      <div className="grid h-[640px] grid-cols-[240px_1fr] bg-primary text-left">
        <aside className="flex flex-col gap-1 border-r border-white/6 bg-[#0c0c0e] px-3 py-4 text-[13px]">
          <div className="px-2 pb-2 text-[10px] font-semibold tracking-[0.18em] text-white/40 uppercase">
            Sources
          </div>
          {['Founder Keynote', 'Team AMA Oct 4', 'Sprint Retro', 'Weekly Demo'].map((label, i) => (
            <div
              key={label}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 ${
                i === 0 ? 'bg-white/[0.06] text-white' : 'text-white/60'
              }`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#a855f7]" />
              <span className="truncate">{label}</span>
            </div>
          ))}
        </aside>

        <div className="flex flex-col">
          <div className="border-b border-white/6 bg-[#0b0b0d] px-8 py-5">
            <div className="text-[10px] font-semibold tracking-[0.18em] text-white/40 uppercase">
              Pipeline
            </div>
            <div className="mt-3 flex items-center gap-3">
              {stages.map((stage, index) => (
                <div key={stage.key} className="flex flex-1 items-center gap-3">
                  <div className="flex flex-col items-center gap-2">
                    <div
                      className={`flex h-7 w-7 items-center justify-center rounded-full text-[10px] font-semibold ring-2 ${nodeTone[stage.state]}`}
                    >
                      {index + 1}
                    </div>
                    <div className="text-[10px] font-medium tracking-[0.18em] text-white/60 uppercase">
                      {stage.label}
                    </div>
                  </div>
                  {index < stages.length - 1 ? (
                    <div
                      className={`h-px flex-1 ${
                        stages[index + 1]?.state === 'pending' ? 'bg-white/10' : 'bg-[#3fb950]/40'
                      }`}
                    />
                  ) : null}
                </div>
              ))}
            </div>
          </div>

          <div className="grid flex-1 grid-cols-[1.2fr_1fr] divide-x divide-white/6">
            <div className="flex flex-col gap-3 p-6">
              <div className="text-[10px] font-semibold tracking-[0.18em] text-white/40 uppercase">
                Transcript · Scored Segments
              </div>
              {[
                { t: '00:12', title: 'Why we killed our editing timeline', score: 0.92 },
                { t: '04:22', title: 'The transcript-first mental model', score: 0.88 },
                { t: '12:01', title: 'Shipping shorts without a full pass', score: 0.81 },
                { t: '18:40', title: 'What publish bundles replace', score: 0.74 },
                { t: '24:05', title: 'Local-only workflow defence', score: 0.68 },
              ].map((seg, i) => (
                <div
                  key={seg.t}
                  className={`flex items-start gap-3 rounded-xl border px-4 py-3 ${
                    i === 1
                      ? 'border-[#58a6ff]/40 bg-[#58a6ff]/[0.06]'
                      : 'border-white/6 bg-white/[0.02]'
                  }`}
                >
                  <div className="font-mono text-[11px] text-white/40">{seg.t}</div>
                  <div className="flex-1">
                    <div className="text-[13px] text-white">{seg.title}</div>
                    <div className="mt-1 h-1 w-full overflow-hidden rounded-full bg-white/5">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#38bdf8] to-[#a855f7]"
                        style={{ width: `${Math.round(seg.score * 100)}%` }}
                      />
                    </div>
                  </div>
                  <div className="font-mono text-[11px] text-white/50">{seg.score.toFixed(2)}</div>
                </div>
              ))}
            </div>

            <div className="flex flex-col gap-3 p-6">
              <div className="text-[10px] font-semibold tracking-[0.18em] text-white/40 uppercase">
                Shorts Queue
              </div>
              {shorts.map((short) => (
                <div
                  key={short.title}
                  className="flex items-center gap-3 rounded-xl border border-white/6 bg-white/[0.02] px-4 py-3"
                >
                  <div
                    className="h-12 w-8 shrink-0 rounded-md"
                    style={{
                      background: `linear-gradient(160deg, ${short.tone}, rgba(255,255,255,0.04))`,
                    }}
                  />
                  <div className="flex-1">
                    <div className="text-[13px] text-white">{short.title}</div>
                    <div className="text-[11px] text-white/50">{short.target}</div>
                  </div>
                  <div className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] font-medium tracking-[0.18em] text-white/60 uppercase">
                    Queued
                  </div>
                </div>
              ))}

              <div className="mt-2 rounded-xl border border-[#a855f7]/30 bg-[#a855f7]/[0.06] px-4 py-3">
                <div className="text-[10px] font-semibold tracking-[0.18em] text-[#a855f7] uppercase">
                  Publish Bundle
                </div>
                <div className="mt-2 text-[13px] text-white">
                  Long cut + 3 shorts · captions · metadata · upload paths
                </div>
                <div className="mt-3 font-mono text-[11px] text-white/50">
                  ~/shipcut/founder-keynote/publish/
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
