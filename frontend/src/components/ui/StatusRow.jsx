import React from 'react';
import { Check, AlertTriangle, X } from 'lucide-react';

export default function StatusRow({
  label,
  value,
  status = 'VERIFIED', // 'VERIFIED' | 'PASS' | 'CLEAR' | 'ANOMALY' | 'REVIEW' | 'WARNING' | 'FAIL' | 'MATCH'
  secondaryText = '',
  icon: Icon,
  className = '',
}) {
  const norm = String(status || 'VERIFIED').toUpperCase();
  const isGood = ['VERIFIED', 'PASS', 'CLEAR', 'MATCH', 'LOW', 'HEALTHY'].includes(norm);
  const isWarn = ['REVIEW', 'WARNING', 'MEDIUM', 'BORDERLINE', 'HOLD'].includes(norm);
  const isBad = ['ANOMALY', 'FAIL', 'HIGH', 'CRITICAL', 'MISMATCH', 'DUPLICATE'].includes(norm);

  const statusColor = isGood ? 'text-success' : isWarn ? 'text-warning' : isBad ? 'text-danger' : 'text-ink-secondary';
  const StatusIcon = isGood ? Check : isWarn ? AlertTriangle : isBad ? X : null;

  return (
    <div
      className={`min-h-[34px] py-1.5 flex items-center justify-between border-b border-border last:border-b-0 text-xs gap-3 ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0 flex-1">
        {Icon && <Icon className="w-3.5 h-3.5 text-ink-secondary shrink-0" />}
        <div className="truncate">
          <span className="text-ink font-medium">{label}</span>
          {secondaryText && <span className="text-ink-secondary text-[11px] ml-1.5">{secondaryText}</span>}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        {value && <span className="font-mono-code text-ink font-medium text-[11.5px]">{value}</span>}
        <div className={`flex items-center gap-1 font-semibold uppercase tracking-[0.03em] text-[11px] ${statusColor}`}>
          {StatusIcon && <StatusIcon className="w-3 h-3 stroke-[2.5]" />}
          <span>{norm}</span>
        </div>
      </div>
    </div>
  );
}
