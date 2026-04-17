'use client';

import { useState } from 'react';

const COMMANDS = {
  desktop: `brew tap shipshitdev/tap\nbrew install --cask shipcut`,
  cli: `npx @shipshitdev/shipcut process --youtube-url "https://www.youtube.com/watch?v=..."`,
} as const;

type InstallMode = keyof typeof COMMANDS;

export function InstallCommand({ compact = false }: { compact?: boolean }) {
  const [copied, setCopied] = useState(false);
  const [mode, setMode] = useState<InstallMode>('desktop');

  const handleCopy = async () => {
    await navigator.clipboard.writeText(COMMANDS[mode]);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={`mx-auto w-full ${compact ? 'max-w-lg' : 'max-w-2xl px-6 pb-16'}`}>
      {/* Tab row */}
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex gap-5">
          {(['desktop', 'cli'] as InstallMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMode(m)}
              className={`text-xs font-medium tracking-wide transition-colors ${
                mode === m ? 'text-primary' : 'text-muted hover:text-secondary'
              }`}
            >
              {m === 'desktop' ? 'Desktop App' : 'CLI'}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="text-xs text-muted transition-colors hover:text-primary"
        >
          {copied ? 'Copied!' : 'Copy'}
        </button>
      </div>

      {/* Terminal block */}
      <div className="rounded-lg bg-white/[0.04] px-5 py-4 text-left">
        {COMMANDS[mode].split('\n').map((line, i) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: static list
          <div key={i} className="flex gap-2 font-mono text-[13px] leading-6">
            <span className="select-none text-muted">$</span>
            <span className="text-secondary">{line}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
