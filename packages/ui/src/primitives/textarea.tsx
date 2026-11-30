import { forwardRef, type TextareaHTMLAttributes } from 'react';
import { cn } from '../lib/utils';

type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  mono?: boolean;
};

const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ className, mono = false, spellCheck = false, ...props }, ref) => {
    return (
      <textarea
        ref={ref}
        spellCheck={spellCheck}
        className={cn(
          'w-full resize-none rounded-lg border border-line bg-secondary px-4 py-3 text-[13px] leading-relaxed text-primary outline-none placeholder:text-muted transition-colors focus:border-line-strong',
          mono && 'font-mono text-[12px] [tab-size:2]',
          className,
        )}
        {...props}
      />
    );
  },
);

Textarea.displayName = 'Textarea';

export type { TextareaProps };
export { Textarea };
