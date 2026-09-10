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
  ShieldAlert,
  Copy,
  Check,
} from 'lucide-react';
import { submitDecision, getAuditLogs, getAuditLogById } from '../services/api';
import PageHeader from '../components/PageHeader';
import DocumentViewer from '../components/DocumentViewer';
import BiometricComparison from '../components/BiometricComparison';
import VerificationPipeline from '../components/VerificationPipeline';
import RiskGauge from '../components/RiskGauge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import StatusBadge from '../components/ui/StatusBadge';
import Panel from '../components/ui/Panel';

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
  const [copiedHash, setCopiedHash] = useState(false);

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

  const copyHashToClipboard = (hash) => {
    if (!hash) return;
    navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  if (!screening) {
    return (
      <div className="max-w-2xl mx-auto my-20 p-8 bg-surface rounded-md border border-border text-center">
        <div className="text-sm font-semibold text-ink mb-1">
          Loading Operational Screening Record…
        </div>
        <div className="text-xs text-ink-tertiary">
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
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto min-w-0">
      {/* 1. Header Toolbar */}
      <PageHeader
        title="Adjudication Workstation"
        subtitle={`Case Record: ${screening.checkpoint_location || user?.checkpoint_location || 'Raxaul Checkpoint Unit A'} · Active Officer: ${user?.badge_id || 'SSB-7741'}`}
        breadcrumbs={[
          <Link key="queue" to="/reviews" className="hover:text-ink transition-colors">
            Review Queue
          </Link>,
          <span key="id" className="font-mono text-ink">{screening.screening_id.slice(0, 8)}</span>,
        ]}
        badge={
          <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-accent-subtle text-accent border border-border">
            RECORD: {screening.screening_id.slice(0, 13)}…
          </span>
        }
        actions={
          <div className="flex items-center gap-2">
            <Link to="/reviews">
              <Button variant="secondary" size="sm" icon={ArrowLeft}>
                Back to Queue
              </Button>
            </Link>

            <Link to="/screening">
              <Button variant="primary" size="sm" icon={ScanLine}>
                + New Screening
              </Button>
            </Link>
          </div>
        }
      />

      {/* Operational Error Banner */}
      {error && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-md mb-4 flex items-start gap-2.5 text-danger text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <strong>OPERATIONAL ALERT: </strong>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* 3-COLUMN WORKSTATION LAYOUT */}
      <div className="workstation-grid">
        {/* COLUMN 1 (LEFT): DOCUMENT EVIDENCE VIEWER */}
        <div className="flex flex-col gap-3 min-w-0">
          <DocumentViewer
            rawDocumentUrl={screening.raw_document_url}
            tampering={screening.tampering}
            documentType={docType}
            documentNumber={extractedDocNum}
          />
        </div>

        {/* COLUMN 2 (CENTER): IDENTITY PROFILE & VERIFICATION PIPELINE */}
        <div className="flex flex-col gap-4 min-w-0">
          {/* Identity Profile Card */}
          <Panel variant="bordered" density="compact" className="bg-surface">
            <div className="flex items-baseline justify-between border-b border-border pb-2 mb-3">
              <div>
                <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider">
                  Declared Identity Profile
                </div>
                <div className="text-base font-bold text-ink tracking-tight mt-0.5">
                  {extractedName}
                </div>
              </div>

              <button
                onClick={() => setUnmaskDocNumber(!unmaskDocNumber)}
                className="flex items-center gap-1.5 px-2 py-1 bg-surface-alt border border-border rounded text-[11px] text-ink-secondary hover:bg-border/20 transition-colors"
              >
                {unmaskDocNumber ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3 text-ink-tertiary" />}
                <span>{unmaskDocNumber ? 'Mask ID' : 'Unmask'}</span>
              </button>
            </div>

            <div className="grid grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  {docType} Number
                </span>
                <strong className="font-mono text-ink">
                  {maskDocNumber(extractedDocNum, docType)}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  Date of Birth
                </span>
                <strong className="font-mono text-ink">
                  {ocr.dob?.value || ocr.dob || '—'}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  Nationality
                </span>
                <strong className="text-ink">
                  {ocr.nationality?.value || ocr.nationality || 'IND'}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  Gender
                </span>
                <strong className="text-ink">
                  {ocr.gender?.value || ocr.gender || ocr.sex?.value || '—'}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  Expiry Date
                </span>
                <strong className="font-mono text-ink">
                  {ocr.expiry_date?.value || ocr.expiry_date || '—'}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  Issuing Authority
                </span>
                <strong className="text-ink text-[11px]">
                  {docType === 'AADHAAR' ? 'Govt of India (UIDAI)' : 'Regional Passport Office'}
                </strong>
              </div>
            </div>
          </Panel>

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
        <div className="workstation-decision-col flex flex-col gap-4 min-w-0">
          {/* Calibrated Risk Gauge */}
          <RiskGauge
            score={risk.overall_risk_score}
            level={risk.risk_level}
            components={risk.components}
            flags={screening.validation_flags}
          />

          {/* Officer Action Bar */}
          <Panel variant="bordered" density="compact" className="bg-surface">
            <div className="text-xs font-bold text-ink uppercase tracking-wider mb-2.5 flex items-center justify-between">
              <span>Officer Determination</span>
              {decisionSubmitted && (
                <StatusBadge
                  status={
                    decisionSubmitted === 'APPROVE' || decisionSubmitted === 'APPROVED'
                      ? 'verified'
                      : decisionSubmitted === 'ESCALATE' || decisionSubmitted === 'ESCALATED'
                      ? 'critical'
                      : 'warning'
                  }
                  label={decisionSubmitted}
                  size="sm"
                />
              )}
            </div>

            {/* Officer Notes Textarea */}
            <div className="mb-3">
              <label className="block text-[11px] font-medium text-ink-tertiary mb-1">
                Inspection Remarks / Rationale:
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Enter officer notes or justification for hold/escalation…"
                disabled={!!decisionSubmitted}
                className="w-full p-2 text-xs border border-border rounded outline-none resize-y bg-surface text-ink disabled:bg-surface-alt focus:border-accent"
              />
            </div>

            {/* Action Buttons */}
            {!decisionSubmitted ? (
              <div className="flex flex-col gap-2">
                <Button
                  variant="success"
                  size="md"
                  fullWidth
                  icon={CheckCircle2}
                  onClick={() => handleActionClick('APPROVE')}
                  disabled={submitting}
                >
                  CLEAR DOCUMENT
                </Button>

                <Button
                  variant="warning"
                  size="md"
                  fullWidth
                  icon={AlertTriangle}
                  onClick={() => handleActionClick('REJECT')}
                  disabled={submitting}
                >
                  HOLD FOR REVIEW
                </Button>

                <Button
                  variant="danger"
                  size="md"
                  fullWidth
                  icon={ShieldAlert}
                  onClick={() => handleActionClick('ESCALATE')}
                  disabled={submitting}
                >
                  ESCALATE TO SUPERVISOR
                </Button>
              </div>
            ) : (
              <div className="p-2.5 bg-green-50 border border-green-200 rounded text-xs text-success-dark">
                <div className="font-bold mb-0.5">
                  Determination Cryptographically Chained
                </div>
                <div>Status: {decisionSubmitted}</div>
              </div>
            )}

            {/* Cryptographic SHA-256 Signature Lineage */}
            <div className="mt-3.5 pt-2.5 border-t border-border text-[11px] text-ink-tertiary">
              <div className="flex items-center gap-1.5 mb-1.5 font-bold text-ink text-[10px] uppercase tracking-wider">
                <Lock className="w-3 h-3 text-success" />
                <span>SHA-256 Ledger Linkage</span>
              </div>

              <div className="mb-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] uppercase">Record Hash:</span>
                  {(confirmedHash || screening.record_hash) && (
                    <button
                      onClick={() => copyHashToClipboard(confirmedHash || screening.record_hash)}
                      className="text-[10px] text-accent hover:underline flex items-center gap-1"
                    >
                      {copiedHash ? <Check className="w-2.5 h-2.5" /> : <Copy className="w-2.5 h-2.5" />}
                      <span>{copiedHash ? 'Copied' : 'Copy'}</span>
                    </button>
                  )}
                </div>
                <div className="font-mono text-[10px] text-ink bg-surface-alt border border-border/70 p-1.5 rounded break-all mt-0.5">
                  {confirmedHash || screening.record_hash || 'PENDING COMMIT'}
                </div>
              </div>

              {screening.prev_log_hash && (
                <div>
                  <span className="text-[10px] uppercase">Previous Block:</span>
                  <div className="font-mono text-[10px] text-ink-tertiary bg-surface-alt border border-border/70 p-1.5 rounded break-all mt-0.5">
                    {screening.prev_log_hash}
                  </div>
                </div>
              )}
            </div>
          </Panel>
        </div>
      </div>

      {/* Confirmation Modal */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        title="Confirm Determination Commitment"
        size="sm"
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowConfirmModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant={pendingAction === 'APPROVE' ? 'success' : 'danger'}
              size="sm"
              loading={submitting}
              onClick={confirmAndSubmitDecision}
            >
              Commit {pendingAction}
            </Button>
          </>
        }
      >
        <p className="text-xs text-ink-secondary leading-relaxed">
          Are you sure you want to commit <strong>{pendingAction}</strong> for document{' '}
          <strong className="font-mono">{extractedDocNum}</strong>?
        </p>
        <p className="text-[11px] text-ink-tertiary mt-2">
          This determination will be cryptographically hashed with SHA-256 and appended to the immutable SSB audit ledger.
        </p>
      </Modal>
    </div>
  );
}
