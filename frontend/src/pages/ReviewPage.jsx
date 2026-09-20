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
  Sliders,
} from 'lucide-react';
import { submitDecision, getAuditLogs, getAuditLogById, resolveAssetUrl } from '../services/api';
import PageHeader from '../components/PageHeader';
import BiometricComparison from '../components/BiometricComparison';
import VerificationPipeline from '../components/VerificationPipeline';
import RiskGauge from '../components/RiskGauge';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import StatusBadge from '../components/ui/StatusBadge';
import StatusRow from '../components/ui/StatusRow';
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
  const hasLive = Boolean(screening.raw_live_photo_path || screening.live_face_image_path || screening.biometrics?.live_face_image_path);
  const docType = hasDoc ? screening.document_type : 'NOT PROVIDED';
  const extractedName = hasDoc
    ? (ocr.name?.value || ocr.name || `${ocr.surname?.value || ''} ${ocr.given_names?.value || ''}`.trim() || 'TRAVELER')
    : (screening.reference_match?.reference_holder_name ? `${screening.reference_match.reference_holder_name} (Reference Match)` : 'NOT AVAILABLE');
  const extractedDocNum = hasDoc
    ? (ocr.passport_number?.value || ocr.aadhaar_number?.value || ocr.licence_number?.value || screening.document_number || '—')
    : 'NOT AVAILABLE';
  const risk = screening.risk_assessment || {};

  const maskDocNumber = (num, type) => {
    if (!num || num === 'NOT_DETECTED' || num === 'NOT AVAILABLE' || num === '—') return num || '—';
    const clean = String(num).replace(/\s|-/g, '').toUpperCase();
    if (type === 'AADHAAR' || clean.length === 12) return `XXXX XXXX ${clean.slice(-4)}`;
    if (type === 'PASSPORT' || (clean.length === 8 && clean[0].match(/[A-Z]/))) return `${clean[0]}*****${clean.slice(-2)}`;
    if (clean.startsWith('DL') || clean.length >= 10) return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
    return clean.length > 4 ? `${clean.slice(0, 2)}****${clean.slice(-2)}` : '****';
  };

  return (
    <div className="px-4 sm:px-7 py-5 sm:py-6 pb-8 max-w-[1600px] mx-auto min-w-0">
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
        <div className="p-3 bg-danger/10 border border-danger/30 rounded-[4px] mb-4 flex items-start gap-2.5 text-danger text-xs">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div className="flex-1">
            <strong className="font-semibold">OPERATIONAL ALERT: </strong>
            <span>{error}</span>
          </div>
        </div>
      )}

      {/* 2. Full-Width Sequential Verification Pipeline */}
      <div className="cockpit-panel p-3 sm:p-4 flex flex-col gap-2 min-w-0 mt-4">
        <div className="flex items-center justify-between gap-2 border-b border-border pb-2 text-xs font-semibold uppercase tracking-[0.04em] text-ink">
          <div className="flex items-center gap-2">
            <Sliders className="w-3.5 h-3.5 text-accent dark:text-blue-400 shrink-0" />
            <span>01 Case Verification Pipeline</span>
          </div>
          <span className="text-[10px] font-mono text-ink-secondary">
            CASE RECORD AUDIT
          </span>
        </div>
        <VerificationPipeline
          screeningData={screening}
          timings={screening.module_timings}
        />
      </div>

      {/* 3. Operational Adjudication 2-Pane Split */}
      <div className="workstation-split mt-4">
        {/* PANE 1 (LEFT): PHYSICAL EVIDENCE & FORENSIC SPLICING HEATMAP */}
        <div className="flex flex-col gap-4 min-w-0">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
            <span>02 Ingested Identity Evidence</span>
            <span className="font-mono text-[10px] text-ink-tertiary uppercase">{docType}</span>
          </div>

          <Panel
            title={t('review.ingested_artifact', 'Ingested Identity Artifact')}
            badge={<span className="font-mono-code text-[11px] uppercase text-ink-secondary">{docType}</span>}
          >
            <div className="bg-canvas border border-border rounded-sm p-3 flex items-center justify-center min-h-[340px] sm:min-h-[420px] overflow-hidden relative">
              <div className="absolute top-2 left-2 w-3 h-3 border-t-2 border-l-2 border-white/20 pointer-events-none" />
              <div className="absolute top-2 right-2 w-3 h-3 border-t-2 border-r-2 border-white/20 pointer-events-none" />
              <div className="absolute bottom-2 left-2 w-3 h-3 border-b-2 border-l-2 border-white/20 pointer-events-none" />
              <div className="absolute bottom-2 right-2 w-3 h-3 border-b-2 border-r-2 border-white/20 pointer-events-none" />

              {hasDoc && screening.raw_document_url ? (
                <img
                  src={resolveAssetUrl(screening.raw_document_url)}
                  alt="Original Document"
                  className="max-h-[400px] max-w-full object-contain rounded-sm shadow-md"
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

          {/* Forensic Heatmap Panel if present */}
          {hasDoc && screening.tampering?.heatmap_url && (
            <Panel
              title={t('review.forensic_heatmap', 'Forensic Splicing Heatmap')}
              badge={<span className="font-mono-code text-[11px] text-danger font-semibold">ELA / BOUNDARY ANOMALY</span>}
            >
              <div className="bg-canvas border border-border rounded-sm p-3 flex flex-col items-center gap-2">
                <img
                  src={resolveAssetUrl(screening.tampering.heatmap_url)}
                  alt="Tamper Heatmap"
                  className="max-h-64 max-w-full object-contain rounded-sm"
                />
                <div className="text-[11px] text-ink-secondary text-center">
                  High-energy gradient anomalies identify localized spatial manipulation
                </div>
              </div>
            </Panel>
          )}

          {/* Substrate & Verification Rules Panel */}
          <div className="cockpit-panel p-3.5 flex flex-col gap-2.5">
            <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-ink-tertiary pb-1.5 border-b border-border flex items-center justify-between">
              <span>SUBSTRATE & REGISTRY AUDIT STATUS</span>
              <span className="text-accent dark:text-blue-400 font-sans font-semibold">RECORD FINDINGS</span>
            </div>
            <div className="flex flex-col divide-y divide-border/60 text-xs">
              <StatusRow
                label="OCR Extraction"
                status={hasDoc ? 'PASS' : 'SKIPPED'}
                secondaryText={hasDoc ? 'Substrate Fields Extracted' : 'Not Run (No Document)'}
              />
              <StatusRow
                label="Format & Checksum Rules"
                status={hasDoc ? (screening.validation_flags?.length > 0 ? 'REVIEW' : 'PASS') : 'SKIPPED'}
                secondaryText={hasDoc ? (screening.validation_flags?.length > 0 ? `${screening.validation_flags.length} Warnings Logged` : 'All Mathematical Checksums Valid') : 'Not Run (No Document)'}
              />
              <StatusRow
                label="Watchlist & Registry Check"
                status={screening.validation_flags?.some((f) => f.code?.includes('BLACKLIST')) ? 'FAIL' : 'PASS'}
                secondaryText={screening.validation_flags?.some((f) => f.code?.includes('BLACKLIST')) ? 'Active Lookout Alert' : 'No Lookout Matches'}
              />
            </div>

            {/* If passport: parsed MRZ */}
            {hasDoc && docType === 'PASSPORT' && (ocr.mrz_line1?.value || ocr.raw_mrz?.value) && (
              <div className="mt-1 p-2 bg-canvas border border-border rounded-[3px] font-mono-code text-[10.5px] text-green-400 dark:text-green-300 overflow-x-auto select-all">
                <div>{ocr.mrz_line1?.value || 'P<INDPASS<<PORT<<<<<<<<<<<<<<<<<<<<<<<<<<<<<'}</div>
                <div>{ocr.mrz_line2?.value || 'X1234567<1IND9001014M3001017<<<<<<<<<<<<<<<4'}</div>
              </div>
            )}
          </div>
        </div>

        {/* PANE 2 (RIGHT): DECLARED ATTRIBUTES & BIOMETRIC COMPARISON */}
        <div className="flex flex-col gap-4 min-w-0">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
            <span>03 Declared Identity & Biometrics</span>
            <span className="font-mono text-[10px] text-ink-tertiary">
              {hasLive ? 'DUAL-STREAM RECORD' : 'DOCUMENT RECORD'}
            </span>
          </div>

          {/* Declared Identity Record */}
          <div className="cockpit-panel p-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between pb-2.5 border-b border-border">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-tertiary">
                  {hasDoc ? 'Declared Identity Bearer' : 'Traveler Identity Status'}
                </span>
                <h2 className="text-lg font-bold text-ink tracking-tight mt-0.5">
                  {extractedName}
                </h2>
                <p className="text-[11px] text-ink-secondary">
                  {hasDoc
                    ? `${docType} · ${ocr.nationality?.value || ocr.nationality || 'IND'} (Republic of India)`
                    : 'Document: NOT PROVIDED · Traveler Biometric Screening Only'}
                </p>
              </div>
            </div>

            {/* Key-Value Fields Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                  {t('screening.doc_number', 'Document Type')}
                </span>
                <strong className="text-ink font-semibold mt-0.5 block">{docType}</strong>
              </div>

              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                  {t('screening.doc_number', 'Document Number')}
                </span>
                <strong className="font-mono-code text-ink font-semibold mt-0.5 block tabular-nums">
                  {maskDocNumber(extractedDocNum, docType)}
                </strong>
              </div>

              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                  {t('screening.dob', 'Date of Birth')}
                </span>
                <strong className="font-mono-code text-ink font-semibold mt-0.5 block tabular-nums">
                  {hasDoc ? (ocr.date_of_birth?.value || ocr.date_of_birth || ocr.dob?.value || 'NOT DETECTED') : 'NOT AVAILABLE'}
                </strong>
              </div>

              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                  {t('screening.country', 'Nationality')}
                </span>
                <strong className="text-ink font-semibold mt-0.5 block">
                  {hasDoc ? (ocr.nationality?.value || ocr.nationality || 'IND') : 'NOT AVAILABLE'}
                </strong>
              </div>

              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                  {t('screening.gender', 'Gender')}
                </span>
                <strong className="text-ink font-semibold mt-0.5 block">
                  {hasDoc ? (ocr.gender?.value || ocr.gender || ocr.sex?.value || 'NOT DETECTED') : 'NOT AVAILABLE'}
                </strong>
              </div>

              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                  {t('screening.expiry_date', 'Expiry Date')}
                </span>
                <strong className="font-mono-code text-ink font-semibold mt-0.5 block tabular-nums">
                  {hasDoc ? (ocr.expiry_date?.value || ocr.expiry_date || 'NOT DETECTED') : 'NOT AVAILABLE'}
                </strong>
              </div>

              <div className="col-span-2 sm:col-span-3 pt-1 border-t border-border">
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                  Issuing Authority
                </span>
                <strong className="text-ink text-[11px] mt-0.5 block truncate">
                  {!hasDoc
                    ? 'NOT APPLICABLE'
                    : docType === 'AADHAAR'
                    ? 'Govt of India (UIDAI)'
                    : docType === 'DRIVING_LICENCE'
                    ? 'State Transport Authority'
                    : 'Regional Passport Office'}
                </strong>
              </div>
            </div>
          </div>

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
        </div>
      </div>

      {/* 4. Full-Width Risk Assessment & Attribution */}
      <div className="flex flex-col gap-2 min-w-0 mt-4">
        <div className="flex items-center justify-between text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
          <span>04 Case Risk Assessment & Attribution</span>
          <span className="font-mono text-[10px] text-ink-tertiary">WEIGHTED SCORE</span>
        </div>
        <RiskGauge
          score={risk.overall_risk_score}
          level={risk.risk_level}
          components={risk.components}
          flags={screening.validation_flags}
        />
      </div>

      {/* 5. Full-Width Officer Adjudication Action Station */}
      <div className="cockpit-panel p-4 sm:p-5 flex flex-col gap-4 min-w-0 mt-4 border-t-2 border-t-accent">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
          <div>
            <h3 className="text-xs font-bold uppercase tracking-[0.04em] text-ink">
              05 Case Adjudication & Determination Commitment
            </h3>
            <div className="text-[10px] font-mono font-bold text-accent dark:text-blue-400 uppercase tracking-wider mt-0.5">
              DECISION SUPPORT SYSTEM · FINAL ADJUDICATION BY AUTHORIZED OFFICER
            </div>
          </div>
          {decisionSubmitted ? (
            <StatusBadge
              status={`COMMITTED: ${decisionSubmitted}`}
              type={decisionSubmitted === 'APPROVE' ? 'success' : 'danger'}
              size="compact"
            />
          ) : (
            <div className="text-[11px] text-ink-secondary">
              Status: <strong className="text-amber-600 dark:text-amber-400">AWAITING ADJUDICATION</strong>
            </div>
          )}
        </div>

        {/* Notes Textarea */}
        <div>
          <label className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.03em] mb-1">
            {t('review.remarks_label', 'Inspection Remarks / Rationale:')}
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={t('review.remarks_placeholder', 'Enter officer notes or justification for hold/escalation…')}
            disabled={!!decisionSubmitted}
            className="w-full p-2.5 text-xs bg-surface-alt/40 border border-border rounded-[3px] outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:bg-surface-alt disabled:text-ink-secondary leading-relaxed resize-y font-sans"
          />
        </div>

        {/* 3 Action Buttons */}
        {!decisionSubmitted ? (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <Button
              variant="primary"
              size="large"
              disabled={submitting}
              onClick={() => handleActionClick('APPROVE')}
              icon={CheckCircle2}
              className="w-full bg-success hover:bg-success/90 text-white rounded-[3px] font-semibold py-3 text-xs tracking-wider justify-center"
            >
              {t('review.clear_document', 'CLEAR DOCUMENT')}
            </Button>

            <Button
              variant="secondary"
              size="large"
              disabled={submitting}
              onClick={() => handleActionClick('REJECT')}
              icon={AlertTriangle}
              className="w-full text-warning border-warning/40 hover:bg-warning-subtle rounded-[3px] font-semibold py-3 text-xs tracking-wider justify-center"
            >
              {t('review.hold_for_review', 'HOLD FOR SECONDARY REVIEW')}
            </Button>

            <Button
              variant="outline-danger"
              size="large"
              disabled={submitting}
              onClick={() => handleActionClick('ESCALATE')}
              icon={ShieldAlert}
              className="w-full text-danger border-danger/40 hover:bg-danger-subtle rounded-[3px] font-semibold py-3 text-xs tracking-wider justify-center"
            >
              {t('review.escalate_supervisor', 'ESCALATE TO SUPERVISOR')}
            </Button>
          </div>
        ) : (
          <div className="p-3 bg-success-subtle border border-success/30 rounded-[3px] text-xs text-success flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <div>
              <strong>Determination Cryptographically Chained to Immutable Ledger</strong>
              <span className="block text-[11px] text-ink-secondary mt-0.5">
                Committed Status: <strong>{decisionSubmitted}</strong>
              </span>
            </div>
          </div>
        )}

        {/* Cryptographic Hash Lineage */}
        <div className="pt-2 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 min-w-0">
            <Lock className="w-3.5 h-3.5 text-success shrink-0" />
            <span className="text-[11px] font-mono font-semibold text-ink-secondary uppercase tracking-[0.03em] shrink-0">
              SHA-256 RECORD HASH:
            </span>
            <span className="font-mono-code text-[10.5px] text-ink bg-surface-alt px-2 py-0.5 rounded-[3px] border border-border truncate select-all">
              {confirmedHash || screening.record_hash || 'PENDING COMMIT'}
            </span>
          </div>

          {(confirmedHash || screening.record_hash) && (
            <button
              onClick={() => copyHashToClipboard(confirmedHash || screening.record_hash)}
              className="text-[11px] text-accent hover:underline flex items-center gap-1 cursor-pointer font-mono shrink-0 self-end sm:self-auto"
            >
              {copiedHash ? <Check className="w-3.5 h-3.5 text-success" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedHash ? t('common.copied', 'Hash Copied') : t('common.copy', 'Copy Hash')}</span>
            </button>
          )}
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
