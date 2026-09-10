import React from 'react';
import StatusBadge from './ui/StatusBadge';

export default function RiskBadge({ level = 'LOW', score, size = 'default' }) {
  const norm = String(level || 'LOW').toUpperCase();
  const type = norm === 'HIGH' || norm === 'CRITICAL' ? 'danger' : norm === 'MEDIUM' || norm === 'MED' ? 'warning' : 'success';
  return <StatusBadge status={`${norm} RISK`} type={type} score={score} size={size === 'small' ? 'compact' : 'default'} />;
}
