import type * as React from 'react';
import { cn } from '../lib/utils';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from './dialog';

export { DialogFooter as ModalFooter };

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: React.ReactNode;
  className?: string;
  headerClassName?: string;
  headerAction?: React.ReactNode;
  onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
  children: React.ReactNode;
};

export function Modal({
  open,
  onClose,
  title,
  className,
  headerClassName,
  headerAction,
  onKeyDown,
  children,
}: ModalProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DialogContent className={className} onKeyDown={onKeyDown}>
        <DialogHeader
          className={cn(
            headerAction && 'mb-0 flex-row items-center justify-between',
            headerClassName,
          )}
        >
          <DialogTitle>{title}</DialogTitle>
          {headerAction}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
