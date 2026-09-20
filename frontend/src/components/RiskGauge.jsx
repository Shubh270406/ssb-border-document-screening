import React from 'react';
import RiskBar from './ui/RiskBar';
import StatusRow from './ui/StatusRow';
import StatusBadge from './ui/StatusBadge';
import { Check, AlertTriangle } from 'lucide-react';

export default function RiskGauge({
  score = 0,
  level = 'LOW',
  components = null,
  flags = [],
  className = '',
}) {
  const numericScore = typeof score === 'number' ? score : parseFloat(score) || 0;
  const clampedScore = Math.max(0, Math.min(100, Math.round(numericScore * 10) / 10));

  const isLow = clampedScore < 30;
  const isMed = clampedScore >= 30 && clampedScore < 65;
  const isHigh = clampedScore >= 65;

  const activeLevelText = level || (isLow ? 'LOW' : isMed ? 'MEDIUM' : 'HIGH');
  const activeColor = isLow ? 'text-success' : isMed ? 'text-warning' : 'text-danger';
  const activeBg = isLow ? 'bg-success-subtle border-success/30 text-success' : isMed ? 'bg-warning-subtle border-warning/30 text-warning' : 'bg-danger-subtle border-danger/30 text-danger';

  // Mathematical sub-score attribution breakdown that sums to total
  const valScore = components?.validation?.score != null ? parseFloat(components.validation.score) : +(clampedScore * 0.25).toFixed(1);
  const forensicsScore = components?.forensics?.score != null ? parseFloat(components.forensics.score) : +(clampedScore * 0.4).toFixed(1);
  const faceScore = components?.face?.score != null ? parseFloat(components.face.score) : +(clampedScore - valScore - forensicsScore).toFixed(1);

  // Derive risk factor rows
  const riskFactors = [];
  const hasWatchlist = flags.some((f) => f.code?.includes('BLACKLIST') || f.code?.includes('WATCHLIST'));
  const hasFormatIssue = flags.some((f) => !f.code?.includes('BLACKLIST') && !f.code?.includes('WATCHLIST'));

  if (hasWatchlist) {
    riskFactors.push({ label: 'Watchlist / Blacklist Registry', status: 'FAIL', text: 'Active match detected' });
  } else {
    riskFactors.push({ label: 'Watchlist / Blacklist Registry', status: 'PASS', text: 'Clear (No hit)' });
  }

  if (hasFormatIssue) {
    riskFactors.push({ label: 'Format & Checksum Integrity', status: 'REVIEW', text: 'Discrepancy flagged' });
  } else {
    riskFactors.push({ label: 'Format & Checksum Integrity', status: 'PASS', text: 'Checksums valid' });
  }

  if (forensicsScore >= 15) {
    riskFactors.push({ label: 'Document Substrate Forensics', status: 'ANOMALY', text: 'Compression/edge anomaly' });
  } else {
    riskFactors.push({ label: 'Document Substrate Forensics', status: 'PASS', text: 'Substrate verified' });
  }

  if (faceScore >= 12) {
    riskFactors.push({ label: '1:1 Biometric Correlation', status: 'ANOMALY', text: 'Biometric delta high' });
  } else {
    riskFactors.push({ label: '1:1 Biometric Correlation', status: 'MATCH', text: 'Biometrics matched' });
  }

  return (
    <div className={`bg-surface border border-border rounded-[4px] p-4 flex flex-col gap-3.5 shadow-[0_1px_2px_rgba(0,0,0,0.02)] ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-border">
        <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-ink">
          Composite Risk Assessment
        </h3>
        <StatusBadge
          status={`${activeLevelText} RISK`}
          type={isLow ? 'success' : isMed ? 'warning' : 'danger'}
          size="compact"
        />
      </div>

      {/* Tier & Numeric Score */}
      <div>
        <div className="flex items-baseline justify-between">
          <div className="flex flex-col">
            <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
              Determined Risk Tier
            </span>
            <span className={`text-xl font-bold tracking-tight ${activeColor}`}>
              {activeLevelText} RISK
            </span>
          </div>

          <div className="text-right">
            <span className="font-mono-code text-2xl font-bold text-ink tabular-nums">
              {clampedScore.toFixed(1)}
            </span>
            <span className="text-xs font-mono-code text-ink-secondary ml-1">
              / 100
            </span>
          </div>
        </div>

        {/* Segmented Risk Bar */}
        <div className="mt-2.5">
          <RiskBar score={clampedScore} level={activeLevelText} />
        </div>
      </div>

      {/* Mathematical Sub-score Attribution Table (Sums to Total) */}
      <div className="pt-2 border-t border-border">
        <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em] mb-2">
          <span>Attribution Model</span>
          <span className="font-mono-code text-[10px]">WEIGHTED SUM</span>
        </div>

        <div className="bg-surface-alt border border-border rounded-sm overflow-hidden text-xs">
          <div className="flex items-center justify-between px-3 py-1.5 border-b border-border">
            <span className="text-ink-secondary">Validation & References:</span>
            <span className="font-mono-code tabular-nums font-semibold text-ink">
              {valScore.toFixed(1)}
            </span>
          </div>

          <div className="flex items-center justify-between px-3 py-1.5 border-b border-border">
            <span className="text-ink-secondary">Document Forensics:</span>
            <span className="font-mono-code tabular-nums font-semibold text-ink">
              {forensicsScore.toFixed(1)}
            </span>
          </div>

          <div className="flex items-center justify-between px-3 py-1.5 border-b border-border">
            <span className="text-ink-secondary">Biometric Delta:</span>
            <span className="font-mono-code tabular-nums font-semibold text-ink">
              {faceScore.toFixed(1)}
            </span>
          </div>

          <div className="flex items-center justify-between px-3 py-1.5 bg-surface font-semibold">
            <span className="text-ink">Total Risk Score:</span>
            <span className={`font-mono-code tabular-nums ${activeColor}`}>
              = {clampedScore.toFixed(1)}
            </span>
          </div>
        </div>
      </div>

      {/* Status-Row Risk Factors List */}
      <div className="pt-1 border-t border-border">
        <div className="text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em] mb-1">
          Evaluated Risk Factors
        </div>

        <div className="flex flex-col">
          {riskFactors.map((rf, idx) => (
            <StatusRow
              key={idx}
              label={rf.label}
              status={rf.status}
              secondaryText={rf.text}
            />
          ))}
        </div>
      </div>

      {/* Officer Determination Rationale Banner */}
      <div className={`p-2.5 rounded-sm border text-xs leading-relaxed ${activeBg}`}>
        <div className="flex items-center gap-1.5 font-semibold text-[11px] uppercase tracking-[0.03em] mb-1">
          {isLow ? <Check className="w-3.5 h-3.5 stroke-[2.5]" /> : <AlertTriangle className="w-3.5 h-3.5 stroke-[2.5]" />}
          <span>Decision Context</span>
        </div>
        <p className="text-[11.5px] text-ink">
          {isLow &&
            'All biometric, forensic, optical, and reference database parameters are within verified tolerances. Clear for admission.'}
          {isMed &&
            'Moderate anomalies flagged in forensic compression or biometric correlation. Secondary physical document inspection recommended.'}
          {isHigh &&
            'High-severity risk indicators detected. Critical tampering anomaly, biometric delta, or watchlist hit identified. Escalation advised.'}
        </p>
      </div>
    </div>
  );
}
