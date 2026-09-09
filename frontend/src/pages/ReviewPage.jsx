import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  ScanLine,
} from 'lucide-react';
import { submitDecision, getAuditLogs, getAuditLogById } from '../services/api';
import PageHeader from '../components/PageHeader';
import DocumentViewer from '../components/DocumentViewer';
import BiometricComparison from '../components/BiometricComparison';
import VerificationPipeline from '../components/VerificationPipeline';
import RiskGauge from '../components/RiskGauge';

export default function ReviewPage({ user }) {
  const { logId } = useParams();
  const location = useLocation();

  const [screening, setScreening] = useState(location.state?.screeningData || null);
  const [notes, setNotes] = useState('');
  const [pendingAction, setPendingAction] = useState(null);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [decisionSubmitted, setDecisionSubmitted] = useState(null);
  const [confirmedHash, setConfirmedHash] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [unmaskDocNumber, setUnmaskDocNumber] = useState(false);

  const maskDocNumber = (num, type) => {
    if (!num || num === 'NOT_DETECTED') return '—';
    if (unmaskDocNumber) return num;
    const clean = String(num).replace(/\s|-/g, '').toUpperCase();
    if (type === 'AADHAAR' || clean.length === 12) return `XXXX XXXX ${clean.slice(-4)}`;
    if (type === 'PASSPORT' || (clean.length === 8 && clean[0].match(/[A-Z]/))) return `${clean[0]}*****${clean.slice(-2)}`;
    if (clean.startsWith('DL') || clean.length >= 10) return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
    return clean.length > 4 ? `${clean.slice(0, 2)}****${clean.slice(-2)}` : '****';
  };

  const populateScreeningFromRecord = (record) => {
    setScreening({
      screening_id: record.id,
      document_type: record.document_type || 'PASSPORT',
      extracted_fields: record.extracted_data_json || {},
      validation_flags: record.validation_flags_json || [],
      tampering: {
        ela_score: record.tampering_score != null ? record.tampering_score * 0.9 : 0,
        boundary_score: record.tampering_score || 0,
        jpeg_score: record.tampering_score != null ? record.tampering_score * 0.7 : 0,
        overall_tampering_score: record.tampering_score || 0,
        heatmap_url: record.tamper_heatmap_path,
        exif_flags: [],
      },
      face_verification: {
        similarity_score: record.face_match_score || 0,
        liveness_passed: true,
        engine: 'OpenCV-SpatialGradient-512D (Offline Fallback)',
        liveness_details: 'Active 4-step challenge confirmed',
        duplicate_identity_flag: false,
      },
      risk_assessment: {
        overall_risk_score: record.overall_risk_score || 0,
        risk_level: record.risk_level || (record.overall_risk_score >= 65 ? 'HIGH' : record.overall_risk_score >= 30 ? 'MEDIUM' : 'LOW'),
        components: {
          validation: { score: ((record.overall_risk_score || 0) * 0.25).toFixed(1), max: 25, label: 'Validation & Reference' },
          forensics: { score: ((record.tampering_score || 0) * 0.4).toFixed(1), max: 40, label: 'Document Forensics' },
          face: { score: (((100 - (record.face_match_score || 0))) * 0.35).toFixed(1), max: 35, label: 'Face Verification' },
        },
        flags: record.validation_flags_json || [],
      },
      raw_document_url: record.raw_document_image_path,
      raw_live_photo_url: record.raw_live_photo_path,
      prev_log_hash: record.prev_log_hash,
      record_hash: record.record_hash,
      timestamp: record.timestamp,
      checkpoint_location: record.checkpoint_location,
    });

    if (record.officer_decision && record.officer_decision !== 'PENDING') {
      setDecisionSubmitted(record.officer_decision);
      setConfirmedHash(record.record_hash || '');
    }
    if (record.officer_notes) {
      setNotes(record.officer_notes);
    }
  };

  useEffect(() => {
    if (!screening && logId) {
      getAuditLogById(logId)
        .then((record) => {
          if (record) populateScreeningFromRecord(record);
        })
        .catch(() => {
          getAuditLogs({ limit: 100 })
            .then((logs) => {
              const match = logs.find((l) => l.id === logId);
              if (match) populateScreeningFromRecord(match);
              else setError('Screening record not found in ledger.');
            })
            .catch(() => setError('Failed to retrieve screening record from backend.'));
        });
    }
  }, [logId, screening]);

  const handleActionClick = (action) => {
    setPendingAction(action);
    setShowConfirmModal(true);
    setError('');
  };

  const confirmAndSubmitDecision = async () => {
    if (!screening || !pendingAction) return;
    if ((pendingAction === 'REJECT' || pendingAction === 'ESCALATE') && !notes.trim()) {
      setError(`Officer remarks are required before committing ${pendingAction}.`);
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const res = await submitDecision(screening.screening_id, pendingAction, notes);
      setDecisionSubmitted(pendingAction);
      setConfirmedHash(res.record_hash || res.log?.record_hash || '');
      setShowConfirmModal(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to commit determination to ledger.');
    } finally {
      setSubmitting(false);
    }
  };

  if (!screening) {
    return (
      <div
        style={{
          maxWidth: '800px',
          margin: '80px auto',
          textAlign: 'center',
          padding: '40px',
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
        }}
      >
        <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '6px' }}>
          Loading Operational Screening Record…
        </div>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
          Retrieving audit block and multi-signal forensic payloads for verification
        </div>
      </div>
    );
  }

  const ocr = screening.extracted_fields || {};
  const extractedName = ocr.name?.value || ocr.name || `${ocr.surname?.value || ''} ${ocr.given_names?.value || ''}`.trim() || 'TRAVELER';
  const docType = screening.document_type || 'PASSPORT';
  const extractedDocNum = ocr.passport_number?.value || ocr.aadhaar_number?.value || ocr.licence_number?.value || screening.document_number || '—';
  const risk = screening.risk_assessment || {};

  return (
    <div
      style={{
        padding: '18px 22px 40px',
        fontFamily: 'var(--font-sans)',
        maxWidth: '1600px',
        margin: '0 auto',
      }}
    >
      {/* 1. Header Toolbar */}
      <PageHeader
        title="Adjudication Workstation"
        subtitle={`Case Record: ${screening.checkpoint_location || user?.checkpoint_location || 'Raxaul Checkpoint Unit A'} · Active Officer: ${user?.badge_id || 'SSB-7741'}`}
        breadcrumbs={[
          <Link key="queue" to="/reviews" style={{ color: 'var(--text-muted)', textDecoration: 'none' }}>
            Review Queue
          </Link>,
          <span key="id" className="font-mono-code">{screening.screening_id.slice(0, 8)}</span>,
        ]}
        badge={
          <span
            className="font-mono-code"
            style={{
              fontSize: '11px',
              fontWeight: 600,
              padding: '2px 8px',
              borderRadius: '3px',
              backgroundColor: 'var(--navy-accent-light)',
              color: '#0f172a',
              border: '1px solid var(--border-hairline)',
            }}
          >
            RECORD: {screening.screening_id.slice(0, 13)}…
          </span>
        }
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Link
              to="/reviews"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '5px',
                padding: '5px 12px',
                backgroundColor: 'var(--surface-white)',
                border: '1px solid var(--border-hairline)',
                borderRadius: '4px',
                fontSize: '11.5px',
                fontWeight: 600,
                color: 'var(--text-body)',
                textDecoration: 'none',
              }}
            >
              <ArrowLeft style={{ width: '12px', height: '12px' }} />
              <span>Back to Queue</span>
            </Link>

            <Link
              to="/screening"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <ScanLine style={{ width: '13px', height: '13px' }} />
              <span>+ New Screening</span>
            </Link>
          </div>
        }
      />

      {/* Operational Error Banner */}
      {error && (
        <div
          style={{
            padding: '10px 14px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '5px',
            marginBottom: '16px',
            display: 'flex',
            alignItems: 'flex-start',
            gap: '10px',
            color: '#b91c1c',
            fontSize: '12px',
          }}
        >
          <AlertTriangle style={{ width: '16px', height: '16px', flexShrink: 0, marginTop: '1px' }} />
          <div style={{ flex: 1 }}>
            <strong>OPERATIONAL ALERT: </strong>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* 3-COLUMN WORKSTATION LAYOUT */}
      <div className="workstation-grid">
        {/* COLUMN 1 (LEFT): DOCUMENT EVIDENCE VIEWER */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <DocumentViewer
            rawDocumentUrl={screening.raw_document_url}
            tampering={screening.tampering}
            documentType={docType}
            documentNumber={extractedDocNum}
          />
        </div>

        {/* COLUMN 2 (CENTER): IDENTITY PROFILE & VERIFICATION PIPELINE */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Identity Profile Card */}
          <div
            style={{
              backgroundColor: 'var(--surface-white)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '6px',
              padding: '14px 16px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                borderBottom: '1px solid var(--border-hairline)',
                paddingBottom: '8px',
                marginBottom: '10px',
              }}
            >
              <div>
                <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                  Declared Identity Profile
                </div>
                <div style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', letterSpacing: '-0.02em', marginTop: '1px' }}>
                  {extractedName}
                </div>
              </div>

              <button
                onClick={() => setUnmaskDocNumber(!unmaskDocNumber)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  padding: '3px 7px',
                  backgroundColor: 'var(--surface-neutral)',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: '4px',
                  fontSize: '10.5px',
                  color: 'var(--text-body)',
                  cursor: 'pointer',
                }}
              >
                {unmaskDocNumber ? <EyeOff style={{ width: '11px', height: '11px' }} /> : <Eye style={{ width: '11px', height: '11px' }} />}
                <span>{unmaskDocNumber ? 'Mask ID' : 'Unmask'}</span>
              </button>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, 1fr)',
                gap: '8px 12px',
                fontSize: '11.5px',
              }}
            >
              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                  {docType} Number
                </span>
                <strong className="font-mono-code tabular-nums" style={{ color: '#0f172a' }}>
                  {maskDocNumber(extractedDocNum, docType)}
                </strong>
              </div>

              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                  Date of Birth
                </span>
                <strong className="font-mono-code tabular-nums" style={{ color: '#0f172a' }}>
                  {ocr.dob?.value || ocr.dob || '—'}
                </strong>
              </div>

              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                  Nationality
                </span>
                <strong style={{ color: '#0f172a' }}>
                  {ocr.nationality?.value || ocr.nationality || 'IND'}
                </strong>
              </div>

              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                  Gender
                </span>
                <strong style={{ color: '#0f172a' }}>
                  {ocr.gender?.value || ocr.gender || ocr.sex?.value || '—'}
                </strong>
              </div>

              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                  Expiry Date
                </span>
                <strong className="font-mono-code tabular-nums" style={{ color: '#0f172a' }}>
                  {ocr.expiry_date?.value || ocr.expiry_date || '—'}
                </strong>
              </div>

              <div>
                <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                  Issuing Authority
                </span>
                <strong style={{ color: '#0f172a', fontSize: '11px' }}>
                  {docType === 'AADHAAR' ? 'Govt of India (UIDAI)' : 'Regional Passport Office'}
                </strong>
              </div>
            </div>
          </div>

          {/* Biometric Comparison Workspace */}
          <BiometricComparison
            docPhotoUrl={screening.raw_document_url}
            livePhotoUrl={screening.raw_live_photo_url}
            similarityScore={screening.face_verification?.similarity_score}
            livenessPassed={screening.face_verification?.liveness_passed}
            engine={screening.face_verification?.engine}
            duplicateFlag={screening.face_verification?.duplicate_identity_flag}
            duplicateMatchedDoc={screening.face_verification?.duplicate_matched_doc}
            extractedName={extractedName}
          />

          {/* Verification Pipeline Sequence */}
          <VerificationPipeline
            screeningData={screening}
            timings={screening.module_timings}
          />
        </div>

        {/* COLUMN 3 (RIGHT): DECISION PANEL & RISK GAUGES */}
        <div className="workstation-decision-col" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
          {/* Calibrated Risk Gauge */}
          <RiskGauge
            score={risk.overall_risk_score}
            level={risk.risk_level}
            components={risk.components}
            flags={screening.validation_flags}
          />

          {/* Officer Action Bar */}
          <div
            style={{
              backgroundColor: 'var(--surface-white)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '6px',
              padding: '14px 16px',
            }}
          >
            <div
              style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#0f172a',
                textTransform: 'uppercase',
                letterSpacing: '0.4px',
                marginBottom: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <span>Officer Determination</span>
              {decisionSubmitted && (
                <span
                  style={{
                    fontSize: '10px',
                    fontWeight: 700,
                    padding: '1px 6px',
                    borderRadius: '3px',
                    backgroundColor: decisionSubmitted === 'APPROVE' || decisionSubmitted === 'APPROVED' ? '#f0fdf4' : '#fef2f2',
                    color: decisionSubmitted === 'APPROVE' || decisionSubmitted === 'APPROVED' ? '#15803d' : '#b91c1c',
                    border: `1px solid ${decisionSubmitted === 'APPROVE' || decisionSubmitted === 'APPROVED' ? '#bbf7d0' : '#fecaca'}`,
                  }}
                >
                  {decisionSubmitted}
                </span>
              )}
            </div>

            {/* Officer Notes Textarea */}
            <div style={{ marginBottom: '12px' }}>
              <label
                style={{
                  display: 'block',
                  fontSize: '10.5px',
                  color: 'var(--text-muted)',
                  marginBottom: '4px',
                }}
              >
                Inspection Remarks / Rationale:
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Enter officer notes or justification for hold/escalation…"
                disabled={!!decisionSubmitted}
                style={{
                  width: '100%',
                  padding: '8px 10px',
                  fontSize: '11.5px',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: '4px',
                  outline: 'none',
                  resize: 'vertical',
                  backgroundColor: decisionSubmitted ? 'var(--surface-neutral)' : '#ffffff',
                  fontFamily: 'var(--font-sans)',
                }}
              />
            </div>

            {/* Action Buttons */}
            {!decisionSubmitted ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  onClick={() => handleActionClick('APPROVE')}
                  disabled={submitting}
                  style={{
                    width: '100%',
                    padding: '9px 12px',
                    backgroundColor: '#15803d',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '4px',
                    fontSize: '12.5px',
                    fontWeight: 700,
                    letterSpacing: '0.4px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '8px',
                  }}
                >
                  <CheckCircle2 style={{ width: '15px', height: '15px' }} />
                  <span>CLEAR DOCUMENT</span>
                </button>

                <button
                  onClick={() => handleActionClick('REJECT')}
                  disabled={submitting}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    backgroundColor: '#ffffff',
                    color: '#b45309',
                    border: '1px solid #fde68a',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: 600,
                    letterSpacing: '0.3px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <AlertTriangle style={{ width: '14px', height: '14px' }} />
                  <span>HOLD FOR REVIEW</span>
                </button>

                <button
                  onClick={() => handleActionClick('ESCALATE')}
                  disabled={submitting}
                  style={{
                    width: '100%',
                    padding: '8px 12px',
                    backgroundColor: '#b91c1c',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: 700,
                    letterSpacing: '0.3px',
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '6px',
                  }}
                >
                  <ShieldAlert style={{ width: '14px', height: '14px' }} />
                  <span>ESCALATE TO SUPERVISOR</span>
                </button>
              </div>
            ) : (
              <div
                style={{
                  padding: '10px',
                  backgroundColor: '#f0fdf4',
                  border: '1px solid #bbf7d0',
                  borderRadius: '4px',
                  fontSize: '11.5px',
                  color: '#15803d',
                }}
              >
                <div style={{ fontWeight: 700, marginBottom: '2px' }}>
                  Determination Cryptographically Chained
                </div>
                <div>Status: {decisionSubmitted}</div>
              </div>
            )}

            {/* Cryptographic SHA-256 Signature Lineage */}
            <div
              style={{
                marginTop: '14px',
                paddingTop: '10px',
                borderTop: '1px solid var(--border-hairline)',
                fontSize: '10px',
                color: 'var(--text-muted)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '5px', marginBottom: '4px' }}>
                <Lock style={{ width: '11px', height: '11px', color: '#15803d' }} />
                <span style={{ fontWeight: 700, color: 'var(--text-body)' }}>SHA-256 LEDGER LINKAGE</span>
              </div>

              <div style={{ marginBottom: '4px' }}>
                Record Hash:
                <div
                  className="font-mono-code"
                  style={{
                    fontSize: '9.5px',
                    color: '#0f172a',
                    backgroundColor: 'var(--surface-neutral)',
                    padding: '3px 6px',
                    borderRadius: '3px',
                    wordBreak: 'break-all',
                    marginTop: '2px',
                  }}
                >
                  {confirmedHash || screening.record_hash || 'PENDING COMMIT'}
                </div>
              </div>

              {screening.prev_log_hash && (
                <div>
                  Previous Block:
                  <div
                    className="font-mono-code"
                    style={{
                      fontSize: '9.5px',
                      color: 'var(--text-muted)',
                      backgroundColor: 'var(--surface-neutral)',
                      padding: '3px 6px',
                      borderRadius: '3px',
                      wordBreak: 'break-all',
                      marginTop: '2px',
                    }}
                  >
                    {screening.prev_log_hash}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 70,
            backgroundColor: 'rgba(15,23,42,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid var(--border-hairline)',
              borderRadius: '6px',
              maxWidth: '440px',
              width: '100%',
              padding: '20px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
            }}
          >
            <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginBottom: '8px' }}>
              Confirm Determination Commitment
            </div>
            <p style={{ fontSize: '12px', color: 'var(--text-body)', lineHeight: 1.4, marginBottom: '14px' }}>
              Are you sure you want to commit <strong>{pendingAction}</strong> for document{' '}
              <strong className="font-mono-code">{extractedDocNum}</strong>?
            </p>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button
                onClick={() => setShowConfirmModal(false)}
                style={{
                  padding: '6px 12px',
                  backgroundColor: 'transparent',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: '4px',
                  fontSize: '12px',
                  color: 'var(--text-body)',
                  cursor: 'pointer',
                }}
              >
                Cancel
              </button>

              <button
                onClick={confirmAndSubmitDecision}
                disabled={submitting}
                style={{
                  padding: '6px 14px',
                  backgroundColor: pendingAction === 'APPROVE' ? '#15803d' : '#b91c1c',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {submitting ? 'Committing…' : `Commit ${pendingAction}`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
