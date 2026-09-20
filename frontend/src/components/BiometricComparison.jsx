import React from 'react';
import { resolveAssetUrl } from '../services/api';
import { ScanFace, AlertTriangle } from 'lucide-react';

export default function BiometricComparison({
  docPhotoUrl,
  livePhotoUrl,
  faceVerification = null,
  similarityScore = null,
  biometricMatchStatus = null,
  livenessPassed = null,
  engine = '512-D Local Vector Matching',
  duplicateFlag = false,
  duplicateMatchedDoc = null,
  referenceMatchFlag = false,
  referenceMatchDetails = null,
  screeningMode = 'FULL',
  extractedName = 'DECLARED BEARER',
  className = '',
}) {
  const fv = faceVerification || {};
  const effectiveScore = fv.similarity_score !== undefined ? fv.similarity_score : similarityScore;
  const effectiveDocFace = fv.extracted_doc_face_url || docPhotoUrl;
  const effectiveLiveFace = fv.raw_live_photo_url || livePhotoUrl;
  const effectiveMatchStatus = fv.match_status || biometricMatchStatus;

  const hasDocFace = Boolean(effectiveDocFace && effectiveDocFace !== 'NOT_PROVIDED' && effectiveDocFace !== 'NOT_DETECTED');
  const hasLiveFace = Boolean(effectiveLiveFace && effectiveLiveFace !== 'NOT_PROVIDED' && effectiveLiveFace !== 'NOT_DETECTED');

  const numericScore = typeof effectiveScore === 'number' ? effectiveScore : parseFloat(effectiveScore);
  const hasScore = !isNaN(numericScore) && numericScore !== null && effectiveScore !== null;

  const docSrc = hasDocFace ? resolveAssetUrl(effectiveDocFace) : null;
  const liveSrc = hasLiveFace ? resolveAssetUrl(effectiveLiveFace) : null;

  // Liveness status
  const effectiveLiveness = fv.liveness_verified ?? livenessPassed;

  return (
    <div className={`cockpit-panel p-3.5 flex flex-col gap-3 ${className}`}>
      {/* Header: Section 27 TRAVELER VERIFICATION */}
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div className="flex items-center gap-2">
          <ScanFace className="w-4 h-4 text-blue" />
          <span className="font-mono text-xs font-bold uppercase tracking-wider text-text-primary">
            TRAVELER VERIFICATION
          </span>
        </div>
        <span className="text-[11px] font-mono text-text-secondary">
          {screeningMode === 'BIOMETRIC_ONLY' ? 'BIOMETRIC ONLY' : '1:1 BIOMETRIC COMPARISON'}
        </span>
      </div>

      {/* Two portrait windows: DOCUMENT PORTRAIT vs LIVE TRAVELER (150-180px per Section 27) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* DOCUMENT PORTRAIT */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
            <span>DOCUMENT PORTRAIT</span>
            <span className="text-[10px] text-text-muted">SUBSTRATE</span>
          </div>

          <div className="h-[160px] bg-canvas border border-border rounded-[6px] overflow-hidden flex items-center justify-center p-1 relative">
            {docSrc ? (
              <img
                src={docSrc}
                alt="Document Face"
                className="max-h-full max-w-full object-contain rounded-[4px]"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-3 text-text-muted font-mono">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  DOCUMENT FACE
                </span>
                <span className="text-[11px] text-text-muted mt-0.5">
                  NOT DETECTED
                </span>
              </div>
            )}
          </div>
        </div>

        {/* LIVE TRAVELER */}
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between text-[11px] font-mono font-semibold uppercase tracking-wider text-text-secondary">
            <span>LIVE TRAVELER</span>
            <span className="text-[10px] text-text-muted">TERMINAL</span>
          </div>

          <div className="h-[160px] bg-canvas border border-border rounded-[6px] overflow-hidden flex items-center justify-center p-1 relative">
            {liveSrc ? (
              <img
                src={liveSrc}
                alt="Live Traveler"
                className="max-h-full max-w-full object-contain rounded-[4px]"
              />
            ) : (
              <div className="flex flex-col items-center justify-center text-center p-3 text-text-muted font-mono">
                <span className="text-xs font-bold text-amber-600 dark:text-amber-400">
                  LIVE FACE
                </span>
                <span className="text-[11px] text-text-muted mt-0.5">
                  NOT DETECTED
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Biometric Score (Section 28) */}
      <div className="bg-surface-secondary border border-border rounded-[6px] p-2.5 flex items-center justify-between font-mono text-xs">
        <div>
          <span className="text-[10.5px] uppercase text-text-muted block font-semibold">SIMILARITY</span>
          <span className="text-sm font-bold text-text-primary">
            {hasScore ? `${numericScore.toFixed(2)}%` : 'NOT AVAILABLE'}
          </span>
        </div>
        <div className="text-right">
          <span className="text-[10.5px] uppercase text-text-muted block font-semibold">THRESHOLD</span>
          <span className="text-sm font-bold text-text-secondary">70.0%</span>
        </div>
      </div>

      {/* Liveness Verification Sequence (Section 29) */}
      <div className="bg-surface-secondary border border-border rounded-[6px] p-2.5 flex flex-col gap-1.5">
        <div className="flex items-center justify-between text-[10px] font-mono font-bold uppercase tracking-wider text-text-secondary pb-1 border-b border-border">
          <span>LIVENESS VERIFICATION</span>
          <span className={effectiveLiveness ? 'text-[#17834B] dark:text-[#22C55E]' : hasLiveFace ? 'text-[#B76E00] dark:text-[#F59E0B]' : 'text-text-muted'}>
            {effectiveLiveness ? 'VERIFIED' : hasLiveFace ? 'UNVERIFIED' : 'NOT RUN'}
          </span>
        </div>

        {/* 6 steps: height 28–32px per Section 29 */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 font-mono text-[10.5px]">
          {[
            { id: 'CENTER', label: '● CENTER' },
            { id: 'LEFT', label: '● TURN LEFT' },
            { id: 'RET1', label: '● RETURN' },
            { id: 'RIGHT', label: '● TURN RIGHT' },
            { id: 'RET2', label: '● RETURN' },
            { id: 'BLINKS', label: '● BLINK ×4' },
          ].map((step) => (
            <div
              key={step.id}
              className={`h-[30px] px-2 rounded-[4px] border flex items-center justify-between ${
                effectiveLiveness
                  ? 'bg-[#E8F5EE] border-[#17834B]/30 text-[#17834B] dark:bg-[#082914] dark:text-[#22C55E]'
                  : hasLiveFace
                  ? 'bg-surface border-border text-text-secondary'
                  : 'bg-surface/50 border-border/60 text-text-muted'
              }`}
            >
              <span className="truncate">{step.label}</span>
              <span className="text-[9px] font-bold">
                {effectiveLiveness ? 'PASS' : hasLiveFace ? 'PEND' : 'WAIT'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Duplicate / Reference Hits if applicable */}
      {referenceMatchFlag && referenceMatchDetails && (
        <div className="p-2 bg-blue-subtle border border-blue/30 rounded-[6px] text-xs text-blue flex items-start gap-2">
          <ScanFace className="w-4 h-4 shrink-0 mt-0.5 text-blue" />
          <div className="font-mono text-[11px]">
            <strong className="uppercase">REFERENCE MATCH HIT:</strong>{' '}
            {referenceMatchDetails.reference_holder_name} (#{referenceMatchDetails.document_number_on_record})
          </div>
        </div>
      )}

      {duplicateFlag && (
        <div className="p-2 bg-danger-subtle border border-danger/30 rounded-[6px] text-xs text-danger flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="font-mono text-[11px]">
            <strong className="uppercase">DUPLICATE IDENTITY DETECTED:</strong>{' '}
            Matches prior enrolled record #{duplicateMatchedDoc || 'Previous Case'}
          </div>
        </div>
      )}
    </div>
  );
}
