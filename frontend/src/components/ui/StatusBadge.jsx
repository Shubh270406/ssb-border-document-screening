import React from 'react';

export default function StatusBadge({
  status = 'VERIFIED',
  type = 'default', // 'success' | 'warning' | 'danger' | 'neutral' | 'accent' | 'default'
  score = null,
  size = 'default', // 'default' | 'compact'
  className = '',
}) {
  const norm = String(status || '').toUpperCase();

  // Resolve type automatically if not explicitly given
  let resolvedType = type;
  if (type === 'default') {
    if (['VERIFIED', 'CLEAR', 'PASS', 'LOW', 'MATCH', 'APPROVED', 'ONLINE', 'HEALTHY'].includes(norm)) {
      resolvedType = 'success';
    } else if (['REVIEW', 'WARNING', 'MEDIUM', 'MED', 'PENDING', 'HOLD', 'BORDERLINE'].includes(norm)) {
      resolvedType = 'warning';
    } else if (['ANOMALY', 'FAIL', 'HIGH', 'CRITICAL', 'REJECT', 'REJECTED', 'ESCALATED', 'MISMATCH', 'DUPLICATE'].includes(norm)) {
      resolvedType = 'danger';
    } else {
      resolvedType = 'neutral';
    }
  }

  const colorStyles = {
    success: {
      bg: 'bg-success-subtle',
      border: 'border-success/30',
      text: 'text-success',
      dot: 'bg-success',
    },
    warning: {
      bg: 'bg-warning-subtle',
      border: 'border-warning/30',
      text: 'text-warning',
      dot: 'bg-warning',
    },
    danger: {
      bg: 'bg-danger-subtle',
      border: 'border-danger/30',
      text: 'text-danger',
      dot: 'bg-danger',
    },
    accent: {
      bg: 'bg-accent-subtle',
      border: 'border-accent/30',
      text: 'text-accent',
      dot: 'bg-accent',
    },
    neutral: {
      bg: 'bg-surface-alt',
      border: 'border-border',
      text: 'text-ink-secondary',
      dot: 'bg-ink-tertiary',
    },
  }[resolvedType] || {
    bg: 'bg-surface-alt',
    border: 'border-border',
    text: 'text-ink-secondary',
    dot: 'bg-ink-tertiary',
  };

  const isCompact = size === 'compact';

  return (
    <span
      className={`inline-flex items-center gap-1.5 font-semibold uppercase tracking-[0.03em] rounded-sm border select-none whitespace-nowrap ${
        colorStyles.bg
      } ${colorStyles.border} ${colorStyles.text} ${
        isCompact ? 'px-1.5 py-0.5 text-[10px] leading-tight' : 'px-2 py-1 text-[11px] leading-tight'
      } ${className}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${colorStyles.dot}`} />
      <span>{norm}</span>
      {score !== null && score !== undefined && (
        <span className="font-mono-code tabular-nums font-semibold opacity-90 ml-0.5">
          {typeof score === 'number' ? score.toFixed(1) : score}
        </span>
      )}
    </span>
  );
}
