import React from 'react';
import { resolveAssetUrl } from '../services/api';
import { ScanFace, AlertTriangle } from 'lucide-react';
import StatusBadge from './ui/StatusBadge';

export default function BiometricComparison({
  docPhotoUrl,
  livePhotoUrl,
  similarityScore = 0,
  livenessPassed = true,
  engine = 'OpenCV Spatial-Gradient 512-D Local Fallback',
  duplicateFlag = false,
  duplicateMatchedDoc = null,
  extractedName = 'DECLARED BEARER',
  className = '',
}) {
  const numericScore = typeof similarityScore === 'number' ? similarityScore : parseFloat(similarityScore) || 0;
  const isMatch = numericScore >= 70.0;
  const isReview = numericScore >= 50.0 && numericScore < 70.0;

  const matchStatus = isMatch ? 'MATCH' : isReview ? 'BORDERLINE' : 'MISMATCH';
  const matchType = isMatch ? 'success' : isReview ? 'warning' : 'danger';

  const docSrc = resolveAssetUrl(docPhotoUrl || '/static/sample_documents/sample_passport_genuine.jpg');
  const liveSrc = resolveAssetUrl(livePhotoUrl || '/static/sample_documents/sample_traveler_match.jpg');

  return (
    <div className={`bg-surface border border-border rounded p-4 flex flex-col gap-3.5 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 border-b border-border">
        <div className="flex items-center gap-2">
          <ScanFace className="w-4 h-4 text-accent" />
          <div>
            <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-ink">
              1:1 Biometric Comparison
            </h3>
            <p className="text-[11px] text-ink-secondary">
              Substrate optical portrait vs. live traveler acquisition
            </p>
          </div>
        </div>

        <StatusBadge
          status={matchStatus}
          type={matchType}
          score={numericScore}
          size="compact"
        />
      </div>

      {/* 2 Photo Tiles + Match Readout */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        {/* Document Photo Tile */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
            <span>Document Photo</span>
            <span className="font-mono-code text-[10px] text-ink-tertiary">SUBSTRATE</span>
          </div>

          <div className="h-32 sm:h-36 bg-canvas border border-border rounded-sm overflow-hidden flex items-center justify-center p-1">
            <img
              src={docSrc}
              alt="Document Portrait"
              className="max-h-full max-w-full object-contain rounded-sm"
            />
          </div>

          <div className="text-[11px] text-ink-secondary truncate">
            Bearer: <strong className="text-ink font-medium">{extractedName}</strong>
          </div>
        </div>

        {/* Live Capture Photo Tile */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
            <span>Live Capture</span>
            <span className="font-mono-code text-[10px] text-ink-tertiary">TERMINAL</span>
          </div>

          <div className="h-32 sm:h-36 bg-canvas border border-border rounded-sm overflow-hidden flex items-center justify-center p-1">
            <img
              src={liveSrc}
              alt="Live Traveler"
              className="max-h-full max-w-full object-contain rounded-sm"
            />
          </div>

          <div className="text-[11px] text-ink-secondary truncate">
            Status: <strong className={livenessPassed ? 'text-success' : 'text-warning'}>
              {livenessPassed ? 'Liveness Verified' : 'Check Liveness'}
            </strong>
          </div>
        </div>
      </div>

      {/* Centered Match Score Readout & Confidence Bar */}
      <div className="bg-surface-alt border border-border rounded-sm p-3 flex flex-col gap-1.5">
        <div className="flex items-baseline justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Similarity Confidence
          </span>
          <div className="flex items-baseline gap-1">
            <span className="font-mono-code text-lg font-bold text-ink tabular-nums">
              {numericScore.toFixed(2)}%
            </span>
            <span className="text-[10.5px] font-mono-code text-ink-secondary">
              / threshold 70.0%
            </span>
          </div>
        </div>

        {/* Thin Confidence Bar */}
        <div className="h-1.5 w-full bg-border rounded-sm overflow-hidden relative">
          <div
            className={`h-full transition-[width] duration-200 ${
              isMatch ? 'bg-success' : isReview ? 'bg-warning' : 'bg-danger'
            }`}
            style={{ width: `${Math.min(100, Math.max(0, numericScore))}%` }}
          />
        </div>
      </div>

      {/* Stat Row: 4 Metric Columns */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-border text-xs">
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Detection
          </span>
          <span className="font-semibold text-success mt-0.5">VERIFIED</span>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Similarity
          </span>
          <span className={`font-mono-code tabular-nums font-semibold mt-0.5 ${
            isMatch ? 'text-success' : isReview ? 'text-warning' : 'text-danger'
          }`}>
            {numericScore.toFixed(2)}%
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Liveness
          </span>
          <span className={`font-semibold mt-0.5 ${livenessPassed ? 'text-success' : 'text-warning'}`}>
            {livenessPassed ? 'VERIFIED' : 'REVIEW'}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Duplicate Check
          </span>
          <span className={`font-semibold mt-0.5 ${!duplicateFlag ? 'text-success' : 'text-danger'}`}>
            {!duplicateFlag ? 'CLEARED' : 'MATCH HIT'}
          </span>
        </div>
      </div>

      {/* Duplicate Alert Banner if hit */}
      {duplicateFlag && (
        <div className="p-2.5 bg-danger-subtle border border-[#FECACA] rounded-sm text-xs text-danger flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <strong>DUPLICATE IDENTITY DETECTED:</strong> This face embedding matches a prior traveler credential ({duplicateMatchedDoc || 'Previous Case'}).
          </div>
        </div>
      )}

      {/* Engine Provenance Footer */}
      <div className="flex items-center justify-between pt-2 border-t border-border text-[10.5px] text-ink-secondary">
        <div>
          Method: <strong className="text-ink">{engine}</strong>
        </div>
        <div className="font-mono-code text-ink-tertiary">
          Spatial 512-D Normalized
        </div>
      </div>
    </div>
  );
}
