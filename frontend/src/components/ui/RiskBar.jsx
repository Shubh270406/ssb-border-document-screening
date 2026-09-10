import React from 'react';

export default function RiskBar({
  score = 0,
  level = 'LOW',
  className = '',
}) {
  const numericScore = typeof score === 'number' ? score : parseFloat(score) || 0;
  const clamped = Math.max(0, Math.min(100, numericScore));
  const normLevel = String(level || (clamped >= 65 ? 'HIGH' : clamped >= 30 ? 'MEDIUM' : 'LOW')).toUpperCase();

  const isLow = normLevel === 'LOW' || clamped < 30;
  const isMed = normLevel === 'MEDIUM' || normLevel === 'MED' || (clamped >= 30 && clamped < 65);

  const markerColor = isLow ? 'var(--success)' : isMed ? 'var(--warning)' : 'var(--danger)';

  return (
    <div className={`w-full ${className}`}>
      {/* Segmented Track */}
      <div className="relative h-2 w-full bg-surface-alt border border-border rounded-sm overflow-hidden flex">
        {/* Low segment: 0-30% */}
        <div className="w-[30%] h-full bg-[#18794E]/20 border-r border-border" title="Low Risk Range (0–30)" />
        {/* Medium segment: 30-65% */}
        <div className="w-[35%] h-full bg-[#A15C00]/20 border-r border-border" title="Medium Risk Range (30–65)" />
        {/* High segment: 65-100% */}
        <div className="w-[35%] h-full bg-[#B42318]/20" title="High Risk Range (65–100)" />

        {/* Progress fill */}
        <div
          className="absolute top-0 bottom-0 left-0 transition-[width] duration-200"
          style={{
            width: `${clamped}%`,
            backgroundColor: markerColor,
          }}
        />
      </div>

      {/* Threshold indicator pins & labels */}
      <div className="relative mt-1.5 flex justify-between text-[10px] text-ink-secondary font-mono-code select-none">
        <span>0</span>
        <span className="absolute left-[30%] -translate-x-1/2">30</span>
        <span className="absolute left-[65%] -translate-x-1/2">65</span>
        <span>100</span>
      </div>
    </div>
  );
}
