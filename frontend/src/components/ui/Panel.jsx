import React from 'react';

export default function Panel({
  title,
  subtitle,
  badge,
  actions,
  children,
  className = '',
  bodyClassName = '',
  padding = 'normal', // 'normal' (p-4) | 'dense' (p-3) | 'spacious' (p-6) | 'none'
}) {
  const paddingClass = {
    none: '',
    dense: 'p-3',
    normal: 'p-4',
    spacious: 'p-6',
  }[padding] || 'p-4';

  return (
    <div className={`bg-surface border border-border rounded flex flex-col min-w-0 ${className}`}>
      {(title || actions || badge) && (
        <div className="flex items-center justify-between px-4 py-3 border-b border-border gap-3 min-w-0">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2 min-w-0">
                <h2 className="text-xs font-semibold text-ink uppercase tracking-[0.04em] truncate">
                  {title}
                </h2>
                {badge}
              </div>
              {subtitle && <p className="text-[11px] text-ink-secondary mt-0.5 truncate">{subtitle}</p>}
            </div>
          </div>

          {actions && <div className="flex items-center gap-2 shrink-0">{actions}</div>}
        </div>
      )}

      <div className={`flex-1 ${paddingClass} ${bodyClassName}`}>{children}</div>
    </div>
  );
}
