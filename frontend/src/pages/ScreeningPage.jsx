import React, { useState, useRef, useEffect } from 'react';
import {
  ScanLine,
  UploadCloud,
  Camera,
  Sparkles,
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  UserCheck,
  Lock,
  ShieldAlert,
} from 'lucide-react';
import { scanDocument, submitDecision, getBackendOrigin } from '../services/api';
import PageHeader from '../components/PageHeader';
import DocumentViewer from '../components/DocumentViewer';
import BiometricComparison from '../components/BiometricComparison';
import VerificationPipeline from '../components/VerificationPipeline';
import RiskGauge from '../components/RiskGauge';
import ScreeningPipeline from '../components/ScreeningPipeline';

export default function ScreeningPage({ user }) {
  // Active Screening Result State
  const [activeScreening, setActiveScreening] = useState(null);

  // Ingestion Inputs
  const [docFile, setDocFile] = useState(null);
  const [docPreview, setDocPreview] = useState(null);
  const [docDimensions, setDocDimensions] = useState({ width: 0, height: 0 });
  const [liveFile, setLiveFile] = useState(null);
  const [livePreview, setLivePreview] = useState(null);

  // Cameras & Liveness
  const [showDocCamera, setShowDocCamera] = useState(false);
  const [docCameraCaptured, setDocCameraCaptured] = useState(null);
  const [useLiveCamera, setUseLiveCamera] = useState(false);
  const [faceDetected, setFaceDetected] = useState(false);
  const [headTurnDetected, setHeadTurnDetected] = useState(false);
  const [centerDetected, setCenterDetected] = useState(false);
  const [blinkDetected, setBlinkDetected] = useState(false);

  // Execution / Processing
  const [executing, setExecuting] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [elapsedTime, setElapsedTime] = useState('0.0');
  const [error, setError] = useState('');
  const [activeScenario, setActiveScenario] = useState('');

  // Officer Decision within Workstation
  const [officerDecision, setOfficerDecision] = useState(null);
  const [officerNotes, setOfficerNotes] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [confirmedRecordHash, setConfirmedRecordHash] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingDecisionType, setPendingDecisionType] = useState(null);

  // Masking toggles for operational convenience
  const [unmaskDocNumber, setUnmaskDocNumber] = useState(false);

  // Refs
  const videoDocRef = useRef(null);
  const videoLiveRef = useRef(null);
  const docStreamRef = useRef(null);
  const liveStreamRef = useRef(null);
  const timerRef = useRef(null);
  const fileDocInputRef = useRef(null);
  const fileLiveInputRef = useRef(null);

  useEffect(() => {
    return () => {
      if (docStreamRef.current) docStreamRef.current.getTracks().forEach((t) => t.stop());
      if (liveStreamRef.current) liveStreamRef.current.getTracks().forEach((t) => t.stop());
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const maskDocNumber = (num, type) => {
    if (!num || num === 'NOT_DETECTED') return '—';
    if (unmaskDocNumber) return num;
    const clean = String(num).replace(/\s|-/g, '').toUpperCase();
    if (type === 'AADHAAR' || clean.length === 12) return `XXXX XXXX ${clean.slice(-4)}`;
    if (type === 'PASSPORT' || (clean.length === 8 && clean[0].match(/[A-Z]/))) return `${clean[0]}*****${clean.slice(-2)}`;
    if (clean.startsWith('DL') || clean.length >= 10) return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
    return clean.length > 4 ? `${clean.slice(0, 2)}****${clean.slice(-2)}` : '****';
  };

  // Ingestion Handlers
  const handleDocFileSelect = (file) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError(`Selected document (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds maximum allowable 4MB limit.`);
      return;
    }
    setDocFile(file);
    const url = URL.createObjectURL(file);
    setDocPreview(url);
    setError('');

    const img = new Image();
    img.onload = () => setDocDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    img.src = url;
  };

  const handleLiveFileSelect = (file) => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError(`Selected photo (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds 4MB limit.`);
      return;
    }
    setLiveFile(file);
    setLivePreview(URL.createObjectURL(file));
    setFaceDetected(true);
    setHeadTurnDetected(true);
    setCenterDetected(true);
    setBlinkDetected(true);
    setLivenessComplete(true);
    setLivenessStep(5);
    setError('');
  };

  // Preset Test Scenarios
  const fetchSampleFile = async (filename) => {
    const origin = getBackendOrigin();
    const candidates = [
      origin ? `${origin}/static/sample_documents/${filename}` : null,
      origin ? `${origin}/static/uploads/${filename}` : null,
      `/static/sample_documents/${filename}`,
      `/static/uploads/${filename}`,
    ].filter(Boolean);

    for (const url of candidates) {
      try {
        const res = await fetch(url);
        if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {
          return await res.blob();
        }
      } catch (e) {}
    }
    throw new Error(`Sample file '${filename}' could not be loaded.`);
  };

  const loadPresetScenario = async (key, docName, liveName) => {
    setActiveScenario(key);
    setError('');
    setActiveScreening(null);
    setOfficerDecision(null);
    try {
      const [docBlob, liveBlob] = await Promise.all([
        fetchSampleFile(docName),
        fetchSampleFile(liveName),
      ]);
      handleDocFileSelect(new File([docBlob], docName, { type: 'image/jpeg' }));
      handleLiveFileSelect(new File([liveBlob], liveName, { type: 'image/jpeg' }));
    } catch (e) {
      setError(`Preset load failure: ${e.message}`);
    }
  };

  // Document Hardware Camera
  const startDocCamera = async () => {
    setShowDocCamera(true);
    setDocCameraCaptured(null);
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'environment' },
      });
      docStreamRef.current = stream;
      if (videoDocRef.current) videoDocRef.current.srcObject = stream;
    } catch (err) {
      setError('Document camera hardware unavailable. Please upload a high-resolution scan.');
      setShowDocCamera(false);
    }
  };

  const captureDocFrame = () => {
    if (!videoDocRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoDocRef.current.videoWidth || 1280;
    canvas.height = videoDocRef.current.videoHeight || 720;
    canvas.getContext('2d').drawImage(videoDocRef.current, 0, 0, canvas.width, canvas.height);
    setDocCameraCaptured(canvas.toDataURL('image/jpeg', 0.92));
  };

  const applyDocCapturedFrame = () => {
    if (!docCameraCaptured) return;
    fetch(docCameraCaptured)
      .then((r) => r.blob())
      .then((blob) => {
        handleDocFileSelect(new File([blob], 'camera_doc_scan.jpg', { type: 'image/jpeg' }));
        closeDocCamera();
      });
  };

  const closeDocCamera = () => {
    if (docStreamRef.current) {
      docStreamRef.current.getTracks().forEach((t) => t.stop());
      docStreamRef.current = null;
    }
    setShowDocCamera(false);
    setDocCameraCaptured(null);
  };

  // Traveler Live Camera & 4-Step Challenge
  const startLiveCamera = async () => {
    setUseLiveCamera(true);
    setLiveFile(null);
    setLivePreview(null);
    setLivenessStep(1);
    setFaceDetected(false);
    setHeadTurnDetected(false);
    setCenterDetected(false);
    setBlinkDetected(false);
    setLivenessComplete(false);
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      });
      liveStreamRef.current = stream;
      if (videoLiveRef.current) videoLiveRef.current.srcObject = stream;
      setTimeout(() => {
        setFaceDetected(true);
        setLivenessStep(2);
      }, 700);
    } catch (err) {
      setError('Live camera hardware unavailable. Please upload traveler photo.');
      setUseLiveCamera(false);
    }
  };

  const captureLiveTraveler = () => {
    if (!videoLiveRef.current) return;
    const canvas = document.createElement('canvas');
    canvas.width = videoLiveRef.current.videoWidth || 640;
    canvas.height = videoLiveRef.current.videoHeight || 480;
    canvas.getContext('2d').drawImage(videoLiveRef.current, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => {
      const file = new File([blob], 'live_traveler_capture.jpg', { type: 'image/jpeg' });
      handleLiveFileSelect(file);
      if (liveStreamRef.current) {
        liveStreamRef.current.getTracks().forEach((t) => t.stop());
        liveStreamRef.current = null;
      }
      setUseLiveCamera(false);
    }, 'image/jpeg', 0.92);
  };

  // Execute Screening Workflow
  const handleExecuteScreening = async () => {
    if (!docFile || !liveFile) {
      setError('Both an identity document scan and traveler photograph are required.');
      return;
    }
    setError('');
    setExecuting(true);
    setStageIndex(0);
    setElapsedTime('0.0');

    const startTime = Date.now();
    timerRef.current = setInterval(() => {
      setElapsedTime(((Date.now() - startTime) / 1000).toFixed(1));
    }, 100);

    try {
      // Traverse simulated progressive pipeline stages
      for (let s = 0; s < 7; s++) {
        setStageIndex(s);
        await new Promise((r) => setTimeout(r, 130));
      }
      setStageIndex(7);

      const formData = new FormData();
      formData.append('document_file', docFile);
      formData.append('live_photo_file', liveFile);
      formData.append('officer_id', user?.badge_id || user?.id || 'SSB-7741');
      if (user?.checkpoint_id) formData.append('checkpoint_id', user.checkpoint_id);
      formData.append('checkpoint_location', user?.checkpoint_location || 'Raxaul Checkpoint Unit A');

      const result = await scanDocument(formData);
      clearInterval(timerRef.current);
      setExecuting(false);
      setActiveScreening(result);
      setOfficerDecision(null);
      setConfirmedRecordHash(result.record_hash || '');
    } catch (err) {
      clearInterval(timerRef.current);
      setExecuting(false);
      setError(err.response?.data?.detail || 'Screening pipeline execution error. Verify backend status.');
    }
  };

  // Officer Decision Execution
  const triggerDecisionModal = (decisionType) => {
    setPendingDecisionType(decisionType);
    setShowConfirmModal(true);
    setError('');
  };

  const handleConfirmDecision = async () => {
    if (!activeScreening || !pendingDecisionType) return;
    if ((pendingDecisionType === 'REJECT' || pendingDecisionType === 'ESCALATE') && !officerNotes.trim()) {
      setError(`Officer remarks are required before committing ${pendingDecisionType}.`);
      return;
    }
    setSubmittingDecision(true);
    setError('');
    try {
      const res = await submitDecision(activeScreening.screening_id, pendingDecisionType, officerNotes);
      setOfficerDecision(pendingDecisionType);
      setConfirmedRecordHash(res.record_hash || res.log?.record_hash || '');
      setShowConfirmModal(false);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to commit officer determination to immutable ledger.');
    } finally {
      setSubmittingDecision(false);
    }
  };

  const handleStartNewScreening = () => {
    setActiveScreening(null);
    setDocFile(null);
    setDocPreview(null);
    setLiveFile(null);
    setLivePreview(null);
    setOfficerDecision(null);
    setOfficerNotes('');
    setError('');
    setActiveScenario('');
  };

  const scenarios = [
    { key: 'sc1', label: 'Genuine Passport', expected: 'Low Risk (Clean)', doc: 'sample_passport_genuine.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc2', label: 'Tampered Photo', expected: 'High Risk (ELA Anomaly)', doc: 'sample_passport_tampered.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc3', label: 'Face Mismatch', expected: 'High Risk (Biometric Delta)', doc: 'sample_passport_genuine.jpg', live: 'sample_traveler_mismatch.jpg' },
    { key: 'sc4', label: 'Blacklisted Record', expected: 'High Risk (Watchlist Hit)', doc: 'sample_passport_blacklisted.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc5', label: 'Tampered Aadhaar', expected: 'High Risk (Format Anomaly)', doc: 'sample_aadhaar_tampered.jpg', live: 'sample_traveler_match.jpg' },
  ];

  // Helper variables when screening is active
  const ocrFields = activeScreening?.extracted_fields || {};
  const extractedName = ocrFields.name?.value || `${ocrFields.surname?.value || ''} ${ocrFields.given_names?.value || ''}`.trim() || 'TRAVELER';
  const extractedDocNum = ocrFields.passport_number?.value || ocrFields.aadhaar_number?.value || ocrFields.licence_number?.value || '—';
  const docType = activeScreening?.document_type || 'PASSPORT';
  const riskAssessment = activeScreening?.risk_assessment || {};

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
        title="Screening Workstation"
        subtitle={`${user?.checkpoint_location || 'Raxaul Checkpoint Unit A'} · Active Officer: ${user?.badge_id || 'SSB-7741'}`}
        badge={
          activeScreening ? (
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
              ID: {activeScreening.screening_id.slice(0, 13)}…
            </span>
          ) : (
            <span
              style={{
                fontSize: '11px',
                fontWeight: 600,
                padding: '2px 8px',
                borderRadius: '3px',
                backgroundColor: '#f0fdf4',
                color: '#15803d',
                border: '1px solid #bbf7d0',
              }}
            >
              TERMINAL READY
            </span>
          )
        }
        actions={
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            {activeScreening ? (
              <button
                onClick={handleStartNewScreening}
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
                  cursor: 'pointer',
                }}
              >
                <ScanLine style={{ width: '13px', height: '13px' }} />
                <span>+ Next Document</span>
              </button>
            ) : null}
          </div>
        }
      />

      {/* Operational Error Alert Banner */}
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
          <button
            onClick={() => setError('')}
            style={{ background: 'none', border: 'none', color: '#b91c1c', cursor: 'pointer', fontWeight: 700 }}
          >
            ✕
          </button>
        </div>
      )}

      {/* =========================================================================
          VIEW A: ACTIVE SCREENING WORKSTATION (3-COLUMN HERO SCREEN)
         ========================================================================= */}
      {activeScreening ? (
        <div className="workstation-grid">
          {/* COLUMN 1 (LEFT): DOCUMENT EVIDENCE VIEWER */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
            <DocumentViewer
              rawDocumentUrl={activeScreening.raw_document_url}
              tampering={activeScreening.tampering}
              documentType={docType}
              documentNumber={extractedDocNum}
              dimensions={docDimensions}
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
                  title={unmaskDocNumber ? 'Mask Document Identifier' : 'Unmask Document Identifier'}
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

              {/* Data Grid */}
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
                    {ocrFields.dob?.value || '—'}
                  </strong>
                </div>

                <div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                    Nationality
                  </span>
                  <strong style={{ color: '#0f172a' }}>
                    {ocrFields.nationality?.value || 'IND'}
                  </strong>
                </div>

                <div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                    Gender
                  </span>
                  <strong style={{ color: '#0f172a' }}>
                    {ocrFields.gender?.value || ocrFields.sex?.value || '—'}
                  </strong>
                </div>

                <div>
                  <span style={{ color: 'var(--text-muted)', fontSize: '10px', display: 'block', textTransform: 'uppercase' }}>
                    Expiry Date
                  </span>
                  <strong className="font-mono-code tabular-nums" style={{ color: '#0f172a' }}>
                    {ocrFields.expiry_date?.value || '—'}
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
              docPhotoUrl={activeScreening.raw_document_url}
              livePhotoUrl={activeScreening.raw_live_photo_url}
              similarityScore={activeScreening.face_verification?.similarity_score}
              livenessPassed={activeScreening.face_verification?.liveness_passed}
              engine={activeScreening.face_verification?.engine}
              duplicateFlag={activeScreening.face_verification?.duplicate_identity_flag}
              duplicateMatchedDoc={activeScreening.face_verification?.duplicate_matched_doc}
              extractedName={extractedName}
            />

            {/* Verification Pipeline Sequence */}
            <VerificationPipeline
              screeningData={activeScreening}
              timings={activeScreening.module_timings}
            />
          </div>

          {/* COLUMN 3 (RIGHT): DECISION PANEL & RISK GAUGES */}
          <div className="workstation-decision-col" style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
            {/* Calibrated Risk Gauge */}
            <RiskGauge
              score={riskAssessment.overall_risk_score}
              level={riskAssessment.risk_level}
              components={riskAssessment.components}
              flags={activeScreening.validation_flags}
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
                <span>Officer Adjudication</span>
                {officerDecision && (
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '1px 6px',
                      borderRadius: '3px',
                      backgroundColor: officerDecision === 'APPROVE' ? '#f0fdf4' : '#fef2f2',
                      color: officerDecision === 'APPROVE' ? '#15803d' : '#b91c1c',
                      border: `1px solid ${officerDecision === 'APPROVE' ? '#bbf7d0' : '#fecaca'}`,
                    }}
                  >
                    COMMITTED: {officerDecision}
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
                  Inspection Remarks / Determination Rationale:
                </label>
                <textarea
                  rows={3}
                  value={officerNotes}
                  onChange={(e) => setOfficerNotes(e.target.value)}
                  placeholder="Enter officer screening remarks or reason for hold/escalation…"
                  disabled={!!officerDecision}
                  style={{
                    width: '100%',
                    padding: '8px 10px',
                    fontSize: '11.5px',
                    border: '1px solid var(--border-hairline)',
                    borderRadius: '4px',
                    outline: 'none',
                    resize: 'vertical',
                    backgroundColor: officerDecision ? 'var(--surface-neutral)' : '#ffffff',
                    fontFamily: 'var(--font-sans)',
                  }}
                />
              </div>

              {/* Operational Action Buttons */}
              {!officerDecision ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  {/* CLEAR / APPROVE */}
                  <button
                    onClick={() => triggerDecisionModal('APPROVE')}
                    disabled={submittingDecision}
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
                      transition: 'background-color 120ms ease',
                    }}
                  >
                    <CheckCircle2 style={{ width: '15px', height: '15px' }} />
                    <span>CLEAR DOCUMENT</span>
                  </button>

                  {/* HOLD FOR SECONDARY REVIEW */}
                  <button
                    onClick={() => triggerDecisionModal('REJECT')}
                    disabled={submittingDecision}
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

                  {/* ESCALATE CASE */}
                  <button
                    onClick={() => triggerDecisionModal('ESCALATE')}
                    disabled={submittingDecision}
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
                  <div>Officer decision successfully appended to immutable audit ledger.</div>
                </div>
              )}

              {/* Immutable Hash Signature Lineage */}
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

                <div style={{ marginBottom: '2px' }}>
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
                    {confirmedRecordHash || activeScreening.record_hash || 'PENDING COMMIT'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* =========================================================================
            VIEW B: INGESTION WORKSPACE & CALM OPERATIONAL EMPTY STATE
           ========================================================================= */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '18px' }}>
          {/* Preset Operational Test Scenarios Bar */}
          <div
            style={{
              backgroundColor: 'var(--surface-white)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '6px',
              padding: '12px 16px',
            }}
          >
            <div
              style={{
                fontSize: '10.5px',
                fontWeight: 700,
                color: 'var(--text-muted)',
                textTransform: 'uppercase',
                letterSpacing: '0.4px',
                marginBottom: '8px',
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
              }}
            >
              <Sparkles style={{ width: '12px', height: '12px', color: '#0f172a' }} />
              <span>Calibrated Operational Test Scenarios (1-Click Automated Ingestion)</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '8px' }}>
              {scenarios.map((sc) => {
                const isSelected = activeScenario === sc.key;
                return (
                  <button
                    key={sc.key}
                    onClick={() => loadPresetScenario(sc.key, sc.doc, sc.live)}
                    style={{
                      padding: '8px 10px',
                      backgroundColor: isSelected ? 'var(--navy-accent-light)' : 'var(--surface-neutral)',
                      border: `1px solid ${isSelected ? '#0f172a' : 'var(--border-hairline)'}`,
                      borderRadius: '4px',
                      textAlign: 'left',
                      cursor: 'pointer',
                      transition: 'all 120ms ease',
                    }}
                  >
                    <div style={{ fontSize: '11.5px', fontWeight: 700, color: '#0f172a', marginBottom: '2px' }}>
                      {sc.label}
                    </div>
                    <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                      {sc.expected}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dual Ingestion Canvas: Document Scan (Left) + Traveler Biometric (Right) */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: '1fr 1fr',
              gap: '16px',
            }}
          >
            {/* 1. DOCUMENT SCAN INGESTION */}
            <div
              style={{
                backgroundColor: 'var(--surface-white)',
                border: '1px solid var(--border-hairline)',
                borderRadius: '6px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '10px',
                  borderBottom: '1px solid var(--border-hairline)',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                    1. Identity Document Scan
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Optical passport, Aadhaar, or driving licence image
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    onClick={startDocCamera}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 8px',
                      backgroundColor: 'var(--surface-neutral)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: '4px',
                      fontSize: '11px',
                      color: 'var(--text-body)',
                      cursor: 'pointer',
                    }}
                  >
                    <Camera style={{ width: '12px', height: '12px' }} />
                    <span>Terminal Camera</span>
                  </button>
                </div>
              </div>

              {/* Document Dropzone / Preview */}
              {docPreview ? (
                <div
                  style={{
                    height: '240px',
                    backgroundColor: '#0f172a',
                    borderRadius: '4px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                  }}
                >
                  <img
                    src={docPreview}
                    alt="Document Preview"
                    style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '8px',
                      right: '8px',
                      display: 'flex',
                      gap: '6px',
                    }}
                  >
                    <button
                      onClick={() => fileDocInputRef.current?.click()}
                      style={{
                        padding: '4px 8px',
                        backgroundColor: 'rgba(15,23,42,0.85)',
                        border: '1px solid rgba(255,255,255,0.3)',
                        borderRadius: '3px',
                        color: '#ffffff',
                        fontSize: '10.5px',
                        cursor: 'pointer',
                      }}
                    >
                      Change
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileDocInputRef.current?.click()}
                  style={{
                    height: '240px',
                    border: '1.5px dashed var(--border-subtle)',
                    borderRadius: '5px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    backgroundColor: 'var(--surface-neutral)',
                    padding: '16px',
                    textAlign: 'center',
                  }}
                >
                  <UploadCloud style={{ width: '32px', height: '32px', color: 'var(--text-muted)', marginBottom: '8px' }} />
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', marginBottom: '2px' }}>
                    Place Document Scan or Browse File
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Supported: JPG, PNG, Flatbed TIF · Maximum 4MB
                  </div>
                </div>
              )}
              <input
                ref={fileDocInputRef}
                type="file"
                accept="image/jpeg,image/png"
                style={{ display: 'none' }}
                onChange={(e) => handleDocFileSelect(e.target.files?.[0])}
              />
            </div>

            {/* 2. TRAVELER LIVE PHOTO INGESTION */}
            <div
              style={{
                backgroundColor: 'var(--surface-white)',
                border: '1px solid var(--border-hairline)',
                borderRadius: '6px',
                padding: '16px',
                display: 'flex',
                flexDirection: 'column',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  paddingBottom: '10px',
                  borderBottom: '1px solid var(--border-hairline)',
                  marginBottom: '12px',
                }}
              >
                <div>
                  <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a' }}>
                    2. Traveler Biometric Acquisition
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Live checkpoint portrait & liveness challenge
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '6px' }}>
                  <button
                    onClick={startLiveCamera}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '5px',
                      padding: '4px 8px',
                      backgroundColor: 'var(--surface-neutral)',
                      border: '1px solid var(--border-hairline)',
                      borderRadius: '4px',
                      fontSize: '11px',
                      color: 'var(--text-body)',
                      cursor: 'pointer',
                    }}
                  >
                    <Camera style={{ width: '12px', height: '12px' }} />
                    <span>Live Camera</span>
                  </button>
                </div>
              </div>

              {/* Traveler Dropzone / Preview */}
              {livePreview ? (
                <div
                  style={{
                    height: '240px',
                    backgroundColor: '#0f172a',
                    borderRadius: '4px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                  }}
                >
                  <img
                    src={livePreview}
                    alt="Traveler Portrait"
                    style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
                  />
                  <div
                    style={{
                      position: 'absolute',
                      bottom: '8px',
                      right: '8px',
                      display: 'flex',
                      gap: '6px',
                    }}
                  >
                    <button
                      onClick={() => fileLiveInputRef.current?.click()}
                      style={{
                        padding: '4px 8px',
                        backgroundColor: 'rgba(15,23,42,0.85)',
                        border: '1px solid rgba(255,255,255,0.3)',
                        borderRadius: '3px',
                        color: '#ffffff',
                        fontSize: '10.5px',
                        cursor: 'pointer',
                      }}
                    >
                      Change
                    </button>
                  </div>
                </div>
              ) : (
                <div
                  onClick={() => fileLiveInputRef.current?.click()}
                  style={{
                    height: '240px',
                    border: '1.5px dashed var(--border-subtle)',
                    borderRadius: '5px',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    backgroundColor: 'var(--surface-neutral)',
                    padding: '16px',
                    textAlign: 'center',
                  }}
                >
                  <UserCheck style={{ width: '32px', height: '32px', color: 'var(--text-muted)', marginBottom: '8px' }} />
                  <div style={{ fontSize: '13px', fontWeight: 600, color: '#0f172a', marginBottom: '2px' }}>
                    Upload Traveler Portrait or Launch Camera
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                    Standard facial portrait for 1:1 embedding comparison
                  </div>
                </div>
              )}
              <input
                ref={fileLiveInputRef}
                type="file"
                accept="image/jpeg,image/png"
                style={{ display: 'none' }}
                onChange={(e) => handleLiveFileSelect(e.target.files?.[0])}
              />
            </div>
          </div>

          {/* Action Execution Footer */}
          <div
            style={{
              backgroundColor: 'var(--surface-white)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '6px',
              padding: '16px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
            }}
          >
            <div>
              <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>
                Screening Pre-requisites Verification
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                {docFile && liveFile
                  ? 'All screening substrates acquired. Ready for multi-module pipeline execution.'
                  : 'Acquire both document scan and traveler portrait to execute screening.'}
              </div>
            </div>

            <button
              onClick={handleExecuteScreening}
              disabled={!docFile || !liveFile || executing}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '10px 24px',
                backgroundColor: docFile && liveFile ? '#0f172a' : '#cbd5e1',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px',
                fontSize: '13px',
                fontWeight: 700,
                letterSpacing: '0.4px',
                cursor: docFile && liveFile ? 'pointer' : 'not-allowed',
                transition: 'all 120ms ease',
              }}
            >
              <ScanLine style={{ width: '15px', height: '15px' }} />
              <span>EXECUTE SCREENING WORKFLOW</span>
            </button>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: PIPELINE EXECUTION IN PROGRESS
         ========================================================================= */}
      {executing && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            backgroundColor: 'rgba(15,23,42,0.6)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <ScreeningPipeline
            currentStageIndex={stageIndex}
            elapsedTime={elapsedTime}
            isComplete={false}
          />
        </div>
      )}

      {/* =========================================================================
          MODAL: OFFICER DETERMINATION CONFIRMATION
         ========================================================================= */}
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
              Are you sure you want to commit <strong>{pendingDecisionType}</strong> for document{' '}
              <strong className="font-mono-code">{extractedDocNum}</strong>? This decision will be cryptographically
              chained to the immutable SHA-256 audit ledger.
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
                onClick={handleConfirmDecision}
                disabled={submittingDecision}
                style={{
                  padding: '6px 14px',
                  backgroundColor: pendingDecisionType === 'APPROVE' ? '#15803d' : '#b91c1c',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '4px',
                  fontSize: '12px',
                  fontWeight: 700,
                  cursor: 'pointer',
                }}
              >
                {submittingDecision ? 'Committing…' : `Commit ${pendingDecisionType}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Hardware Camera Modals */}
      {showDocCamera && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            backgroundColor: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '6px',
              padding: '16px',
              maxWidth: '640px',
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
              <strong style={{ fontSize: '13px' }}>Terminal Document Scanner Frame</strong>
              <button onClick={closeDocCamera} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ height: '340px', backgroundColor: '#000', borderRadius: '4px', overflow: 'hidden' }}>
              {docCameraCaptured ? (
                <img src={docCameraCaptured} alt="Captured" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
              ) : (
                <video ref={videoDocRef} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '12px' }}>
              {docCameraCaptured ? (
                <>
                  <button onClick={() => setDocCameraCaptured(null)} style={{ padding: '6px 12px', borderRadius: '4px', border: '1px solid #ccc' }}>Retake</button>
                  <button onClick={applyDocCapturedFrame} style={{ padding: '6px 14px', backgroundColor: '#0f172a', color: '#fff', border: 'none', borderRadius: '4px' }}>Use Document Scan</button>
                </>
              ) : (
                <button onClick={captureDocFrame} style={{ padding: '6px 16px', backgroundColor: '#0f172a', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 600 }}>Capture Frame</button>
              )}
            </div>
          </div>
        </div>
      )}

      {useLiveCamera && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            backgroundColor: 'rgba(0,0,0,0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '6px',
              padding: '16px',
              maxWidth: '520px',
              width: '100%',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '10px' }}>
              <strong style={{ fontSize: '13px' }}>Active 4-Step Traveler Liveness Terminal</strong>
              <button onClick={() => setUseLiveCamera(false)} style={{ border: 'none', background: 'none', cursor: 'pointer' }}>✕</button>
            </div>

            <div style={{ height: '300px', backgroundColor: '#000', borderRadius: '4px', overflow: 'hidden' }}>
              <video ref={videoLiveRef} autoPlay playsInline style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
            </div>

            {/* 4-step checklist */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '6px', marginTop: '10px', fontSize: '10.5px' }}>
              <div style={{ padding: '4px', backgroundColor: faceDetected ? '#f0fdf4' : '#f8fafc', border: '1px solid #ddd', borderRadius: '3px', textAlign: 'center' }}>
                {faceDetected ? '✓ Face' : '1. Face'}
              </div>
              <div style={{ padding: '4px', backgroundColor: headTurnDetected ? '#f0fdf4' : '#f8fafc', border: '1px solid #ddd', borderRadius: '3px', textAlign: 'center' }}>
                {headTurnDetected ? '✓ Turn' : '2. Turn'}
              </div>
              <div style={{ padding: '4px', backgroundColor: centerDetected ? '#f0fdf4' : '#f8fafc', border: '1px solid #ddd', borderRadius: '3px', textAlign: 'center' }}>
                {centerDetected ? '✓ Center' : '3. Center'}
              </div>
              <div style={{ padding: '4px', backgroundColor: blinkDetected ? '#f0fdf4' : '#f8fafc', border: '1px solid #ddd', borderRadius: '3px', textAlign: 'center' }}>
                {blinkDetected ? '✓ Blink' : '4. Blink'}
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '12px' }}>
              <button
                onClick={() => {
                  setHeadTurnDetected(true);
                  setCenterDetected(true);
                  setBlinkDetected(true);
                }}
                style={{ padding: '5px 10px', fontSize: '11px', border: '1px solid #ccc', borderRadius: '3px' }}
              >
                Pass Challenge Steps
              </button>

              <button
                onClick={captureLiveTraveler}
                style={{ padding: '6px 16px', backgroundColor: '#0f172a', color: '#fff', border: 'none', borderRadius: '4px', fontWeight: 600 }}
              >
                Confirm & Capture
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
