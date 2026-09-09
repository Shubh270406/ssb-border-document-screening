import React from 'react';

export default function RiskBadge({ riskLevel, score, size = 'default' }) {
  const isSmall = size === 'small';
  const isLarge = size === 'large';
  
  const level = (riskLevel || 'LOW').toUpperCase();

  const config = {
    LOW: {
      bg: 'var(--status-green-bg)',
      color: 'var(--status-green-text)',
      border: 'var(--status-green-border)',
      dot: 'var(--status-green-dot)',
      label: 'Low risk',
    },
    MEDIUM: {
      bg: 'var(--status-amber-bg)',
      color: 'var(--status-amber-text)',
      border: 'var(--status-amber-border)',
      dot: 'var(--status-amber-dot)',
      label: 'Medium risk',
    },
    HIGH: {
      bg: 'var(--status-red-bg)',
      color: 'var(--status-red-text)',
      border: 'var(--status-red-border)',
      dot: 'var(--status-red-dot)',
      label: 'High risk',
    },
  };

  const c = config[level] || config.HIGH;

  const padding = isSmall ? '2px 7px' : isLarge ? '5px 12px' : '3px 9px';
  const fontSize = isSmall ? '11px' : isLarge ? '13px' : '12px';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        backgroundColor: c.bg,
        color: c.color,
        border: `1px solid ${c.border}`,
        borderRadius: '4px',
        fontWeight: 500,
        padding,
        fontSize,
        lineHeight: 1.2,
        letterSpacing: '-0.01em',
      }}
    >
      <span
        style={{
          width: isSmall ? '5px' : '6px',
          height: isSmall ? '5px' : '6px',
          borderRadius: '50%',
          backgroundColor: c.dot,
          flexShrink: 0,
        }}
      />
      <span>{c.label}</span>
      {score != null && (
        <span style={{ opacity: 0.8, fontWeight: 400 }} className="tabular-nums">
          · {Math.round(score)}/100
        </span>
      )}
    </span>
  );
}

export function StatusBadge({ type, label, icon }) {
  const t = (type || 'neutral').toLowerCase();
  
  const styles = {
    verified: { bg: '#f0fdf4', color: '#166534', border: '#dcfce7', dot: '#22c55e' },
    approved: { bg: '#f0fdf4', color: '#166534', border: '#dcfce7', dot: '#22c55e' },
    warning: { bg: '#fffbeb', color: '#92400e', border: '#fef3c7', dot: '#f59e0b' },
    escalated: { bg: '#fffbeb', color: '#92400e', border: '#fef3c7', dot: '#f59e0b' },
    danger: { bg: '#fef2f2', color: '#991b1b', border: '#fee2e2', dot: '#ef4444' },
    rejected: { bg: '#fef2f2', color: '#991b1b', border: '#fee2e2', dot: '#ef4444' },
    neutral: { bg: '#f8fafc', color: '#475569', border: '#e2e8f0', dot: '#94a3b8' },
    pending: { bg: '#f8fafc', color: '#475569', border: '#e2e8f0', dot: '#94a3b8' },
    info: { bg: '#f0f4f9', color: '#1e3a5f', border: '#dbe5f0', dot: '#2563eb' },
  };

  const s = styles[t] || styles.neutral;

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        backgroundColor: s.bg,
        color: s.color,
        border: `1px solid ${s.border}`,
        borderRadius: '4px',
        fontWeight: 500,
        padding: '2px 8px',
        fontSize: '11px',
        lineHeight: 1.2,
      }}
    >
      <span
        style={{
          width: '5px',
          height: '5px',
          borderRadius: '50%',
          backgroundColor: s.dot,
          flexShrink: 0,
        }}
      />
      {icon && <span>{icon}</span>}
      <span>{label}</span>
    </span>
  );
}

