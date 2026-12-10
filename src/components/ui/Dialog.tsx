import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';
import { IconButton } from './Button';
import { useFocusTrap } from '@/hooks/useFocusTrap';

export interface DialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  className?: string;
}

export const Dialog: React.FC<DialogProps> = ({
  isOpen,
  onClose,
  title,
  description,
  children,
  footer,
  className,
}) => {
  const dialogRef = useRef<HTMLDivElement>(null);
  const [shouldRender, setShouldRender] = useState(isOpen);

  useFocusTrap(dialogRef, isOpen && shouldRender);

  useEffect(() => {
    if (isOpen) {
      setShouldRender(true);
      return undefined;
    }
    const timer = window.setTimeout(() => {
      setShouldRender(false);
    }, 150);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    if (isOpen) {
      document.body.style.overflow = 'hidden';
      window.addEventListener('keydown', handleKeyDown);
    }

    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!shouldRender) return null;

  const state = isOpen ? 'open' : 'closed';

  return createPortal(
    <div
      role="presentation"
      data-state={state}
      aria-hidden={!isOpen ? true : undefined}
      className={cn(
        'overlay-backdrop fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80 backdrop-blur-sm',
        !isOpen && 'pointer-events-none'
      )}
      onClick={(e) => {
        if (isOpen && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        aria-describedby={description ? 'dialog-description' : undefined}
        data-state={state}
        tabIndex={-1}
        className={cn(
          'overlay-panel w-full max-w-lg bg-surface-1 border border-line-strong rounded-panel overflow-hidden flex flex-col max-h-[90vh] outline-none',
          className
        )}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-line bg-surface-2/50">
          <div>
            <h2 id="dialog-title" className="text-base font-semibold text-ink">
              {title}
            </h2>
            {description && (
              <p id="dialog-description" className="text-xs text-ink-muted-aa mt-0.5">
                {description}
              </p>
            )}
          </div>
          <IconButton
            icon={<X className="w-4 h-4" />}
            ariaLabel="Close modal"
            size="sm"
            onClick={onClose}
          />
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto text-sm text-ink-secondary space-y-4">
          {children}
        </div>

        {/* Footer */}
        {footer && (
          <div className="flex items-center justify-end gap-2.5 px-6 py-4 border-t border-line bg-surface-2/40">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};
