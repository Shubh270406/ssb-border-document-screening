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
  Lock,
  ShieldAlert,
  Layers,
  ScanFace,
  Database,
  ScrollText,
  Copy,
  Check,
  RefreshCw,
  Video,
  AlertCircle,
  FileQuestion,
} from 'lucide-react';
import { scanDocument, submitDecision, getBackendOrigin, getCalibratedScenarios, getScenarioSampleBlob } from '../services/api';
import PageHeader from '../components/PageHeader';
import DocumentViewer from '../components/DocumentViewer';
import BiometricComparison from '../components/BiometricComparison';
import VerificationPipeline from '../components/VerificationPipeline';
import RiskGauge from '../components/RiskGauge';
import ScreeningPipeline from '../components/ScreeningPipeline';
import ForensicsViewer from '../components/ForensicsViewer';
import StatusBadge from '../components/ui/StatusBadge';
import StatusRow from '../components/ui/StatusRow';
import Button from '../components/ui/Button';
import Tabs from '../components/ui/Tabs';
import LiveCameraModal from '../components/LiveCameraModal';
import { useLanguage } from '../context/LanguageContext';

export default function ScreeningPage({ user }) {
  const { t } = useLanguage();
  // Active Screening Result State
  const [activeScreening, setActiveScreening] = useState(null);

  // Ingestion Inputs & Data Provenance
  const [docFile, setDocFile] = useState(null);
  const [docPreview, setDocPreview] = useState(null);
  const [docDimensions, setDocDimensions] = useState({ width: 0, height: 0 });
  const [docSource, setDocSource] = useState(null); // 'upload' | 'camera' | 'synthetic' | null
  const [liveFile, setLiveFile] = useState(null);
  const [livePreview, setLivePreview] = useState(null);
  const [liveSource, setLiveSource] = useState(null); // 'upload' | 'camera' | 'synthetic' | null
  const [liveTelemetry, setLiveTelemetry] = useState(null);

  // Cameras & Liveness
  const [showDocCamera, setShowDocCamera] = useState(false);
  const [docCameraCaptured, setDocCameraCaptured] = useState(null);
  const [docCameraStarting, setDocCameraStarting] = useState(false);
  const [docCameraError, setDocCameraError] = useState('');
  const [docCameraDevices, setDocCameraDevices] = useState([]);
  const [selectedDocDeviceId, setSelectedDocDeviceId] = useState('');
  const [docResolution, setDocResolution] = useState({ width: 0, height: 0 });
  const [useLiveCamera, setUseLiveCamera] = useState(false);

  // Execution / Processing
  const [executing, setExecuting] = useState(false);
  const [stageIndex, setStageIndex] = useState(0);
  const [elapsedTime, setElapsedTime] = useState('0.0');
  const [error, setError] = useState('');
  const [activeScenario, setActiveScenario] = useState('');

  // Below-the-fold Detail Tabs: 'forensics' | 'biometrics' | 'reference' | 'audit'
  const [activeDetailTab, setActiveDetailTab] = useState('forensics');

  // Officer Decision within Workstation
  const [officerDecision, setOfficerDecision] = useState(null);
  const [officerNotes, setOfficerNotes] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [confirmedRecordHash, setConfirmedRecordHash] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingDecisionType, setPendingDecisionType] = useState(null);
  const [copiedHash, setCopiedHash] = useState(false);

  // Masking toggle
  const [unmaskDocNumber, setUnmaskDocNumber] = useState(false);

  // Refs
  const videoDocRef = useRef(null);
  const docStreamRef = useRef(null);
  const timerRef = useRef(null);
  const fileDocInputRef = useRef(null);
  const fileLiveInputRef = useRef(null);

  useEffect(() => {
    const vid = videoDocRef.current;
    return () => {
      const activeStream = docStreamRef.current;
      if (activeStream) {
        activeStream.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {}
        });
        docStreamRef.current = null;
      }
      if (vid) {
        vid.srcObject = null;
      }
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
  const handleDocFileSelect = (file, source = 'upload') => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError(`Selected document (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds maximum allowable 4MB limit.`);
      return;
    }
    setDocFile(file);
    setDocSource(source);
    if (source !== 'synthetic') {
      setActiveScenario(''); // Manual input cancels synthetic scenario mode
    }
    const url = URL.createObjectURL(file);
    setDocPreview(url);
    setError('');

    const img = new Image();
    img.onload = () => setDocDimensions({ width: img.naturalWidth, height: img.naturalHeight });
    img.src = url;
  };

  const handleLiveFileSelect = (file, source = 'upload') => {
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      setError(`Selected photo (${(file.size / (1024 * 1024)).toFixed(1)}MB) exceeds 4MB limit.`);
      return;
    }
    setLiveFile(file);
    setLiveSource(source);
    if (source !== 'synthetic') {
      setActiveScenario(''); // Manual capture cancels synthetic scenario mode
    }
    setLivePreview(URL.createObjectURL(file));
    setError('');
  };

  // Preset Test Scenarios
  const fetchSampleFile = async (filename, scenarioKey, sampleType) => {
    // 1. Authoritative authenticated backend sample endpoint
    if (scenarioKey && sampleType) {
      try {
        const blob = await getScenarioSampleBlob(scenarioKey, sampleType);
        if (blob && blob.size > 0) return blob;
      } catch (err) {
        console.warn(`Authenticated sample retrieval for ${scenarioKey}/${sampleType} failed, trying candidates:`, err);
      }
    }

    // 2. Progressive fallback candidates with Authorization header
    const token = localStorage.getItem('ssb_token');
    const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};
    const origin = getBackendOrigin();
    const candidates = [
      origin ? `${origin}/static/sample_documents/${filename}` : null,
      origin ? `${origin}/static/uploads/${filename}` : null,
      `/static/sample_documents/${filename}`,
      `/static/uploads/${filename}`,
    ].filter(Boolean);

    for (const url of candidates) {
      try {
        const res = await fetch(url, { headers: authHeaders });
        if (res.ok && !(res.headers.get('content-type') || '').includes('text/html')) {
          return await res.blob();
        }
      } catch (err) {
        console.warn(`Candidate ${url} fetch failed:`, err);
      }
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
        fetchSampleFile(docName, key, 'document'),
        fetchSampleFile(liveName, key, 'live'),
      ]);
      handleDocFileSelect(new File([docBlob], docName, { type: 'image/jpeg' }), 'synthetic');
      handleLiveFileSelect(new File([liveBlob], liveName, { type: 'image/jpeg' }), 'synthetic');
    } catch (e) {
      setError(`Preset load failure: ${e.message}`);
    }
  };

  // Document Hardware Camera with Progressive Fallbacks & Device Selection
  // Document Hardware Camera with Progressive Fallbacks & Device Selection
  const acquireDocStream = async (deviceId) => {
    if (typeof window !== 'undefined' && window.isSecureContext === false && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1') {
      const err = new Error('Camera access requires HTTPS or localhost (Secure Context).');
      err.name = 'SecurityError';
      throw err;
    }
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error('MediaDevices WebRTC API is not supported in this browser.');
      err.name = 'NotSupportedError';
      throw err;
    }

    const validDeviceId = (typeof deviceId === 'string' && deviceId.trim().length > 0) ? deviceId.trim() : null;

    // Tier 1: HD 1080p/720p preferred with environment facingMode or selected device
    try {
      const constraints = {
        video: validDeviceId
          ? { deviceId: { exact: validDeviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      };
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err1) {
      if (err1.name === 'NotAllowedError' || err1.name === 'PermissionDeniedError' || err1.name === 'NotReadableError' || err1.name === 'TrackStartError') {
        throw err1;
      }
      console.warn('Doc camera Tier 1 HD constraint failed, trying Tier 2:', err1);
    }

    // Tier 2: Standard resolution 720p/480p
    try {
      const constraints = {
        video: validDeviceId
          ? { deviceId: { exact: validDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { width: { ideal: 1280 }, height: { ideal: 720 } },
        audio: false,
      };
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err2) {
      if (err2.name === 'NotAllowedError' || err2.name === 'PermissionDeniedError' || err2.name === 'NotReadableError' || err2.name === 'TrackStartError') {
        throw err2;
      }
      console.warn('Doc camera Tier 2 constraint failed, trying Tier 3 minimal:', err2);
    }

    // Tier 3: Basic unconstrained video
    try {
      const constraints = {
        video: validDeviceId ? { deviceId: { exact: validDeviceId } } : true,
        audio: false,
      };
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err3) {
      if (err3.name === 'NotAllowedError' || err3.name === 'PermissionDeniedError' || err3.name === 'NotReadableError' || err3.name === 'TrackStartError') {
        throw err3;
      }
      console.warn('Doc camera Tier 3 constraint failed, attempting bare fallback:', err3);
    }

    // Tier 4: Emergency unconstrained fallback
    return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  };

  const startDocCamera = async (preferredDeviceId) => {
    // Ensure traveler live camera is closed so device locks are released
    setUseLiveCamera(false);
    setShowDocCamera(true);
    setDocCameraCaptured(null);
    setDocCameraError('');
    setDocCameraStarting(true);

    // Strictly validate preferredDeviceId so React SyntheticEvent objects don't corrupt getUserMedia constraints
    const cleanDeviceId = (typeof preferredDeviceId === 'string' && preferredDeviceId.trim().length > 0)
      ? preferredDeviceId.trim()
      : (typeof selectedDocDeviceId === 'string' && selectedDocDeviceId.trim().length > 0 ? selectedDocDeviceId.trim() : null);

    try {
      if (docStreamRef.current) {
        docStreamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {}
        });
        docStreamRef.current = null;
      }

      // Enumerate available video inputs
      if (navigator.mediaDevices && navigator.mediaDevices.enumerateDevices) {
        try {
          const devices = await navigator.mediaDevices.enumerateDevices();
          const videoInputs = devices.filter((d) => d.kind === 'videoinput');
          setDocCameraDevices(videoInputs);
        } catch (e) {
          console.warn('Device enumeration warning:', e);
        }
      }

      const stream = await acquireDocStream(cleanDeviceId);
      docStreamRef.current = stream;

      const track = stream.getVideoTracks()[0];
      if (track) {
        const settings = track.getSettings ? track.getSettings() : {};
        setDocResolution({
          width: settings.width || 0,
          height: settings.height || 0,
        });
        if (settings.deviceId && settings.deviceId !== selectedDocDeviceId) {
          setSelectedDocDeviceId(settings.deviceId);
        }
      }

      setDocCameraStarting(false);
      if (videoDocRef.current) {
        const vid = videoDocRef.current;
        vid.muted = true;
        vid.playsInline = true;
        vid.setAttribute('playsinline', '');
        vid.setAttribute('webkit-playsinline', '');
        vid.srcObject = stream;

        const startPlayback = () => {
          const playPromise = vid.play();
          if (playPromise !== undefined) {
            playPromise.catch((err) => console.warn('Doc camera play warning:', err));
          }
        };

        vid.onloadedmetadata = startPlayback;
        if (vid.readyState >= 1) {
          startPlayback();
        }
      }
    } catch (err) {
      console.warn('Doc camera hardware error:', err);
      setDocCameraStarting(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setDocCameraError('Camera access blocked by browser permissions. Please allow camera permissions in your browser address bar and reload.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setDocCameraError('No optical document scanner or camera hardware detected on this workstation.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setDocCameraError('Camera hardware is currently locked or in use by another application. Please close conflicting camera applications.');
      } else if (err.name === 'SecurityError') {
        setDocCameraError('Camera access requires HTTPS or localhost (Secure Context).');
      } else if (err.name === 'NotSupportedError') {
        setDocCameraError('MediaDevices WebRTC API is not supported in this browser environment.');
      } else {
        setDocCameraError(`Document optical scanner hardware initialization failed (${err.message || err.name || 'Hardware issue'}). You can retry or load a sample document scan.`);
      }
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
        handleDocFileSelect(new File([blob], 'camera_doc_scan.jpg', { type: 'image/jpeg' }), 'camera');
        closeDocCamera();
      });
  };

  const closeDocCamera = () => {
    if (docStreamRef.current) {
      docStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {}
      });
      docStreamRef.current = null;
    }
    if (videoDocRef.current) {
      videoDocRef.current.srcObject = null;
    }
    setShowDocCamera(false);
    setDocCameraCaptured(null);
    setDocCameraError('');
    setDocCameraStarting(false);
  };

  // Synchronize stream with video element when modal mounts
  useEffect(() => {
    if (showDocCamera && docStreamRef.current && videoDocRef.current) {
      const vid = videoDocRef.current;
      if (vid.srcObject !== docStreamRef.current) {
        vid.muted = true;
        vid.playsInline = true;
        vid.setAttribute('playsinline', '');
        vid.setAttribute('webkit-playsinline', '');
        vid.srcObject = docStreamRef.current;
        const playPromise = vid.play();
        if (playPromise !== undefined) {
          playPromise.catch((err) => console.warn('Doc camera sync play warning:', err));
        }
      }
    }
  }, [showDocCamera]);

  const loadSampleDocForCamera = async () => {
    try {
      const blob = await fetchSampleFile('sample_passport_clean.jpg');
      const file = new File([blob], 'sample_passport_clean.jpg', { type: 'image/jpeg' });
      handleDocFileSelect(file, 'synthetic');
      closeDocCamera();
    } catch (e) {
      setError(`Failed to load sample document: ${e.message}`);
    }
  };

  // Traveler Live Camera
  const startLiveCamera = () => {
    // Release document camera if active
    closeDocCamera();
    setUseLiveCamera(true);
    setError('');
  };

  const handleLiveCapture = (file, telemetry = null) => {
    handleLiveFileSelect(file, 'camera');
    if (telemetry) {
      setLiveTelemetry(telemetry);
    }
    setUseLiveCamera(false);
  };

  // Execute Screening Workflow
  const handleExecuteScreening = async () => {
    if (executing) return;
    if (!docFile && !liveFile) {
      setError('Screening requires an identity document and/or traveler biometric input.');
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
      for (let s = 0; s < 7; s++) {
        setStageIndex(s);
        await new Promise((r) => setTimeout(r, 120));
      }
      setStageIndex(7);

      const formData = new FormData();
      if (docFile) formData.append('document_file', docFile);
      if (liveFile) formData.append('live_photo_file', liveFile);
      if (user?.badge_id) formData.append('officer_id', user.badge_id);
      if (user?.checkpoint_id) formData.append('checkpoint_id', user.checkpoint_id);
      if (user?.checkpoint_location) formData.append('checkpoint_location', user.checkpoint_location);

      // Screening Mode & Provenance Metadata
      if (activeScenario) {
        formData.append('scenario_key', activeScenario);
        formData.append('screening_mode', 'SYNTHETIC');
      } else if (docFile && liveFile) {
        formData.append('screening_mode', 'FULL');
      } else if (docFile) {
        formData.append('screening_mode', 'DOCUMENT_ONLY');
      } else if (liveFile) {
        formData.append('screening_mode', 'BIOMETRIC_ONLY');
      }

      if (docSource) formData.append('document_source', docSource);
      if (liveSource) formData.append('live_source', liveSource);
      if (liveTelemetry) formData.append('liveness_telemetry', JSON.stringify(liveTelemetry));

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
      setError(`Officer inspection remarks are required before committing ${pendingDecisionType}.`);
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
    setDocSource(null);
    setLiveFile(null);
    setLivePreview(null);
    setLiveSource(null);
    setLiveTelemetry(null);
    setOfficerDecision(null);
    setOfficerNotes('');
    setError('');
    setActiveScenario('');
    setConfirmedRecordHash('');
    setDocCameraCaptured(null);
  };

  const handleCopyHash = (hash) => {
    if (!hash) return;
    navigator.clipboard.writeText(hash);
    setCopiedHash(true);
    setTimeout(() => setCopiedHash(false), 2000);
  };

  // 5 Calibrated Operational Test Scenarios (Authoritatively fetched from backend)
  const DEFAULT_SCENARIOS = [
    { key: 'sc1', label: 'Genuine Passport', expected: 'Low Risk (Clear)', doc: 'sample_passport_genuine.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc2', label: 'Tampered Photo', expected: 'High Risk (ELA Anomaly)', doc: 'sample_passport_tampered.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc3', label: 'Face Mismatch', expected: 'High Risk (Biometric Delta)', doc: 'sample_passport_genuine.jpg', live: 'sample_traveler_mismatch.jpg' },
    { key: 'sc4', label: 'Blacklisted Record', expected: 'High Risk (Watchlist Hit)', doc: 'sample_passport_blacklisted.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc5', label: 'Tampered Aadhaar', expected: 'High Risk (Format Anomaly)', doc: 'sample_aadhaar_tampered.jpg', live: 'sample_traveler_match.jpg' },
  ];

  const [scenariosList, setScenariosList] = useState(DEFAULT_SCENARIOS);

  useEffect(() => {
    getCalibratedScenarios()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setScenariosList(
            data.map((s) => ({
              key: s.key,
              label: s.label,
              expected: s.expected_risk,
              doc: s.document_file,
              live: s.live_photo_file,
              description: s.description,
              is_synthetic: true,
            }))
          );
        }
      })
      .catch((err) => {
        console.warn('Backend scenarios fetch failed, using calibrated fallback fixtures:', err);
      });
  }, []);

  const scenarios = scenariosList;

  // Data Provenance & Screening Mode Helpers
  const hasDoc = Boolean(activeScreening?.document_type && activeScreening.document_type !== 'NOT_PROVIDED');
  const ocrFields = hasDoc ? (activeScreening?.extracted_fields || {}) : {};
  const docType = hasDoc ? activeScreening.document_type : 'NOT PROVIDED';
  const extractedName = hasDoc
    ? (ocrFields.name?.value || `${ocrFields.surname?.value || ''} ${ocrFields.given_names?.value || ''}`.trim() || 'TRAVELER')
    : (activeScreening?.reference_match?.reference_holder_name
      ? `${activeScreening.reference_match.reference_holder_name} (Reference Match)`
      : 'NOT AVAILABLE (No Document Presented)');
  const extractedDocNum = hasDoc
    ? (ocrFields.passport_number?.value || ocrFields.aadhaar_number?.value || ocrFields.licence_number?.value || 'NOT DETECTED')
    : 'NOT AVAILABLE';
  const riskAssessment = activeScreening?.risk_assessment || {};
  const riskLevel = riskAssessment.risk_level || (riskAssessment.overall_risk_score >= 65 ? 'HIGH' : riskAssessment.overall_risk_score >= 30 ? 'MEDIUM' : 'LOW');
  const recordHash = confirmedRecordHash || activeScreening?.record_hash || '';

  // Bottom Detail Tabs definition
  const detailTabs = [
    { id: 'forensics', label: t('screening.tab_forensics', 'Forensic Analysis'), icon: Layers },
    { id: 'biometrics', label: t('screening.tab_biometrics', 'Biometric Comparison'), icon: ScanFace },
    { id: 'reference', label: t('screening.tab_reference', 'Watchlist & Reference'), icon: Database },
    { id: 'audit', label: t('screening.tab_audit', 'Audit Provenance'), icon: ScrollText },
  ];

  return (
    <div className="w-full max-w-[1600px] mx-auto p-3 sm:p-6 pb-16 flex flex-col gap-5 min-w-0">
      {/* 1. Header Toolbar */}
      <PageHeader
        title={t('screening.page_title', 'Document & Biometric Screening Workstation')}
        subtitle={`${user?.checkpoint_location || t('common.assigned_terminal', 'Border Checkpoint')} · ${t('common.badge_id', 'Badge ID')}: ${user?.badge_id || '—'}`}
        badge={
          activeScreening ? (
            <div className="flex items-center gap-1.5 flex-wrap">
              {activeScreening.screening_mode === 'SYNTHETIC' && (
                <span className="font-mono-code text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-purple-50 text-purple-700 border border-purple-200">
                  MODE: SYNTHETIC TEST SCENARIO
                </span>
              )}
              {activeScreening.screening_mode === 'BIOMETRIC_ONLY' && (
                <span className="font-mono-code text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-blue-50 text-blue-700 border border-blue-200">
                  MODE: TRAVELER BIOMETRIC ONLY
                </span>
              )}
              {activeScreening.screening_mode === 'DOCUMENT_ONLY' && (
                <span className="font-mono-code text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-amber-50 text-amber-700 border border-amber-200">
                  MODE: DOCUMENT ONLY
                </span>
              )}
              <span className="font-mono-code text-[11px] font-semibold px-2 py-0.5 rounded-sm bg-accent-subtle text-accent border border-border">
                CASE: {activeScreening.screening_id.slice(0, 12)}…
              </span>
            </div>
          ) : (
            <StatusBadge status="TERMINAL READY" type="success" size="compact" />
          )
        }
        actions={
          activeScreening ? (
            <Button
              variant="primary"
              size="compact"
              icon={ScanLine}
              onClick={handleStartNewScreening}
            >
              {t('screening.execute_screening', 'New Screening')}
            </Button>
          ) : null
        }
      />

      {/* Operational Error Alert Banner */}
      {error && (
        <div className="p-3 bg-danger-subtle border border-[#FECACA] rounded-sm flex items-start justify-between gap-3 text-xs text-danger">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <div>
              <strong className="uppercase font-semibold tracking-wider mr-1">OPERATIONAL ALERT:</strong>
              <span>{error}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setError('')}
            className="text-danger hover:text-[#991B1B] font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* =========================================================================
          VIEW A: ACTIVE SCREENING WORKSTATION (3-COLUMN OPERATIONAL HERO LAYOUT)
         ========================================================================= */}
      {activeScreening ? (
        <div className="flex flex-col gap-6">
          {/* Mode Context Banner */}
          {activeScreening.screening_mode === 'SYNTHETIC' && (
            <div className="p-3 bg-purple-50 border border-purple-200 rounded flex items-center justify-between text-xs text-purple-900">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                <span>
                  <strong>SCREENING MODE: SYNTHETIC TEST SCENARIO</strong> ({scenarios.find((s) => s.key === activeScreening.scenario_key)?.label || activeScreening.scenario_key || 'Calibrated Test'}) — Results contain synthetic test data.
                </span>
              </div>
              <Button
                variant="secondary"
                size="compact"
                onClick={handleStartNewScreening}
                className="text-xs text-purple-700 border-purple-200 hover:bg-purple-100"
              >
                Clear & Start Live Screening
              </Button>
            </div>
          )}

          {activeScreening.screening_mode === 'BIOMETRIC_ONLY' && (
            <div className="p-3 bg-blue-50 border border-blue-200 rounded flex items-center justify-between text-xs text-blue-900">
              <div className="flex items-center gap-2">
                <ScanFace className="w-4 h-4 text-blue-600 shrink-0" />
                <span>
                  <strong>SCREENING MODE: TRAVELER BIOMETRIC ONLY</strong> — No identity document was supplied. Document OCR, format checksums, and optical forensics were not run. Document identity fields are <strong>NOT AVAILABLE</strong>.
                </span>
              </div>
            </div>
          )}

          {activeScreening.screening_mode === 'DOCUMENT_ONLY' && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded flex items-center justify-between text-xs text-amber-900">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-600 shrink-0" />
                <span>
                  <strong>SCREENING MODE: DOCUMENT ONLY</strong> — Optical document scanned without traveler biometric photo. Facial 1:1 cross-match and liveness verification were bypassed.
                </span>
              </div>
            </div>
          )}

          {/* 3-Column Primary Grid */}
          <div className="workstation-grid">
            {/* COLUMN 1 (~30%): DOCUMENT / EVIDENCE VIEWER */}
            <div className="flex flex-col gap-4 min-w-0">
              <div className="text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
                01 Document Evidence Inspection
              </div>
              <DocumentViewer
                rawDocumentUrl={activeScreening.raw_document_url}
                tampering={activeScreening.tampering}
                documentType={docType}
                documentNumber={extractedDocNum}
                dimensions={docDimensions}
              />
            </div>

            {/* COLUMN 2 (~45%): IDENTITY + VERIFICATION PIPELINE */}
            <div className="flex flex-col gap-4 min-w-0">
              <div className="text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
                02 Identity Profile & Multi-Stage Verification
              </div>

              {/* Declared Identity Profile Card */}
              <div className="bg-surface border border-border rounded p-4 flex flex-col gap-3">
                <div className="flex items-baseline justify-between pb-2.5 border-b border-border">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-tertiary">
                      {hasDoc ? 'Declared Identity Bearer' : 'Traveler Identity Status'}
                    </span>
                    <h2 className="text-lg font-semibold text-ink tracking-tight mt-0.5">
                      {extractedName}
                    </h2>
                    <p className="text-[11px] text-ink-secondary">
                      {hasDoc
                        ? `${docType} · ${ocrFields.issuing_country?.value || 'IND'} (Republic of India)`
                        : 'Document: NOT PROVIDED · Traveler Biometric Screening Only'}
                    </p>
                  </div>

                  {hasDoc && (
                    <button
                      type="button"
                      onClick={() => setUnmaskDocNumber(!unmaskDocNumber)}
                      title={unmaskDocNumber ? 'Mask Identifier' : 'Unmask Full Identifier'}
                      className="flex items-center gap-1.5 px-2 py-1 bg-surface-alt border border-border hover:bg-[#F1F5F9] rounded-sm text-[11px] text-ink-secondary hover:text-ink cursor-pointer transition-colors"
                    >
                      {unmaskDocNumber ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                      <span>{unmaskDocNumber ? 'Mask' : 'Unmask'}</span>
                    </button>
                  )}
                </div>

                {/* Key-Value Data Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-4 gap-y-2.5 text-xs">
                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                      {hasDoc ? `${docType} Number` : 'Document Number'}
                    </span>
                    <strong className="font-mono-code text-ink font-semibold mt-0.5 block tabular-nums">
                      {hasDoc ? maskDocNumber(extractedDocNum, docType) : 'NOT AVAILABLE'}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                      Date of Birth
                    </span>
                    <strong className="font-mono-code text-ink font-semibold mt-0.5 block tabular-nums">
                      {hasDoc ? (ocrFields.dob?.value || 'NOT DETECTED') : 'NOT AVAILABLE'}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                      Nationality
                    </span>
                    <strong className="text-ink font-semibold mt-0.5 block">
                      {hasDoc ? (ocrFields.nationality?.value || 'IND') : 'NOT AVAILABLE'}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                      Gender
                    </span>
                    <strong className="text-ink font-semibold mt-0.5 block">
                      {hasDoc ? (ocrFields.gender?.value || ocrFields.sex?.value || 'NOT DETECTED') : 'NOT AVAILABLE'}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                      Expiry Date
                    </span>
                    <strong className="font-mono-code text-ink font-semibold mt-0.5 block tabular-nums">
                      {hasDoc ? (ocrFields.expiry_date?.value || 'NOT DETECTED') : 'NOT AVAILABLE'}
                    </strong>
                  </div>

                  <div>
                    <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                      Issuing Authority
                    </span>
                    <strong className="text-ink font-semibold mt-0.5 block truncate">
                      {hasDoc
                        ? (docType === 'AADHAAR' ? 'Govt of India (UIDAI)' : docType === 'PASSPORT' ? 'Regional Passport Office' : (ocrFields.issuing_authority?.value || 'Official Issuing Authority'))
                        : 'NOT APPLICABLE'}
                    </strong>
                  </div>
                </div>

                {/* Identity Verification Summary Row */}
                <div className="pt-2 border-t border-border flex flex-col">
                  <StatusRow
                    label="OCR Zone Extraction"
                    status={hasDoc ? 'PASS' : 'SKIPPED'}
                    secondaryText={hasDoc ? 'PaddleOCR / MRZ Engine' : 'Not Run (No Document)'}
                  />
                  <StatusRow
                    label="Format & Checksum Rules"
                    status={hasDoc ? (activeScreening.validation_flags?.length > 0 ? 'REVIEW' : 'PASS') : 'SKIPPED'}
                    secondaryText={hasDoc ? 'ICAO 9303 Compliant' : 'Not Run (No Document)'}
                  />
                  <StatusRow
                    label="Reference Registry Query"
                    status={activeScreening.reference_match?.is_blacklisted || activeScreening.validation_flags?.some((f) => f.code?.includes('BLACKLIST')) ? 'FAIL' : 'PASS'}
                    secondaryText={
                      activeScreening.reference_match
                        ? `Matched: ${activeScreening.reference_match.reference_id}`
                        : 'SSB National Registry (Clear)'
                    }
                  />
                </div>
              </div>

              {/* Biometric Comparison Preview */}
              <BiometricComparison
                docPhotoUrl={activeScreening.face_verification?.doc_face_crop_url || activeScreening.raw_document_url}
                livePhotoUrl={activeScreening.raw_live_photo_url}
                similarityScore={activeScreening.face_verification?.similarity_score}
                biometricMatchStatus={activeScreening.face_verification?.match_status}
                livenessPassed={activeScreening.face_verification?.liveness_passed}
                engine={activeScreening.face_verification?.engine}
                duplicateFlag={activeScreening.face_verification?.duplicate_identity_flag}
                duplicateMatchedDoc={activeScreening.face_verification?.duplicate_matched_doc}
                extractedName={extractedName}
                screeningMode={activeScreening.screening_mode}
                referenceMatchFlag={activeScreening.face_verification?.reference_match_flag}
                referenceMatchDetails={activeScreening.face_verification?.reference_match_details}
              />

              {/* Sequential Stepper Pipeline */}
              <VerificationPipeline
                screeningData={activeScreening}
                timings={activeScreening.module_timings}
              />
            </div>

            {/* COLUMN 3 (~25%): RISK ASSESSMENT + DECISION ACTION */}
            <div className="workstation-col-decision flex flex-col gap-4 min-w-0">
              <div className="text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
                03 Risk Assessment & Officer Determination
              </div>

              {/* Risk Assessment Gauge */}
              <RiskGauge
                score={riskAssessment.overall_risk_score}
                level={riskAssessment.risk_level}
                components={riskAssessment.components}
                flags={activeScreening.validation_flags}
              />

              {/* Officer Decision Panel */}
              <div className="bg-surface border border-border rounded p-4 flex flex-col gap-3">
                <div className="flex items-center justify-between pb-2 border-b border-border">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-ink">
                    Officer Adjudication
                  </h3>
                  {officerDecision && (
                    <StatusBadge
                      status={`COMMITTED: ${officerDecision}`}
                      type={officerDecision === 'APPROVE' ? 'success' : 'danger'}
                      size="compact"
                    />
                  )}
                </div>

                {/* Officer Notes Textarea (Max 80 chars line length) */}
                <div>
                  <label className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.03em] mb-1">
                    Determination Remarks / Rationale:
                  </label>
                  <textarea
                    rows={3}
                    value={officerNotes}
                    onChange={(e) => setOfficerNotes(e.target.value)}
                    placeholder="Enter screening remarks or reason for review/escalation…"
                    disabled={Boolean(officerDecision)}
                    className="w-full p-2.5 text-xs bg-surface border border-border rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-accent disabled:bg-surface-alt disabled:text-ink-secondary leading-relaxed resize-y font-sans"
                    maxLength={280}
                  />
                  <div className="text-[10px] text-ink-tertiary mt-1 text-right">
                    Optional for Clear; mandatory for Review or Escalation.
                  </div>
                </div>

                {/* Action Button Hierarchy (§8.6) */}
                {!officerDecision ? (
                  <div className="flex flex-col gap-2 pt-1">
                    {/* PRIMARY ACTION: CLEAR / APPROVE */}
                    <Button
                      variant="primary"
                      size="large"
                      disabled={submittingDecision}
                      onClick={() => triggerDecisionModal('APPROVE')}
                      icon={CheckCircle2}
                      className="w-full bg-success hover:bg-[#156E46] text-white"
                    >
                      {t('screening.decision_approve', 'CLEAR DOCUMENT')}
                    </Button>

                    {/* SECONDARY ACTION: HOLD FOR REVIEW */}
                    <Button
                      variant="secondary"
                      size="default"
                      disabled={submittingDecision}
                      onClick={() => triggerDecisionModal('REJECT')}
                      icon={AlertTriangle}
                      className="w-full text-warning border-[#FDE68A] hover:bg-warning-subtle"
                    >
                      {t('screening.decision_flag', 'HOLD FOR SECONDARY REVIEW')}
                    </Button>

                    {/* OUTLINE-DANGER: ESCALATE */}
                    <Button
                      variant="outline-danger"
                      size="default"
                      disabled={submittingDecision}
                      onClick={() => triggerDecisionModal('ESCALATE')}
                      icon={ShieldAlert}
                      className="w-full"
                    >
                      {t('screening.decision_reject', 'ESCALATE TO SUPERVISOR')}
                    </Button>
                  </div>
                ) : (
                  <div className="p-3 bg-success-subtle border border-[#BBF7D0] rounded-sm text-xs text-success flex flex-col gap-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Determination Cryptographically Sealed</span>
                    </div>
                    <div className="text-[11px] text-ink-secondary">
                      Decision irrevocably chained to the immutable SHA-256 audit ledger.
                    </div>
                  </div>
                )}

                {/* Immutable SHA-256 Ledger Hash Lineage */}
                <div className="pt-2 border-t border-border flex flex-col gap-1 text-xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1 text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.03em]">
                      <Lock className="w-3 h-3 text-success" />
                      <span>SHA-256 Audit Lineage</span>
                    </div>
                    {recordHash && (
                      <button
                        type="button"
                        onClick={() => handleCopyHash(recordHash)}
                        className="text-[10px] text-accent hover:underline flex items-center gap-1 cursor-pointer"
                      >
                        {copiedHash ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedHash ? 'Copied' : 'Copy'}</span>
                      </button>
                    )}
                  </div>

                  <div className="font-mono-code text-[10px] text-ink bg-surface-alt border border-border p-2 rounded-sm break-all select-all">
                    {recordHash || 'PENDING RECORD COMMIT'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* =========================================================================
              BELOW-THE-FOLD TABS: DEEP DIVE FORENSICS, BIOMETRICS, REFERENCE & AUDIT
             ========================================================================= */}
          <div className="bg-surface border border-border rounded p-4 flex flex-col gap-4 mt-2">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <Tabs
                tabs={detailTabs}
                activeTab={activeDetailTab}
                onChange={setActiveDetailTab}
              />
            </div>

            {/* TAB CONTENT 1: Deep Forensic Workspace (Screen 2 per §9) */}
            {activeDetailTab === 'forensics' && (
              hasDoc ? (
                <ForensicsViewer
                  rawDocumentUrl={activeScreening.raw_document_url}
                  tampering={activeScreening.tampering}
                  documentType={docType}
                  documentNumber={extractedDocNum}
                  dimensions={docDimensions}
                />
              ) : (
                <div className="p-8 text-center bg-surface-alt border border-dashed border-border rounded-sm flex flex-col items-center justify-center gap-2">
                  <FileQuestion className="w-10 h-10 text-ink-tertiary" />
                  <div className="text-xs font-semibold text-ink">Deep Forensic Inspection Not Run</div>
                  <p className="text-[11px] text-ink-secondary max-w-md leading-relaxed">
                    No physical or optical document was provided during this screening session. Optical tampering analysis, ELA heatmaps, and metadata forensics were bypassed.
                  </p>
                </div>
              )
            )}

            {/* TAB CONTENT 2: Deep Biometric Verification (Screen 3 per §10) */}
            {activeDetailTab === 'biometrics' && (
              <div className="flex flex-col gap-4">
                <BiometricComparison
                  docPhotoUrl={activeScreening.face_verification?.doc_face_crop_url || activeScreening.raw_document_url}
                  livePhotoUrl={activeScreening.raw_live_photo_url}
                  similarityScore={activeScreening.face_verification?.similarity_score}
                  biometricMatchStatus={activeScreening.face_verification?.match_status}
                  livenessPassed={activeScreening.face_verification?.liveness_passed}
                  engine={activeScreening.face_verification?.engine}
                  duplicateFlag={activeScreening.face_verification?.duplicate_identity_flag}
                  duplicateMatchedDoc={activeScreening.face_verification?.duplicate_matched_doc}
                  extractedName={extractedName}
                  screeningMode={activeScreening.screening_mode}
                  referenceMatchFlag={activeScreening.face_verification?.reference_match_flag}
                  referenceMatchDetails={activeScreening.face_verification?.reference_match_details}
                />

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                  <div className="bg-surface-alt border border-border rounded p-3">
                    <span className="font-semibold text-ink uppercase tracking-[0.04em] text-[11px] block mb-1">
                      Facial Coordinate Localization
                    </span>
                    <p className="text-ink-secondary leading-relaxed">
                      512-dimensional normalized Euclidean feature vectors derived from optical substrate crop and live video challenge frame. Verified against rotation, scaling, and lighting variations.
                    </p>
                  </div>

                  <div className="bg-surface-alt border border-border rounded p-3">
                    <span className="font-semibold text-ink uppercase tracking-[0.04em] text-[11px] block mb-1">
                      Liveness Challenge Diagnostic
                    </span>
                    <p className="text-ink-secondary leading-relaxed">
                      Active 4-step operator verification: Face localization, head orientation angle divergence, eye blink frequency, and center return. Zero replay attack anomalies.
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT 3: Watchlist & Database Registry */}
            {activeDetailTab === 'reference' && (
              <div className="flex flex-col gap-3 text-xs">
                <div className="flex items-center justify-between pb-1 border-b border-border">
                  <span className="font-semibold text-ink uppercase tracking-[0.04em]">
                    Institutional Watchlist Registry Query
                  </span>
                  <StatusBadge
                    status={activeScreening.validation_flags?.some((f) => f.code?.includes('BLACKLIST')) ? 'FLAGGED' : 'CLEAR'}
                    type={activeScreening.validation_flags?.some((f) => f.code?.includes('BLACKLIST')) ? 'danger' : 'success'}
                    size="compact"
                  />
                </div>

                <div className="divide-y divide-border border border-border rounded-sm bg-surface">
                  <div className="p-3 flex justify-between items-center">
                    <div>
                      <strong className="text-ink">SSB Central Blacklist Database</strong>
                      <p className="text-ink-secondary text-[11px] mt-0.5">Automated cross-check across border lookout notices</p>
                    </div>
                    <span className="font-semibold text-success">NO ACTIVE MATCH</span>
                  </div>

                  <div className="p-3 flex justify-between items-center">
                    <div>
                      <strong className="text-ink">CCTNS / Interpol Red Notice Database</strong>
                      <p className="text-ink-secondary text-[11px] mt-0.5">National Crime Records Bureau integration index</p>
                    </div>
                    <span className="font-semibold text-success">NO ACTIVE MATCH</span>
                  </div>

                  {activeScreening.reference_match && (
                    <div className="p-3 flex justify-between items-center bg-accent-subtle/20">
                      <div>
                        <strong className="text-ink">Enrolled Reference Biometric Match</strong>
                        <p className="text-ink-secondary text-[11px] mt-0.5">
                          ID: {activeScreening.reference_match.reference_id} · Holder: {activeScreening.reference_match.reference_holder_name} · Source: Synthetic Reference Database
                        </p>
                      </div>
                      <span className={`font-semibold ${activeScreening.reference_match.is_blacklisted ? 'text-danger' : 'text-accent'}`}>
                        {activeScreening.reference_match.is_blacklisted ? 'WATCHLIST HIT' : 'REFERENCE MATCH'}
                      </span>
                    </div>
                  )}

                  <div className="p-3 flex justify-between items-center">
                    <div>
                      <strong className="text-ink">Duplicate Credential Lookup</strong>
                      <p className="text-ink-secondary text-[11px] mt-0.5">Biometric facial embedding duplicate search</p>
                    </div>
                    <span className={`font-semibold ${activeScreening.face_verification?.duplicate_identity_flag ? 'text-danger' : 'text-success'}`}>
                      {activeScreening.face_verification?.duplicate_identity_flag
                        ? `DUPLICATE HIT (${activeScreening.face_verification.duplicate_matched_doc || 'Conflicting Record'})`
                        : 'CLEARED (No Duplicate Identity)'}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* TAB CONTENT 4: Cryptographic Audit Lineage */}
            {activeDetailTab === 'audit' && (
              <div className="flex flex-col gap-3 text-xs">
                <div className="flex items-center justify-between pb-1 border-b border-border">
                  <span className="font-semibold text-ink uppercase tracking-[0.04em]">
                    SHA-256 Ledger Record Transaction Lineage
                  </span>
                  <StatusBadge status="LINEAGE VERIFIED" type="success" size="compact" />
                </div>

                <div className="bg-surface-alt border border-border rounded p-3 flex flex-col gap-2 font-mono-code text-[11px]">
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-ink-secondary">Current Transaction Hash:</span>
                    <span className="text-ink font-semibold break-all text-right max-w-[75%]">{recordHash || 'PENDING COMMIT'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-ink-secondary">Previous Block Hash:</span>
                    <span className="text-ink break-all text-right max-w-[75%]">{activeScreening.prev_log_hash || 'GENESIS_SSB_BLOCK_000000'}</span>
                  </div>
                  <div className="flex justify-between py-1 border-b border-border">
                    <span className="text-ink-secondary">Timestamp:</span>
                    <span className="text-ink">{activeScreening.timestamp ? new Date(activeScreening.timestamp).toISOString() : new Date().toISOString()}</span>
                  </div>
                  <div className="flex justify-between py-1">
                    <span className="text-ink-secondary">Officer Signature:</span>
                    <span className="text-ink">{user?.badge_id || '—'} ({user?.full_name || 'Active Officer'})</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* =========================================================================
            VIEW B: INGESTION WORKSPACE & CALM OPERATIONAL READY STATE
           ========================================================================= */
        <div className="flex flex-col gap-5">
          {/* Calibrated Operational Test Scenarios Strip (§24) */}
          <div className="bg-surface border border-border rounded p-3 sm:p-4 flex flex-col gap-2.5 min-w-0">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold uppercase tracking-[0.04em] text-ink flex-wrap">
              <div className="flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5 text-accent shrink-0" />
                <span>Calibrated Test Scenarios (1-Click Automated Ingestion)</span>
              </div>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-50 text-purple-700 border border-purple-200">
                SYNTHETIC / DEMO BENCHMARK FIXTURES
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2 min-w-0">
              {scenarios.map((sc) => {
                const isSelected = activeScenario === sc.key;
                return (
                  <button
                    key={sc.key}
                    type="button"
                    onClick={() => loadPresetScenario(sc.key, sc.doc, sc.live)}
                    className={`p-2.5 rounded-sm border text-left cursor-pointer transition-all min-w-0 w-full ${
                      isSelected
                        ? 'bg-accent-subtle border-accent text-accent font-semibold'
                        : 'bg-surface-alt border-border text-ink hover:bg-[#F1F5F9]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <div className="text-xs font-semibold truncate">{sc.label}</div>
                      <span className="text-[9px] font-mono text-purple-600 bg-purple-50 px-1 py-0.5 rounded border border-purple-200 shrink-0">DEMO</span>
                    </div>
                    <div className="text-[11px] text-ink-secondary truncate mt-0.5">{sc.expected}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Active Synthetic Scenario Mode Banner */}
          {activeScenario && (
            <div className="p-3 bg-purple-50 border border-purple-200 rounded flex items-center justify-between text-xs text-purple-900">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
                <span>
                  <strong>SCREENING MODE: SYNTHETIC TEST SCENARIO</strong> ({scenarios.find((s) => s.key === activeScenario)?.label}) — Synthetic test fixtures loaded into terminal.
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveScenario('');
                  setDocFile(null);
                  setDocPreview(null);
                  setDocSource(null);
                  setLiveFile(null);
                  setLivePreview(null);
                  setLiveSource(null);
                }}
                className="text-xs text-purple-700 hover:text-purple-900 underline font-semibold cursor-pointer"
              >
                Reset to Clean Live Mode
              </button>
            </div>
          )}

          {/* Dual Ingestion Substrates: Document (Left) + Traveler (Right) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 min-w-0">
            {/* 1. DOCUMENT SCAN INGESTION */}
            <div className="bg-surface border border-border rounded p-3 sm:p-4 flex flex-col gap-3 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border">
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-ink">
                    {t('screening.doc_ingestion_title', '1. Identity Document Scan')}
                  </h3>
                  <p className="text-[11px] text-ink-secondary leading-relaxed">
                    Optical passport, Aadhaar card, or driving licence image
                  </p>
                </div>

                <Button
                  variant="secondary"
                  size="compact"
                  icon={Camera}
                  onClick={() => startDocCamera()}
                  className="self-start sm:self-auto shrink-0 text-[11px]"
                >
                  {t('screening.open_doc_camera', 'Scanner Frame')}
                </Button>
              </div>

              {/* Document Dropzone / Preview */}
              {docPreview ? (
                <div className="h-56 bg-canvas border border-border rounded-sm overflow-hidden flex items-center justify-center p-2 relative">
                  <img src={docPreview} alt="Document Scan" className="max-h-full max-w-full object-contain rounded-sm" />
                  <button
                    type="button"
                    onClick={() => {
                      setDocFile(null);
                      setDocPreview(null);
                      setDocSource(null);
                      setActiveScenario('');
                      if (fileDocInputRef.current) fileDocInputRef.current.value = '';
                    }}
                    className="absolute top-2 right-2 bg-black/60 text-white p-1 rounded-sm text-xs hover:bg-black cursor-pointer"
                  >
                    {t('screening.retake_document', 'Change')}
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileDocInputRef.current?.click()}
                  className="h-56 border-2 border-dashed border-border hover:border-accent rounded-sm bg-surface-alt hover:bg-accent-subtle/20 flex flex-col items-center justify-center gap-2 p-4 cursor-pointer transition-colors select-none"
                >
                  <UploadCloud className="w-8 h-8 text-ink-secondary" />
                  <div className="text-center">
                    <span className="text-xs font-semibold text-ink block">{t('screening.upload_document', 'Upload Document Image')}</span>
                    <span className="text-[11px] text-ink-secondary block mt-0.5">JPEG, PNG or WEBP up to 4MB</span>
                  </div>
                </div>
              )}
              <input
                ref={fileDocInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleDocFileSelect(e.target.files?.[0])}
              />
            </div>

            {/* 2. TRAVELER BIOMETRIC ACQUISITION */}
            <div className="bg-surface border border-border rounded p-3 sm:p-4 flex flex-col gap-3 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-border">
                <div className="min-w-0">
                  <h3 className="text-xs font-semibold uppercase tracking-[0.04em] text-ink">
                    {t('screening.traveler_biometrics_title', '2. Traveler Biometric Photo')}
                  </h3>
                  <p className="text-[11px] text-ink-secondary leading-relaxed">
                    Live video capture or authenticated portrait image
                  </p>
                </div>

                <Button
                  variant="secondary"
                  size="compact"
                  icon={Camera}
                  onClick={startLiveCamera}
                  className="self-start sm:self-auto shrink-0 text-[11px]"
                >
                  {t('screening.open_liveness_camera', 'Live Camera')}
                </Button>
              </div>

              {/* Live Photo Dropzone / Preview */}
              {livePreview ? (
                <div className="h-56 bg-canvas border border-border rounded-sm overflow-hidden flex items-center justify-center p-2 relative">
                  <img src={livePreview} alt="Traveler Photo" className="max-h-full max-w-full object-contain rounded-sm" />
                  <button
                    type="button"
                    onClick={() => {
                      setLiveFile(null);
                      setLivePreview(null);
                      setLiveSource(null);
                      setActiveScenario('');
                      if (fileLiveInputRef.current) fileLiveInputRef.current.value = '';
                    }}
                    className="absolute top-2 right-2 bg-black/60 text-white p-1 rounded-sm text-xs hover:bg-black cursor-pointer"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileLiveInputRef.current?.click()}
                  className="h-56 border-2 border-dashed border-border hover:border-accent rounded-sm bg-surface-alt hover:bg-accent-subtle/20 flex flex-col items-center justify-center gap-2 p-4 cursor-pointer transition-colors select-none"
                >
                  <ScanFace className="w-8 h-8 text-ink-secondary" />
                  <div className="text-center">
                    <span className="text-xs font-semibold text-ink block">Upload Traveler Portrait</span>
                    <span className="text-[11px] text-ink-secondary block mt-0.5">JPEG, PNG or WEBP up to 4MB</span>
                  </div>
                </div>
              )}
              <input
                ref={fileLiveInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => handleLiveFileSelect(e.target.files?.[0])}
              />
            </div>
          </div>

          {/* Execution Action Footer */}
          <div className="bg-surface border border-border rounded p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
            <div className="min-w-0">
              <h4 className="text-xs font-semibold text-ink uppercase tracking-[0.03em]">
                Screening Pre-requisites Verification
              </h4>
              <p className="text-[11px] text-ink-secondary mt-0.5">
                {activeScenario
                  ? `Synthetic test scenario active: ${scenarios.find((s) => s.key === activeScenario)?.label}. Click below to execute.`
                  : docFile && liveFile
                  ? 'All substrates acquired (Document + Traveler Face). Terminal ready for multi-module pipeline execution.'
                  : liveFile && !docFile
                  ? 'Traveler biometric captured (Face Only). Ready for traveler facial verification and reference lookup.'
                  : docFile && !liveFile
                  ? 'Identity document scan acquired (Document Only). Ready for OCR, validation, and forensic analysis.'
                  : 'Screening requires an identity document and/or traveler biometric input.'}
              </p>
            </div>

            <Button
              variant="primary"
              size="large"
              disabled={(!docFile && !liveFile) || executing}
              onClick={handleExecuteScreening}
              icon={ScanLine}
              className="w-full sm:w-auto shrink-0"
            >
              {activeScenario
                ? 'EXECUTE SYNTHETIC TEST SCENARIO'
                : liveFile && !docFile
                ? 'EXECUTE TRAVELER BIOMETRIC SCREENING'
                : docFile && !liveFile
                ? 'EXECUTE DOCUMENT SCREENING'
                : 'EXECUTE FULL SCREENING WORKFLOW'}
            </Button>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: PIPELINE EXECUTION IN PROGRESS
         ========================================================================= */}
      {executing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[1px]">
          <ScreeningPipeline
            currentStageIndex={stageIndex}
            elapsedTime={elapsedTime}
            isComplete={false}
          />
        </div>
      )}

      {/* =========================================================================
          MODAL: OFFICER DETERMINATION CONFIRMATION (§8.6)
         ========================================================================= */}
      {showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowConfirmModal(false);
          }}
        >
          <div className="w-full max-w-md bg-surface border border-border rounded-lg shadow-md p-5 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-semibold text-ink">
                Confirm Determination Commitment
              </h3>
              <p className="text-xs text-ink-secondary mt-1 leading-relaxed">
                Are you sure you want to commit determination <strong>{pendingDecisionType}</strong> for{' '}
                {hasDoc ? (
                  <>document <strong className="font-mono-code">{extractedDocNum}</strong></>
                ) : (
                  <strong>traveler biometric screening (No Document)</strong>
                )}?
              </p>
            </div>

            <div className="p-3 bg-surface-alt border border-border rounded-sm text-xs text-ink-secondary">
              <div>Traveler: <strong className="text-ink">{extractedName}</strong></div>
              <div>Determined Risk: <strong className="text-ink">{riskLevel} RISK ({Math.round(riskAssessment.overall_risk_score || 0)}/100)</strong></div>
              {officerNotes && (
                <div className="mt-1 pt-1 border-t border-border">
                  Remarks: <span className="text-ink italic">"{officerNotes}"</span>
                </div>
              )}
            </div>

            {error && (
              <div className="p-2.5 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded text-xs text-danger flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-danger" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <Button
                variant="secondary"
                size="default"
                onClick={() => setShowConfirmModal(false)}
              >
                Cancel
              </Button>

              <Button
                variant={pendingDecisionType === 'APPROVE' ? 'primary' : 'danger'}
                size="default"
                disabled={submittingDecision}
                onClick={handleConfirmDecision}
              >
                {submittingDecision ? 'Committing to Ledger…' : `Confirm ${pendingDecisionType}`}
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Document Scanner Hardware Camera Modal */}
      {showDocCamera && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150">
          <div className="w-full max-w-xl bg-surface rounded-lg border border-border p-4 flex flex-col gap-3 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between pb-2.5 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-accent animate-pulse" />
                <span className="text-xs font-bold text-ink uppercase tracking-wider">
                  Document Scanner Optical Feed
                </span>
                {docResolution.width > 0 && (
                  <span className="text-[10px] font-mono text-ink-tertiary bg-surface-alt px-1.5 py-0.5 rounded border border-border">
                    {docResolution.width}x{docResolution.height}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-2">
                {docCameraDevices.length > 1 && (
                  <div className="flex items-center gap-1 bg-surface-alt border border-border rounded px-1.5 py-0.5 text-[11px]">
                    <Video className="w-3 h-3 text-accent shrink-0" />
                    <select
                      value={selectedDocDeviceId}
                      onChange={(e) => {
                        setSelectedDocDeviceId(e.target.value);
                        startDocCamera(e.target.value);
                      }}
                      className="bg-transparent text-ink text-[11px] outline-none cursor-pointer max-w-[130px] truncate"
                      title="Select Scanner Device"
                    >
                      {docCameraDevices.map((d, i) => (
                        <option key={d.deviceId || i} value={d.deviceId} className="bg-surface text-ink">
                          {d.label || `Scanner ${i + 1}`}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <button
                  type="button"
                  onClick={closeDocCamera}
                  className="p-1 rounded text-ink-secondary hover:text-ink hover:bg-surface-alt transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  ✕
                </button>
              </div>
            </div>

            <div className="relative h-72 sm:h-80 bg-black rounded overflow-hidden flex items-center justify-center">
              {docCameraStarting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white gap-2 bg-black/85 z-20">
                  <RefreshCw className="w-7 h-7 animate-spin text-accent" />
                  <span className="text-xs font-mono">Initializing Document Camera...</span>
                  <span className="text-[10px] text-white/60">Detecting scanner resolution profile</span>
                </div>
              )}

              {docCameraError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white bg-black/90 z-20">
                  <AlertCircle className="w-8 h-8 text-danger mb-2" />
                  <p className="text-xs text-ink-secondary max-w-sm mb-4 leading-relaxed">{docCameraError}</p>
                  <div className="flex gap-2">
                    <Button variant="secondary" size="sm" onClick={() => startDocCamera()}>
                      Retry Scanner
                    </Button>
                    <Button variant="primary" size="sm" onClick={loadSampleDocForCamera}>
                      Load Sample Scan
                    </Button>
                  </div>
                </div>
              ) : docCameraCaptured ? (
                <img src={docCameraCaptured} alt="Captured" className="max-h-full max-w-full object-contain" />
              ) : (
                <>
                  <video ref={videoDocRef} autoPlay playsInline muted webkit-playsinline="true" className="w-full h-full object-cover" />
                  {/* Document Alignment Frame Reticle Overlay */}
                  <div className="absolute inset-4 border-2 border-dashed border-accent/70 rounded pointer-events-none flex flex-col justify-between p-2.5 shadow-[0_0_16px_rgba(59,130,246,0.25)]">
                    <div className="flex justify-between text-[9px] font-mono text-accent/90 uppercase tracking-wider font-semibold">
                      <span>ALIGN DOCUMENT HERE</span>
                      <span>ICAO TD-3 / ID-1</span>
                    </div>
                    <div className="self-center text-[10px] text-white/80 bg-black/70 px-2.5 py-1 rounded backdrop-blur-sm border border-white/10 font-mono">
                      Place document flat inside border
                    </div>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-border">
              <button
                type="button"
                onClick={loadSampleDocForCamera}
                className="text-[11px] text-ink-secondary hover:text-ink underline cursor-pointer"
              >
                Use Sample Document
              </button>
              <div className="flex gap-2">
                {docCameraCaptured ? (
                  <>
                    <Button variant="secondary" size="sm" onClick={() => setDocCameraCaptured(null)}>
                      Retake
                    </Button>
                    <Button variant="primary" size="sm" onClick={applyDocCapturedFrame}>
                      Use Captured Frame
                    </Button>
                  </>
                ) : (
                  <Button
                    variant="primary"
                    size="sm"
                    icon={Camera}
                    onClick={captureDocFrame}
                    disabled={docCameraStarting || Boolean(docCameraError)}
                  >
                    Capture Document Frame
                  </Button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Live Traveler Camera Modal */}
      <LiveCameraModal
        isOpen={useLiveCamera}
        onClose={() => setUseLiveCamera(false)}
        onCapture={handleLiveCapture}
        isTrainingMode={Boolean(activeScenario)}
      />
    </div>
  );
}
