import React from 'react';

export default function PageHeader({
  title,
  subtitle,
  badge,
  actions,
  breadcrumbs,
  className = '',
}) {
  return (
    <div
      className={`flex flex-col sm:flex-row sm:items-start justify-between pb-4 mb-5 border-b border-border gap-3 sm:gap-4 w-full min-w-0 ${className}`}
    >
      <div className="flex flex-col gap-1 min-w-0">
        {breadcrumbs && (
          <nav aria-label="Breadcrumb" className="text-xs text-ink-secondary flex items-center gap-1.5 mb-0.5">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={idx}>
                {idx > 0 && <span className="text-ink-tertiary">/</span>}
                <span>{crumb}</span>
              </React.Fragment>
            ))}
          </nav>
        )}

        <div className="flex items-center gap-2.5 flex-wrap">
          <h1 className="text-xl sm:text-2xl font-semibold text-ink tracking-tight">
            {title}
          </h1>
          {badge}
        </div>

        {subtitle && (
          <p className="text-xs text-ink-secondary leading-relaxed max-w-3xl">
            {subtitle}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex items-center gap-2 shrink-0 self-start sm:self-center">
          {actions}
        </div>
      )}
    </div>
  );
}
