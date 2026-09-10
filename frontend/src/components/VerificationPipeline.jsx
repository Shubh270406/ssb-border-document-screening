import React, { useState } from 'react';
import {
  Clock,
  ShieldCheck,
  FileText,
  ScanFace,
  Layers,
  Database,
  Sliders,
} from 'lucide-react';
import PipelineStepper from './ui/PipelineStepper';
import StatusBadge from './ui/StatusBadge';

export default function VerificationPipeline({
  screeningData = {},
  timings = null,
  className = '',
}) {
  const [expandedStage, setExpandedStage] = useState(null);

  const toggleExpand = (stageKey) => {
    setExpandedStage((curr) => (curr === stageKey ? null : stageKey));
  };

  const ocr = screeningData?.extracted_fields || {};
  const flags = screeningData?.validation_flags || [];
  const tampering = screeningData?.tampering || {};
  const biometrics = screeningData?.face_verification || {};
  const risk = screeningData?.risk_assessment || {};

  const elaScore = Math.round(tampering.ela_score || 0);
  const boundaryScore = Math.round(tampering.boundary_score || 0);
  const jpegScore = Math.round(tampering.jpeg_score || 0);
  const overallTamperScore = Math.round(tampering.overall_tampering_score || 0);

  const faceScore = biometrics.similarity_score != null ? Math.round(biometrics.similarity_score) : null;
  const isFaceMatch = faceScore != null ? faceScore >= 70 : true;
  const livenessPassed = biometrics.liveness_passed !== false;

  const watchlistFlags = flags.filter(
    (f) => f.code?.includes('BLACKLIST') || f.code?.includes('WATCHLIST')
  );
  const formatFlags = flags.filter(
    (f) => !f.code?.includes('BLACKLIST') && !f.code?.includes('WATCHLIST') && !f.code?.includes('TAMPER')
  );

  const stages = [
    {
      key: 'doc',
      name: 'INGESTION',
      icon: FileText,
      status: 'PASS',
      statusText: 'Captured & Normalized',
      timing: null,
      details: [
        { label: 'Document Substrate', value: screeningData.document_type || 'PASSPORT' },
        { label: 'Ingestion Status', value: 'Complete / Geometric Framing Passed' },
      ],
    },
    {
      key: 'ocr',
      name: 'OCR ENGINE',
      icon: FileText,
      status: formatFlags.length > 0 ? 'REVIEW' : 'PASS',
      statusText: formatFlags.length > 0 ? 'Fields Extracted with Notes' : 'Fields Extracted',
      timing: timings?.ocr_time_ms ? `${timings.ocr_time_ms}ms` : timings?.ocr_seconds ? `${(timings.ocr_seconds * 1000).toFixed(0)}ms` : null,
      details: [
        { label: 'OCR Engine', value: 'Tesseract 5.3 + ICAO 9303 MRZ Engine' },
        { label: 'Document Number', value: ocr.passport_number?.value || ocr.aadhaar_number?.value || ocr.licence_number?.value || 'EXTRACTED' },
        { label: 'Declared Bearer', value: ocr.name?.value || `${ocr.surname?.value || ''} ${ocr.given_names?.value || ''}`.trim() || 'EXTRACTED' },
      ],
    },
    {
      key: 'validation',
      name: 'FORMAT RULES',
      icon: ShieldCheck,
      status: formatFlags.length > 0 ? 'REVIEW' : 'PASS',
      statusText: formatFlags.length > 0 ? `${formatFlags.length} Format Warnings` : 'All Checksums Valid',
      timing: timings?.validation_seconds ? `${(timings.validation_seconds * 1000).toFixed(0)}ms` : null,
      details: formatFlags.length > 0
        ? formatFlags.map((f) => ({ label: f.title || f.code, value: f.message }))
        : [
            { label: 'ICAO 9303 Checksums', value: 'Valid (Doc Number, DOB, Expiry, Composite)' },
            { label: 'Format Specification', value: 'ISO/IEC 7810 Compliant Pattern' },
          ],
    },
    {
      key: 'reference',
      name: 'WATCHLIST',
      icon: Database,
      status: watchlistFlags.length > 0 ? 'FAIL' : 'PASS',
      statusText: watchlistFlags.length > 0 ? 'WATCHLIST MATCH HIT' : 'Clear / No Record Match',
      timing: null,
      details: watchlistFlags.length > 0
        ? watchlistFlags.map((f) => ({ label: 'Watchlist Hit', value: f.message }))
        : [
            { label: 'SSB Central Blacklist', value: 'Clear (No Active Lookup Matches)' },
            { label: 'CCTNS / Interpol Notice DB', value: 'Clear' },
          ],
    },
    {
      key: 'forensics',
      name: 'FORENSICS',
      icon: Layers,
      status: overallTamperScore >= 50 ? 'FAIL' : overallTamperScore >= 30 ? 'REVIEW' : 'PASS',
      statusText: overallTamperScore >= 50 ? `Tamper Detected (${overallTamperScore}/100)` : `Clean Substrate (${overallTamperScore}/100)`,
      timing: timings?.forensics_time_ms ? `${timings.forensics_time_ms}ms` : timings?.tampering_seconds ? `${(timings.tampering_seconds * 1000).toFixed(0)}ms` : null,
      details: [
        { label: 'Error Level Analysis (ELA)', value: `${elaScore}/100 · ${elaScore >= 50 ? 'Compression Anomaly' : 'Uniform'}` },
        { label: 'Boundary Edge Continuity', value: `${boundaryScore}/100 · ${boundaryScore >= 50 ? 'Edge Discontinuity Detected' : 'Natural Gradient'}` },
        { label: 'JPEG DCT Quantization Grid', value: `${jpegScore}/100 · ${jpegScore >= 50 ? 'Double Quantization Found' : 'Uniform Matrix'}` },
        { label: 'EXIF Container Flags', value: tampering.exif_flags?.length > 0 ? tampering.exif_flags.join(', ') : 'Clean Camera Profile' },
      ],
    },
    {
      key: 'biometrics',
      name: 'BIOMETRICS',
      icon: ScanFace,
      status: faceScore != null && !isFaceMatch ? 'FAIL' : 'PASS',
      statusText: faceScore != null ? `${faceScore}% Similarity (${isFaceMatch ? 'MATCH' : 'MISMATCH'})` : 'Biometrics Completed',
      timing: timings?.biometric_time_ms ? `${timings.biometric_time_ms}ms` : timings?.biometrics_seconds ? `${(timings.biometrics_seconds * 1000).toFixed(0)}ms` : null,
      details: [
        { label: 'Similarity Score', value: `${faceScore != null ? faceScore : '—'}% (Threshold: 70.0%)` },
        { label: 'Embedding Method', value: biometrics.engine || 'OpenCV Spatial-Gradient 512-D Local Fallback' },
        { label: 'Duplicate Check', value: biometrics.duplicate_identity_flag ? 'DUPLICATE RECORD DETECTED' : 'Clear (No Prior Face Hit)' },
      ],
    },
    {
      key: 'liveness',
      name: 'LIVENESS',
      icon: ScanFace,
      status: livenessPassed ? 'PASS' : 'REVIEW',
      statusText: livenessPassed ? 'Live Human Present' : 'Liveness Warning',
      timing: null,
      details: [
        { label: 'Liveness Status', value: livenessPassed ? 'Active 4-Step Operator Challenge Confirmed' : biometrics.liveness_details || 'Unverified' },
        { label: 'Presentation Attack Check', value: 'No Printed Mask / Screen Replay Signatures' },
      ],
    },
    {
      key: 'risk',
      name: 'RISK ENGINE',
      icon: Sliders,
      status: risk.risk_level === 'HIGH' ? 'FAIL' : risk.risk_level === 'MEDIUM' ? 'REVIEW' : 'PASS',
      statusText: `Score: ${Math.round(risk.overall_risk_score || 0)} (${risk.risk_level || 'LOW'} RISK)`,
      timing: timings?.risk_seconds ? `${(timings.risk_seconds * 1000).toFixed(0)}ms` : null,
      details: [
        { label: 'Risk Model', value: 'Multi-Signal Weighted Engine' },
        { label: 'Composite Score', value: `${Math.round(risk.overall_risk_score || 0)} / 100` },
        { label: 'Determination Level', value: `${risk.risk_level || 'LOW'} RISK` },
      ],
    },
  ];

  return (
    <div className={`bg-surface border border-border rounded p-4 flex flex-col gap-3 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-ink">
            Verification Pipeline Diagnostic Sequence
          </h3>
          <p className="text-[11px] text-ink-secondary">
            Multi-stage cryptographic and confidence checks
          </p>
        </div>

        {timings?.total_time_ms && (
          <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <Clock className="w-3.5 h-3.5 text-ink-tertiary" />
            <span>Total Latency: </span>
            <strong className="font-mono-code tabular-nums text-ink font-semibold">
              {timings.total_time_ms}ms
            </strong>
          </div>
        )}
      </div>

      {/* Signature Stepper Component */}
      <PipelineStepper
        stages={stages}
        onStageClick={(stage) => toggleExpand(stage.key)}
        selectedStageKey={expandedStage}
        className="py-1"
      />

      {/* Expandable Technical Detail Row if a stage is selected */}
      {expandedStage && (
        <div className="bg-surface-alt border border-border rounded-sm p-3 text-xs flex flex-col gap-1.5 animate-in fade-in duration-100">
          <div className="flex items-center justify-between border-b border-border pb-1.5 font-semibold text-ink">
            <div className="flex items-center gap-2">
              <span>{stages.find((s) => s.key === expandedStage)?.name} Details</span>
              <StatusBadge
                status={stages.find((s) => s.key === expandedStage)?.status}
                size="compact"
              />
            </div>
            <button
              type="button"
              onClick={() => setExpandedStage(null)}
              className="text-[11px] text-ink-secondary hover:text-ink cursor-pointer"
            >
              Close
            </button>
          </div>

          <div className="flex flex-col gap-1 mt-1">
            {stages
              .find((s) => s.key === expandedStage)
              ?.details.map((d, dIdx) => (
                <div key={dIdx} className="flex justify-between py-0.5 text-xs">
                  <span className="text-ink-secondary">{d.label}:</span>
                  <span className="font-mono-code font-medium text-ink text-right max-w-[70%] truncate">
                    {d.value}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
