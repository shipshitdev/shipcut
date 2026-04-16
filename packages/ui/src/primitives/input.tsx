import { forwardRef, type InputHTMLAttributes } from 'react';
import { cn } from '../lib/utils';

const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => {
    return (
      <input
        ref={ref}
        className={cn(
          'flex h-8 w-full rounded-lg border border-border bg-tertiary px-3 py-1.5 text-[13px] text-primary outline-none placeholder:text-muted focus:border-border-strong',
          className,
        )}
        {...props}
      />
    );
  },
);

Input.displayName = 'Input';

export { Input };
