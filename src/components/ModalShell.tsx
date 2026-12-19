import React, { useEffect, useRef } from 'react';
import clsx from 'clsx';
import { X } from 'lucide-react';

export function ModalShell({
  title,
  eyebrow,
  icon,
  onClose,
  children,
  footer,
  width = 820,
  className,
}: {
  title: React.ReactNode;
  eyebrow?: string;
  icon?: React.ReactNode;
  onClose: () => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
  width?: number;
  className?: string;
}) {
  const dialogRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div
      className="modal-overlay"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={clsx('modal', className)}
        style={{ width: `min(${width}px, calc(100vw - 48px))` }}
        role="dialog"
        aria-modal="true"
        aria-label={typeof title === 'string' ? title : '对话框'}
        ref={dialogRef}
      >
        <div className="modal-head">
          <div className="modal-head-left">
            {icon && <div className="modal-head-icon">{icon}</div>}
            <div>
              {eyebrow && <div className="modal-eyebrow">{eyebrow}</div>}
              <div className="modal-title">{title}</div>
            </div>
          </div>
          <button type="button" className="modal-close" onClick={onClose} aria-label="关闭" title="关闭对话框（Esc）">
            <X size={17} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-foot">{footer}</div>}
      </div>
    </div>
  );
}
