import React from 'react';
import { resolveAssetUrl } from '../services/api';
import { ScanFace, AlertTriangle, FileQuestion, UserX } from 'lucide-react';
import StatusBadge from './ui/StatusBadge';

export default function BiometricComparison({
  docPhotoUrl,
  livePhotoUrl,
  similarityScore = null,
  biometricMatchStatus = null,
  livenessPassed = true,
  engine = 'OpenCV Spatial-Gradient 512-D Local Fallback',
  duplicateFlag = false,
  duplicateMatchedDoc = null,
  referenceMatchFlag = false,
  referenceMatchDetails = null,
  screeningMode = 'FULL',
  extractedName = 'DECLARED BEARER',
  className = '',
}) {
  const hasDoc = Boolean(docPhotoUrl);
  const hasLive = Boolean(livePhotoUrl);
  const isBiometricOnly = screeningMode === 'BIOMETRIC_ONLY' || (!hasDoc && hasLive);

  const numericScore = typeof similarityScore === 'number' ? similarityScore : parseFloat(similarityScore);
  const hasScore = !isNaN(numericScore) && numericScore !== null && similarityScore !== null;

  const isMatch = hasScore && numericScore >= 70.0;
  const isReview = hasScore && numericScore >= 50.0 && numericScore < 70.0;

  let matchStatus = 'NOT RUN';
  let matchType = 'neutral';
  if (biometricMatchStatus === 'DOCUMENT_FACE_UNAVAILABLE') {
    matchStatus = 'DOC FACE UNAVAILABLE';
    matchType = 'warning';
  } else if (biometricMatchStatus === 'LIVE_FACE_NOT_DETECTED') {
    matchStatus = 'LIVE FACE NOT DETECTED';
    matchType = 'warning';
  } else if (hasDoc && hasLive && hasScore) {
    matchStatus = isMatch ? 'MATCH' : isReview ? 'BORDERLINE' : 'MISMATCH';
    matchType = isMatch ? 'success' : isReview ? 'warning' : 'danger';
  } else if (biometricMatchStatus) {
    matchStatus = biometricMatchStatus;
    matchType = biometricMatchStatus === 'MATCH' ? 'success' : 'neutral';
  }

  const docSrc = docPhotoUrl ? resolveAssetUrl(docPhotoUrl) : null;
  const liveSrc = livePhotoUrl ? resolveAssetUrl(livePhotoUrl) : null;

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
          score={hasScore ? numericScore : null}
          size="compact"
        />
      </div>

      {/* 2 Photo Tiles + Match Readout */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {/* Document Photo Tile */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
            <span>Document Photo</span>
            <span className="font-mono-code text-[10px] text-ink-tertiary">
              {hasDoc ? 'SUBSTRATE' : 'NOT PROVIDED'}
            </span>
          </div>

          <div className="h-32 sm:h-36 bg-canvas border border-border rounded-sm overflow-hidden flex items-center justify-center p-1">
            {docSrc ? (
              <img
                src={docSrc}
                alt="Document Portrait"
                className="max-h-full max-w-full object-contain rounded-sm"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-2 text-ink-tertiary">
                <FileQuestion className="w-7 h-7 opacity-40 mb-1" />
                <span className="text-[11px] font-medium text-ink-secondary">No Document Photo</span>
                <span className="text-[9px] uppercase tracking-wider text-ink-tertiary">NOT PROVIDED</span>
              </div>
            )}
          </div>

          <div className="text-[11px] text-ink-secondary truncate">
            Bearer:{' '}
            <strong className="text-ink font-medium">
              {hasDoc ? (extractedName || 'NOT DETECTED') : 'NOT AVAILABLE'}
            </strong>
            {biometricMatchStatus === 'DOCUMENT_FACE_UNAVAILABLE' && (
              <span className="ml-1 text-[10px] text-amber-500 font-mono">(Face Not Localized)</span>
            )}
          </div>
        </div>

        {/* Live Capture Photo Tile */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
            <span>Live Capture</span>
            <span className="font-mono-code text-[10px] text-ink-tertiary">
              {hasLive ? 'TERMINAL' : 'NOT PROVIDED'}
            </span>
          </div>

          <div className="h-32 sm:h-36 bg-canvas border border-border rounded-sm overflow-hidden flex items-center justify-center p-1">
            {liveSrc ? (
              <img
                src={liveSrc}
                alt="Live Traveler"
                className="max-h-full max-w-full object-contain rounded-sm"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-2 text-ink-tertiary">
                <UserX className="w-7 h-7 opacity-40 mb-1" />
                <span className="text-[11px] font-medium text-ink-secondary">No Live Photo</span>
                <span className="text-[9px] uppercase tracking-wider text-ink-tertiary">NOT PROVIDED</span>
              </div>
            )}
          </div>

          <div className="text-[11px] text-ink-secondary truncate">
            Status:{' '}
            {hasLive ? (
              <strong className={livenessPassed ? 'text-success' : 'text-warning'}>
                {livenessPassed ? 'Liveness Verified' : 'Check Liveness'}
              </strong>
            ) : (
              <strong className="text-ink-tertiary">NOT RUN</strong>
            )}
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
            {hasScore ? (
              <>
                <span className="font-mono-code text-lg font-bold text-ink tabular-nums">
                  {numericScore.toFixed(2)}%
                </span>
                <span className="text-[10.5px] font-mono-code text-ink-secondary">
                  / threshold 70.0%
                </span>
              </>
            ) : biometricMatchStatus === 'DOCUMENT_FACE_UNAVAILABLE' ? (
              <span className="font-mono-code text-xs font-semibold text-amber-500">
                DOCUMENT FACE UNAVAILABLE
              </span>
            ) : biometricMatchStatus === 'LIVE_FACE_NOT_DETECTED' ? (
              <span className="font-mono-code text-xs font-semibold text-amber-500">
                LIVE FACE NOT DETECTED
              </span>
            ) : (
              <span className="font-mono-code text-xs font-semibold text-ink-tertiary">
                NOT RUN {isBiometricOnly ? '(No Document Photo)' : '(Input Missing)'}
              </span>
            )}
          </div>
        </div>

        {/* Thin Confidence Bar */}
        <div className="h-1.5 w-full bg-border rounded-sm overflow-hidden relative">
          <div
            className={`h-full transition-[width] duration-200 ${
              hasScore && isMatch ? 'bg-success' : hasScore && isReview ? 'bg-warning' : hasScore ? 'bg-danger' : 'bg-transparent'
            }`}
            style={{ width: `${hasScore ? Math.min(100, Math.max(0, numericScore)) : 0}%` }}
          />
        </div>
      </div>

      {/* Reference Match Banner if hit */}
      {referenceMatchFlag && referenceMatchDetails && (
        <div className="p-2.5 bg-accent-subtle border border-[#BFDBFE] dark:border-blue-900 rounded-sm text-xs text-accent flex items-start gap-2">
          <ScanFace className="w-4 h-4 shrink-0 mt-0.5 text-accent" />
          <div>
            <div className="font-semibold uppercase tracking-wider text-[10px]">
              REFERENCE MATCH DETECTED (Source: Synthetic Reference Database)
            </div>
            <div className="text-xs mt-0.5 text-ink">
              Matched Identity: <strong>{referenceMatchDetails.reference_holder_name}</strong> (Record #{referenceMatchDetails.document_number_on_record})
            </div>
            <div className="text-[10.5px] text-ink-secondary mt-0.5">
              Match Basis: {referenceMatchDetails.match_basis} &bull; Biometric Similarity: {referenceMatchDetails.similarity_score}%
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Alert Banner if hit */}
      {duplicateFlag && (
        <div className="p-2.5 bg-danger-subtle border border-[#FECACA] rounded-sm text-xs text-danger flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <div className="font-semibold uppercase tracking-wider text-[10px]">
              DUPLICATE IDENTITY DETECTED (Source: Synthetic Reference Database)
            </div>
            <div className="text-xs mt-0.5">
              This face embedding matches a prior enrolled record (Document #{duplicateMatchedDoc || 'Previous Case'}).
            </div>
          </div>
        </div>
      )}

      {/* Stat Row: 4 Metric Columns */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 border-t border-border text-xs">
        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Detection
          </span>
          <span className={`font-semibold mt-0.5 ${hasLive ? 'text-success' : 'text-ink-tertiary'}`}>
            {hasLive ? 'VERIFIED' : 'NOT RUN'}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Similarity
          </span>
          <span className={`font-mono-code tabular-nums font-semibold mt-0.5 ${
            hasScore ? (isMatch ? 'text-success' : isReview ? 'text-warning' : 'text-danger') : 'text-ink-tertiary'
          }`}>
            {hasScore ? `${numericScore.toFixed(2)}%` : 'NOT RUN'}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Liveness
          </span>
          <span className={`font-semibold mt-0.5 ${hasLive ? (livenessPassed ? 'text-success' : 'text-warning') : 'text-ink-tertiary'}`}>
            {hasLive ? (livenessPassed ? 'VERIFIED' : 'REVIEW') : 'NOT RUN'}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Duplicate Check
          </span>
          <span className={`font-semibold mt-0.5 ${
            hasDoc ? (!duplicateFlag ? 'text-success' : 'text-danger') : 'text-ink-tertiary'
          }`}>
            {hasDoc ? (!duplicateFlag ? 'CLEARED' : 'MATCH HIT') : 'NOT APPLICABLE'}
          </span>
        </div>
      </div>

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
