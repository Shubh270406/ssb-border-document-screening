import React, { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle2,
  Lock,
  ShieldAlert,
  Copy,
  Check,
  Printer,
  FileText,
} from 'lucide-react';
import { submitDecision, getAuditLogs, getAuditLogById, resolveAssetUrl } from '../services/api';
import PageHeader from '../components/PageHeader';
import BiometricComparison from '../components/BiometricComparison';
import VerificationPipeline from '../components/VerificationPipeline';
import RiskGauge from '../components/RiskGauge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import StatusBadge from '../components/ui/StatusBadge';
import Panel from '../components/ui/Panel';
import { useLanguage } from '../context/LanguageContext';

export default function ReviewPage({ user }) {
  const { t } = useLanguage();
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
  const [copiedHash, setCopiedHash] = useState(false);

  const populateScreeningFromRecord = (record) => {
    const mode = record.screening_mode || (record.raw_live_photo_path && !record.raw_document_image_path ? 'BIOMETRIC_ONLY' : !record.raw_live_photo_path && record.raw_document_image_path ? 'DOCUMENT_ONLY' : 'FULL');
    const isDocOnly = mode === 'DOCUMENT_ONLY';
    const isBioOnly = mode === 'BIOMETRIC_ONLY';

    setScreening({
      screening_id: record.id,
      screening_mode: mode,
      is_synthetic: record.is_synthetic ?? false,
      source_type: record.source_type || 'OPERATIONAL',
      document_type: isBioOnly ? 'NOT_PROVIDED' : (record.document_type || 'NOT_PROVIDED'),
      extracted_fields: isBioOnly ? {} : (record.extracted_data_json || {}),
      validation_flags: record.validation_flags_json || [],
      tampering: {
        ela_score: isBioOnly ? 0 : (record.tampering_score || 0),
        boundary_score: isBioOnly ? 0 : (record.tampering_score || 0),
        jpeg_score: isBioOnly ? 0 : (record.tampering_score || 0),
        overall_tampering_score: isBioOnly ? 0 : (record.tampering_score || 0),
        heatmap_url: isBioOnly ? null : record.tamper_heatmap_path,
        exif_flags: [],
      },
      face_verification: {
        similarity_score: isDocOnly ? null : (record.face_match_score || 0),
        match_status: isDocOnly ? 'NOT_RUN' : (record.biometric_match_status || (record.face_match_score >= 70 ? 'MATCH' : 'MISMATCH')),
        liveness_passed: isDocOnly ? null : (record.liveness_passed ?? null),
        engine: 'OpenCV-SpatialGradient-512D (Offline Fallback)',
        liveness_details: isDocOnly
          ? 'Biometric screening omitted in DOCUMENT ONLY mode'
          : record.liveness_passed === false
          ? 'Liveness verification failed'
          : record.liveness_passed === true
          ? 'Active 4-step challenge confirmed'
          : 'Liveness unverified',
        duplicate_identity_flag: false,
      },
      risk_assessment: {
        overall_risk_score: record.overall_risk_score || 0,
        risk_level: record.risk_level || (record.overall_risk_score >= 65 ? 'HIGH' : record.overall_risk_score >= 30 ? 'MEDIUM' : 'LOW'),
        recommendation: record.system_recommendation || (record.risk_level === 'LOW' ? 'APPROVE' : record.risk_level === 'MEDIUM' ? 'ESCALATE' : 'REJECT'),
        components: {
          validation: { score: ((record.overall_risk_score || 0) * 0.25).toFixed(1), max: 25, label: 'Validation & Reference' },
          forensics: { score: (isBioOnly ? 0 : (record.tampering_score || 0) * 0.4).toFixed(1), max: 40, label: 'Document Forensics' },
          face: { score: (isDocOnly ? 0 : ((100 - (record.face_match_score || 0))) * 0.35).toFixed(1), max: 35, label: 'Face Verification' },
        },
        flags: record.validation_flags_json || [],
      },
      raw_document_url: isBioOnly ? null : record.raw_document_image_path,
      raw_live_photo_url: isDocOnly ? null : record.raw_live_photo_path,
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
  const hasDoc = Boolean(screening.document_type && screening.document_type !== 'NOT_PROVIDED');
  const docType = hasDoc ? screening.document_type : 'NOT PROVIDED';
  const extractedName = hasDoc
    ? (ocr.name?.value || ocr.name || `${ocr.surname?.value || ''} ${ocr.given_names?.value || ''}`.trim() || 'TRAVELER')
    : (screening.reference_match?.reference_holder_name ? `${screening.reference_match.reference_holder_name} (Reference Match)` : 'NOT AVAILABLE');
  const extractedDocNum = hasDoc
    ? (ocr.passport_number?.value || ocr.aadhaar_number?.value || ocr.licence_number?.value || screening.document_number || '—')
    : 'NOT AVAILABLE';
  const risk = screening.risk_assessment || {};

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto min-w-0">
      {/* 1. Header Toolbar */}
      <PageHeader
        title={t('review.adjudication_workstation', 'Adjudication Workstation')}
        subtitle={`Case Record: ${screening.checkpoint_location || user?.checkpoint_location || 'Border Checkpoint'} · Active Officer: ${user?.badge_id || '—'}`}
        breadcrumbs={[
          <Link key="queue" to="/reviews" className="hover:text-ink transition-colors">
            {t('review.queue_title', 'Review Queue')}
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
                {t('review.back_to_queue', 'Back to Queue')}
              </Button>
            </Link>
            <Button
              variant="secondary"
              size="sm"
              icon={Printer}
              onClick={() => window.print()}
            >
              {t('review.export_report', 'Export Report')}
            </Button>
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

      {/* 2. Three-Column Adjudication Grid */}
      <div className="workstation-3col-grid grid grid-cols-1 lg:grid-cols-12 gap-5 mt-5 items-start">
        {/* COLUMN 1 (LEFT): PHYSICAL EVIDENCE & HEATMAP VIEWER */}
        <div className="workstation-evidence-col flex flex-col gap-4 min-w-0">
          <Panel
            title={t('review.ingested_artifact', 'Ingested Identity Artifact')}
            badge={<span className="font-mono-code text-[11px] uppercase text-ink-secondary">{docType}</span>}
          >
            <div className="bg-canvas border border-border rounded-sm p-2 flex items-center justify-center min-h-[260px] overflow-hidden">
              {hasDoc && screening.raw_document_url ? (
                <img
                  src={resolveAssetUrl(screening.raw_document_url)}
                  alt="Original Document"
                  className="max-h-72 max-w-full object-contain rounded-sm"
                />
              ) : (
                <div className="text-center p-6 text-ink-tertiary">
                  <FileText className="w-10 h-10 mx-auto opacity-30 mb-2" />
                  <div className="text-xs font-semibold text-ink-secondary uppercase tracking-wider">
                    Document Evidence: NOT PROVIDED
                  </div>
                  <div className="text-[11px] mt-1">
                    Screening executed with traveler biometric capture only.
                  </div>
                </div>
              )}
            </div>
          </Panel>

          {/* Forensic Heatmap Panel */}
          {hasDoc && screening.tampering?.heatmap_url && (
            <Panel
              title={t('review.forensic_heatmap', 'Forensic Splicing Heatmap')}
              badge={<span className="font-mono-code text-[11px] text-danger font-semibold">ELA / BOUNDARY</span>}
            >
              <div className="bg-canvas border border-border rounded-sm p-2 flex flex-col items-center gap-2">
                <img
                  src={resolveAssetUrl(screening.tampering.heatmap_url)}
                  alt="Tamper Heatmap"
                  className="max-h-56 max-w-full object-contain rounded-sm"
                />
                <div className="text-[11px] text-ink-tertiary text-center">
                  Gradient high-energy anomalies highlight spatial manipulation
                </div>
              </div>
            </Panel>
          )}
        </div>

        {/* COLUMN 2 (CENTER): DECLARED DATA & LIVE BIOMETRIC COMPARISON */}
        <div className="workstation-identity-col flex flex-col gap-4 min-w-0">
          {/* Declared Identity Card */}
          <Panel
            title={t('review.declared_attributes', 'Declared Identity Attributes')}
            badge={
              <span className="font-mono-code text-[11px] text-ink-secondary">
                {hasDoc ? 'SUBSTRATE EXTRACTION' : 'BIOMETRIC ONLY'}
              </span>
            }
          >
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  {t('screening.doc_number', 'Document Type')}
                </span>
                <strong className="text-ink font-semibold">{docType}</strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  {t('screening.doc_number', 'Document Number')}
                </span>
                <strong className="font-mono text-ink font-semibold">{extractedDocNum}</strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  {t('screening.holder_name', 'Declared Bearer')}
                </span>
                <strong className="text-ink font-semibold truncate block">{extractedName}</strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  {t('screening.dob', 'Date of Birth')}
                </span>
                <strong className="font-mono text-ink">
                  {hasDoc ? (ocr.date_of_birth?.value || ocr.date_of_birth || ocr.dob?.value || '—') : 'NOT AVAILABLE'}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  {t('screening.country', 'Nationality')}
                </span>
                <strong className="text-ink">
                  {hasDoc ? (ocr.nationality?.value || ocr.nationality || 'IND') : 'NOT AVAILABLE'}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  {t('screening.gender', 'Gender')}
                </span>
                <strong className="text-ink">
                  {hasDoc ? (ocr.gender?.value || ocr.gender || ocr.sex?.value || '—') : 'NOT AVAILABLE'}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  {t('screening.expiry_date', 'Expiry Date')}
                </span>
                <strong className="font-mono text-ink">
                  {hasDoc ? (ocr.expiry_date?.value || ocr.expiry_date || '—') : 'NOT AVAILABLE'}
                </strong>
              </div>

              <div>
                <span className="text-ink-tertiary text-[10px] uppercase block font-medium">
                  Issuing Authority
                </span>
                <strong className="text-ink text-[11px]">
                  {!hasDoc ? 'NOT APPLICABLE' : (docType === 'AADHAAR' ? 'Govt of India (UIDAI)' : docType === 'DRIVING_LICENCE' ? 'State Transport Authority' : 'Regional Passport Office')}
                </strong>
              </div>
            </div>
          </Panel>

          {/* Biometric Comparison Workspace */}
          <BiometricComparison
            docPhotoUrl={screening.face_verification?.doc_face_crop_url || screening.raw_document_url}
            livePhotoUrl={screening.raw_live_photo_url}
            similarityScore={screening.face_verification?.similarity_score}
            biometricMatchStatus={screening.face_verification?.match_status || screening.biometric_match_status}
            livenessPassed={screening.face_verification?.liveness_passed}
            engine={screening.face_verification?.engine}
            duplicateFlag={screening.face_verification?.duplicate_identity_flag}
            duplicateMatchedDoc={screening.face_verification?.duplicate_matched_doc}
            referenceMatchFlag={screening.face_verification?.reference_match_flag}
            referenceMatchDetails={screening.face_verification?.reference_match_details}
            screeningMode={screening.screening_mode || (hasDoc ? 'FULL' : 'BIOMETRIC_ONLY')}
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
              <span>{t('screening.decision_adjudication', 'Officer Determination')}</span>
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
                {t('review.remarks_label', 'Inspection Remarks / Rationale:')}
              </label>
              <textarea
                rows={3}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder={t('review.remarks_placeholder', 'Enter officer notes or justification for hold/escalation…')}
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
                  {t('review.clear_document', 'CLEAR DOCUMENT')}
                </Button>

                <Button
                  variant="warning"
                  size="md"
                  fullWidth
                  icon={AlertTriangle}
                  onClick={() => handleActionClick('REJECT')}
                  disabled={submitting}
                >
                  {t('review.hold_for_review', 'HOLD FOR REVIEW')}
                </Button>

                <Button
                  variant="danger"
                  size="md"
                  fullWidth
                  icon={ShieldAlert}
                  onClick={() => handleActionClick('ESCALATE')}
                  disabled={submitting}
                >
                  {t('review.escalate_supervisor', 'ESCALATE TO SUPERVISOR')}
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
                      <span>{copiedHash ? t('common.copied', 'Copied') : t('common.copy', 'Copy')}</span>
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
        title={t('review.confirm_title', 'Confirm Determination Commitment')}
        size="sm"
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowConfirmModal(false)}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant={pendingAction === 'APPROVE' ? 'success' : 'danger'}
              size="sm"
              loading={submitting}
              onClick={confirmAndSubmitDecision}
            >
              {t('common.confirm', 'Commit')} {pendingAction}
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
