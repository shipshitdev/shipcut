import { ChevronLeft, ChevronRight } from 'lucide-react';
import { cn } from '../lib/utils';
import { Button } from './button';

interface PaginationProps {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  className?: string;
}

function Pagination({ page, totalPages, onPageChange, className }: PaginationProps) {
  if (totalPages <= 1) return null;

  const getPages = (): (number | '…')[] => {
    if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);

    const pages: (number | '…')[] = [];
    const start = Math.max(1, Math.min(page - 1, totalPages - 3));
    const end = Math.min(totalPages, start + 2);

    if (start > 1) {
      pages.push(1);
      if (start > 2) pages.push('…');
    }

    for (let current = start; current <= end; current += 1) {
      pages.push(current);
    }

    if (end < totalPages) {
      if (end < totalPages - 1) pages.push('…');
      pages.push(totalPages);
    }

    return pages;
  };

  return (
    <div className={cn('flex items-center justify-center gap-1 pt-3', className)}>
      <Button
        type="button"
        variant="outline"
        size="icon-xs"
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        aria-label="Previous page"
      >
        <ChevronLeft size={12} />
      </Button>

      {getPages().map((value, index) =>
        value === '…' ? (
          <span
            // biome-ignore lint/suspicious/noArrayIndexKey: leading and trailing ellipsis can repeat, so position is the stable key here.
            key={`ellipsis-${index}`}
            className="flex h-6 w-6 items-center justify-center text-[11px] text-muted"
          >
            …
          </span>
        ) : (
          <Button
            key={value}
            type="button"
            variant={value === page ? 'secondary' : 'ghost'}
            size="xs"
            className={cn(
              'h-6 min-w-6 justify-center px-1.5 text-[11px] tabular-nums',
              value === page ? 'text-primary' : 'text-secondary',
            )}
            onClick={() => onPageChange(value)}
          >
            {value}
          </Button>
        ),
      )}

      <Button
        type="button"
        variant="outline"
        size="icon-xs"
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        aria-label="Next page"
      >
        <ChevronRight size={12} />
      </Button>
    </div>
  );
}

export type { PaginationProps };
export { Pagination };
