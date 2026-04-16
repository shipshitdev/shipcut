import type { HTMLAttributes } from 'react';
import { cn } from '../lib/utils';

export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-sm border border-border px-1.5 h-5 text-[10px] font-medium uppercase tracking-wide text-secondary bg-hover',
        className,
      )}
      {...props}
    />
  );
}
