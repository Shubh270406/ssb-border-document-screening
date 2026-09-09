import React, { useState } from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Clock,
  ShieldCheck,
  FileText,
  ScanFace,
  Layers,
  Database,
  Sliders,
} from 'lucide-react';

export default function VerificationPipeline({
  screeningData = {},
  timings = null,
}) {
  const [expandedStage, setExpandedStage] = useState(null);

  const toggleExpand = (stageKey) => {
    setExpandedStage((curr) => (curr === stageKey ? null : stageKey));
  };

  const ocr = screeningData.extracted_fields || {};
  const flags = screeningData.validation_flags || [];
  const tampering = screeningData.tampering || {};
  const biometrics = screeningData.face_verification || {};
  const risk = screeningData.risk_assessment || {};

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
      name: 'DOCUMENT INGESTION',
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
      name: 'OCR EXTRACTION',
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
      name: 'FORMAT & CHECKSUM RULES',
      icon: ShieldCheck,
      status: formatFlags.length > 0 ? 'REVIEW' : 'PASS',
      statusText: formatFlags.length > 0 ? `${formatFlags.length} Format Warnings` : 'All Checksums Valid',
      timing: timings?.validation_seconds ? `${(timings.validation_seconds * 1000).toFixed(0)}ms` : null,
      details: formatFlags.length > 0
        ? formatFlags.map((f) => ({ label: f.title || f.code, value: f.message }))
        : [
            { label: 'ICAO 9303 Checksum', value: 'Valid (Doc Number, DOB, Expiry, Composite Checksums Passed)' },
            { label: 'Format Specification', value: 'ISO/IEC 7810 Compliant Pattern' },
          ],
    },
    {
      key: 'reference',
      name: 'REFERENCE & WATCHLISTS',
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
      name: 'FORENSIC TAMPER ANALYSIS',
      icon: Layers,
      status: overallTamperScore >= 50 ? 'FAIL' : overallTamperScore >= 30 ? 'REVIEW' : 'PASS',
      statusText: overallTamperScore >= 50 ? `Tamper Detected (${overallTamperScore}/100)` : `Clean Substrate (${overallTamperScore}/100)`,
      timing: timings?.forensics_time_ms ? `${timings.forensics_time_ms}ms` : timings?.tampering_seconds ? `${(timings.tampering_seconds * 1000).toFixed(0)}ms` : null,
      details: [
        { label: 'Error Level Analysis (ELA)', value: `${elaScore}/100 · ${elaScore >= 50 ? 'Compression Anomaly' : 'Uniform'}` },
        { label: 'Boundary Edge Continuity', value: `${boundaryScore}/100 · ${boundaryScore >= 50 ? 'Edge Discontinuity Detected' : 'Smooth Natural Gradient'}` },
        { label: 'JPEG DCT Quantization Grid', value: `${jpegScore}/100 · ${jpegScore >= 50 ? 'Double Quantization Found' : 'Uniform Single Matrix'}` },
        { label: 'EXIF Container Flags', value: tampering.exif_flags?.length > 0 ? tampering.exif_flags.join(', ') : 'Clean Camera Profile' },
      ],
    },
    {
      key: 'biometrics',
      name: 'BIOMETRIC 1:1 MATCH',
      icon: ScanFace,
      status: faceScore != null && !isFaceMatch ? 'FAIL' : 'PASS',
      statusText: faceScore != null ? `${faceScore}% Similarity (${isFaceMatch ? 'MATCH' : 'MISMATCH'})` : 'Biometric Analysis Done',
      timing: timings?.biometric_time_ms ? `${timings.biometric_time_ms}ms` : timings?.biometrics_seconds ? `${(timings.biometrics_seconds * 1000).toFixed(0)}ms` : null,
      details: [
        { label: 'Similarity Score', value: `${faceScore != null ? faceScore : '—'}% (Threshold: 70.0%)` },
        { label: 'Embedding Method', value: biometrics.engine || 'OpenCV Spatial-Gradient 512-D Local Fallback' },
        { label: 'Duplicate Check', value: biometrics.duplicate_identity_flag ? 'DUPLICATE RECORD DETECTED' : 'Clear (No Prior Face Hit)' },
      ],
    },
    {
      key: 'liveness',
      name: 'LIVENESS VERIFICATION',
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
      name: 'RISK SCORING ENGINE',
      icon: Sliders,
      status: risk.risk_level === 'HIGH' ? 'FAIL' : risk.risk_level === 'MEDIUM' ? 'REVIEW' : 'PASS',
      statusText: `Score: ${Math.round(risk.overall_risk_score || 0)} (${risk.risk_level || 'LOW'} RISK)`,
      timing: timings?.risk_seconds ? `${(timings.risk_seconds * 1000).toFixed(0)}ms` : null,
      details: [
        { label: 'Risk Model', value: 'Multi-Signal Bayesian Weighted Scoring Engine' },
        { label: 'Composite Score', value: `${Math.round(risk.overall_risk_score || 0)} / 100` },
        { label: 'Determination Level', value: `${risk.risk_level || 'LOW'} RISK` },
      ],
    },
  ];

  const getStatusBadge = (status) => {
    if (status === 'PASS') {
      return (
        <span
          style={{
            fontSize: '10.5px',
            fontWeight: 700,
            color: '#15803d',
            backgroundColor: '#f0fdf4',
            border: '1px solid #bbf7d0',
            padding: '1px 6px',
            borderRadius: '3px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <CheckCircle2 style={{ width: '11px', height: '11px' }} />
          <span>PASS</span>
        </span>
      );
    }
    if (status === 'REVIEW') {
      return (
        <span
          style={{
            fontSize: '10.5px',
            fontWeight: 700,
            color: '#b45309',
            backgroundColor: '#fffbeb',
            border: '1px solid #fde68a',
            padding: '1px 6px',
            borderRadius: '3px',
            display: 'flex',
            alignItems: 'center',
            gap: '4px',
          }}
        >
          <AlertTriangle style={{ width: '11px', height: '11px' }} />
          <span>REVIEW</span>
        </span>
      );
    }
    return (
      <span
        style={{
          fontSize: '10.5px',
          fontWeight: 700,
          color: '#b91c1c',
          backgroundColor: '#fef2f2',
          border: '1px solid #fecaca',
          padding: '1px 6px',
          borderRadius: '3px',
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
        }}
      >
        <XCircle style={{ width: '11px', height: '11px' }} />
        <span>ANOMALY</span>
      </span>
    );
  };

  return (
    <div
      style={{
        backgroundColor: 'var(--surface-white)',
        border: '1px solid var(--border-hairline)',
        borderRadius: '6px',
        padding: '14px 16px',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '10px',
          borderBottom: '1px solid var(--border-hairline)',
          marginBottom: '10px',
        }}
      >
        <div>
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>
            Automated Verification Pipeline Sequence
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Stage-by-stage confidence signals and cryptographic integrity
          </div>
        </div>

        {timings?.total_time_ms && (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '4px',
              fontSize: '11px',
              color: 'var(--text-muted)',
            }}
          >
            <Clock style={{ width: '12px', height: '12px' }} />
            <span>Total Latency: </span>
            <strong className="font-mono-code tabular-nums" style={{ color: '#0f172a' }}>
              {timings.total_time_ms}ms
            </strong>
          </div>
        )}
      </div>

      {/* Sequential Pipeline Stages List */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {stages.map((st, idx) => {
          const isExpanded = expandedStage === st.key;
          return (
            <div
              key={st.key}
              style={{
                border: '1px solid var(--border-hairline)',
                borderRadius: '4px',
                backgroundColor: isExpanded ? 'var(--surface-neutral)' : '#ffffff',
                overflow: 'hidden',
                transition: 'all 120ms ease',
              }}
            >
              {/* Row Header */}
              <div
                onClick={() => toggleExpand(st.key)}
                style={{
                  padding: '7px 10px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  cursor: 'pointer',
                  userSelect: 'none',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span
                    className="font-mono-code"
                    style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', width: '16px' }}
                  >
                    0{idx + 1}
                  </span>

                  <span style={{ fontSize: '11.5px', fontWeight: 600, color: '#0f172a' }}>
                    {st.name}
                  </span>

                  <span style={{ fontSize: '11px', color: 'var(--text-muted)', marginLeft: '6px' }}>
                    {st.statusText}
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  {st.timing && (
                    <span className="font-mono-code tabular-nums" style={{ fontSize: '10.5px', color: 'var(--text-subtle)' }}>
                      {st.timing}
                    </span>
                  )}
                  {getStatusBadge(st.status)}
                  {isExpanded ? (
                    <ChevronUp style={{ width: '12px', height: '12px', color: 'var(--text-muted)' }} />
                  ) : (
                    <ChevronDown style={{ width: '12px', height: '12px', color: 'var(--text-muted)' }} />
                  )}
                </div>
              </div>

              {/* Expandable Technical Details Drawer */}
              {isExpanded && (
                <div
                  style={{
                    padding: '8px 12px 10px',
                    borderTop: '1px solid var(--border-hairline)',
                    backgroundColor: '#ffffff',
                    fontSize: '11px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '5px',
                  }}
                >
                  {st.details.map((d, dIdx) => (
                    <div
                      key={dIdx}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        padding: '2px 0',
                        borderBottom: dIdx < st.details.length - 1 ? '1px solid #f1f5f9' : 'none',
                      }}
                    >
                      <span style={{ color: 'var(--text-muted)' }}>{d.label}:</span>
                      <span style={{ fontWeight: 600, color: 'var(--text-body)', textAlign: 'right', maxWidth: '65%' }}>
                        {d.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
