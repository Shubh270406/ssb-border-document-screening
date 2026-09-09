import React from 'react';

export default function RiskBadge({ level = 'LOW', score, size = 'default' }) {
  const normLevel = (level || 'LOW').toUpperCase();
  const isHigh = normLevel === 'HIGH';
  const isMed = normLevel === 'MEDIUM' || normLevel === 'MED';

  const color = isHigh ? '#b91c1c' : isMed ? '#b45309' : '#15803d';
  const bg = isHigh ? '#fef2f2' : isMed ? '#fffbeb' : '#f0fdf4';
  const border = isHigh ? '#fecaca' : isMed ? '#fde68a' : '#bbf7d0';

  const isSmall = size === 'small';

  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        padding: isSmall ? '1px 6px' : '2px 7px',
        backgroundColor: bg,
        border: `1px solid ${border}`,
        borderRadius: '3px',
        fontSize: isSmall ? '10px' : '11px',
        fontWeight: 600,
        color: color,
        whiteSpace: 'nowrap',
        letterSpacing: '0.2px',
        lineHeight: 1.3,
      }}
    >
      <span
        style={{
          width: isSmall ? '5px' : '6px',
          height: isSmall ? '5px' : '6px',
          borderRadius: '50%',
          backgroundColor: color,
          flexShrink: 0,
        }}
      />
      <span>{normLevel}</span>
      {score != null && (
        <span
          className="tabular-nums font-mono-code"
          style={{ opacity: 0.85, fontWeight: 700, marginLeft: '2px' }}
        >
          {Math.round(score)}
        </span>
      )}
    </span>
  );
}
