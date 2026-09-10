import React, { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Drawer({
  isOpen = false,
  onClose,
  title,
  subtitle,
  children,
  width = 'max-w-xl',
  className = '',
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && onClose) {
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-[1px] animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div
        className={`w-full ${width} bg-surface border-l border-border h-full shadow-lg flex flex-col overflow-hidden animate-in slide-in-from-right duration-200 ${className}`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-border shrink-0">
          <div className="min-w-0 pr-3">
            <h2 className="text-sm font-semibold text-ink truncate">{title}</h2>
            {subtitle && <p className="text-xs text-ink-secondary mt-0.5 truncate">{subtitle}</p>}
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-sm text-ink-secondary hover:text-ink hover:bg-surface-alt transition-colors shrink-0"
              aria-label="Close drawer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Content with independent scroll */}
        <div className="flex-1 overflow-y-auto p-5 ios-scroll">{children}</div>
      </div>
    </div>
  );
}
