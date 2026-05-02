import type {
  JobActivityKind,
  PublishIntegrationKey,
  SourceType,
} from '@shipcut/shared';
import { cn } from '@shipshitdev/ui';
import { Activity, AlertCircle, Captions, Film, Folder, Send, Sparkles } from 'lucide-react';
import { BsTwitterX } from 'react-icons/bs';
import { FaInstagram, FaTiktok, FaYoutube } from 'react-icons/fa6';
import type { ReactNode } from 'react';

type IconMeta = {
  label: string;
  icon: (className?: string) => ReactNode;
  frameClassName: string;
  iconClassName: string;
};

const integrationMeta: Record<PublishIntegrationKey, IconMeta> = {
  youtube: {
    label: 'YouTube',
    icon: (className) => <FaYoutube className={className} />,
    frameClassName: 'border-red-500/25 bg-red-500/10',
    iconClassName: 'text-red-400',
  },
  tiktok: {
    label: 'TikTok',
    icon: (className) => <FaTiktok className={className} />,
    frameClassName: 'border-cyan-400/25 bg-cyan-400/10',
    iconClassName: 'text-cyan-300',
  },
  instagram: {
    label: 'Instagram',
    icon: (className) => <FaInstagram className={className} />,
    frameClassName: 'border-pink-500/25 bg-pink-500/10',
    iconClassName: 'text-pink-400',
  },
  x: {
    label: 'X',
    icon: (className) => <BsTwitterX className={className} />,
    frameClassName: 'border-slate-400/20 bg-slate-400/10',
    iconClassName: 'text-slate-200',
  },
};

const sourceMeta: Record<SourceType, IconMeta> = {
  youtube: integrationMeta.youtube,
  file: {
    label: 'File',
    icon: (className) => <Folder className={className} size={14} />,
    frameClassName: 'border-amber-500/25 bg-amber-500/10',
    iconClassName: 'text-amber-300',
  },
};

const activityMeta: Record<JobActivityKind, IconMeta> = {
  system: {
    label: 'System',
    icon: (className) => <Activity className={className} size={14} />,
    frameClassName: 'border-violet-500/25 bg-violet-500/10',
    iconClassName: 'text-violet-300',
  },
  transcript: {
    label: 'Transcript',
    icon: (className) => <Captions className={className} size={14} />,
    frameClassName: 'border-sky-500/25 bg-sky-500/10',
    iconClassName: 'text-sky-300',
  },
  analysis: {
    label: 'Analysis',
    icon: (className) => <Sparkles className={className} size={14} />,
    frameClassName: 'border-amber-500/25 bg-amber-500/10',
    iconClassName: 'text-amber-300',
  },
  render: {
    label: 'Render',
    icon: (className) => <Film className={className} size={14} />,
    frameClassName: 'border-emerald-500/25 bg-emerald-500/10',
    iconClassName: 'text-emerald-300',
  },
  publish: {
    label: 'Publish',
    icon: (className) => <Send className={className} size={14} />,
    frameClassName: 'border-fuchsia-500/25 bg-fuchsia-500/10',
    iconClassName: 'text-fuchsia-300',
  },
  attention: {
    label: 'Attention',
    icon: (className) => <AlertCircle className={className} size={14} />,
    frameClassName: 'border-red-500/25 bg-red-500/10',
    iconClassName: 'text-red-400',
  },
};

export function SocialPlatformMark({
  platform,
  className,
  compact = false,
}: {
  platform: PublishIntegrationKey;
  className?: string;
  compact?: boolean;
}) {
  const meta = integrationMeta[platform];

  return (
    <span
      className={cn(
        compact
          ? 'inline-flex size-8 items-center justify-center rounded-lg border'
          : 'inline-flex size-10 items-center justify-center rounded-xl border',
        meta.frameClassName,
        className,
      )}
      aria-label={meta.label}
      title={meta.label}
    >
      {meta.icon(cn(compact ? 'size-4' : 'size-[18px]', meta.iconClassName))}
    </span>
  );
}

export function SocialPlatformChip({
  platform,
  label,
  className,
}: {
  platform: PublishIntegrationKey;
  label?: string;
  className?: string;
}) {
  const meta = integrationMeta[platform];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em]',
        meta.frameClassName,
        className,
      )}
    >
      {meta.icon(cn('size-3.5', meta.iconClassName))}
      <span className="text-secondary">{label ?? meta.label}</span>
    </span>
  );
}

export function SourceTypeMark({
  sourceType,
  className,
  compact = false,
}: {
  sourceType: SourceType;
  className?: string;
  compact?: boolean;
}) {
  const meta = sourceMeta[sourceType];

  return (
    <span
      className={cn(
        compact
          ? 'inline-flex size-8 items-center justify-center rounded-lg border'
          : 'inline-flex size-9 items-center justify-center rounded-xl border',
        meta.frameClassName,
        className,
      )}
      aria-label={meta.label}
      title={meta.label}
    >
      {meta.icon(cn(compact ? 'size-4' : 'size-[18px]', meta.iconClassName))}
    </span>
  );
}

export function ActivityKindMark({
  kind,
  className,
}: {
  kind: JobActivityKind;
  className?: string;
}) {
  const meta = activityMeta[kind];

  return (
    <span
      className={cn(
        'inline-flex size-8 items-center justify-center rounded-lg border',
        meta.frameClassName,
        className,
      )}
      aria-label={meta.label}
      title={meta.label}
    >
      {meta.icon(cn('size-4', meta.iconClassName))}
    </span>
  );
}

export function ActivityKindChip({
  kind,
  className,
}: {
  kind: JobActivityKind;
  className?: string;
}) {
  const meta = activityMeta[kind];

  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10px] font-medium uppercase tracking-[0.18em]',
        meta.frameClassName,
        className,
      )}
    >
      {meta.icon(cn('size-3.5', meta.iconClassName))}
      <span className="text-secondary">{meta.label}</span>
    </span>
  );
}
