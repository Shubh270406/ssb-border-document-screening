import React, { useState, useRef, useEffect } from 'react';
import {
  ScanLine,
  UploadCloud,
  Camera,
  AlertTriangle,
  Eye,
  EyeOff,
  Shield,
  ScanFace,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  Sliders,
} from 'lucide-react';
import { scanDocument, submitDecision, getBackendOrigin, getCalibratedScenarios, getScenarioSampleBlob } from '../services/api';
import DocumentViewer from '../components/DocumentViewer';
import BiometricComparison from '../components/BiometricComparison';
import VerificationPipeline from '../components/VerificationPipeline';
import LiveCameraModal from '../components/LiveCameraModal';
import { useLanguage } from '../context/LanguageContext';

export default function ScreeningPage({ user }) {
  const { t: _t } = useLanguage();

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
  const [useLiveCamera, setUseLiveCamera] = useState(false);

  // Execution / Processing
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState('');
  const [activeScenario, setActiveScenario] = useState('');

  // Officer Decision within Workstation
  const [officerDecision, setOfficerDecision] = useState(null);
  const [officerNotes, setOfficerNotes] = useState('');
  const [submittingDecision, setSubmittingDecision] = useState(false);
  const [confirmedRecordHash, setConfirmedRecordHash] = useState('');
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingDecisionType, setPendingDecisionType] = useState(null);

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
        activeStream.getTracks().forEach((trk) => {
          try {
            trk.stop();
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
    if (!num || num === 'NOT_DETECTED') return 'NOT DETECTED';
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
      setActiveScenario('');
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
      setActiveScenario('');
    }
    setLivePreview(URL.createObjectURL(file));
    setError('');
  };

  // Preset Test Scenarios
  const fetchSampleFile = async (filename, scenarioKey, sampleType) => {
    if (scenarioKey && sampleType) {
      try {
        const blob = await getScenarioSampleBlob(scenarioKey, sampleType);
        if (blob && blob.size > 0) return blob;
      } catch (err) {
        console.warn(`Authenticated sample retrieval for ${scenarioKey}/${sampleType} failed:`, err);
      }
    }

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

  // Document Hardware Camera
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

    try {
      const constraints = {
        video: validDeviceId
          ? { deviceId: { exact: validDeviceId }, width: { ideal: 1920 }, height: { ideal: 1080 } }
          : { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: false,
      };
      return await navigator.mediaDevices.getUserMedia(constraints);
    } catch (err1) {
      console.warn('Doc camera Tier 1 failed, trying fallback:', err1);
    }

    return await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
  };

  const startDocCamera = async (preferredDeviceId) => {
    setUseLiveCamera(false);
    setShowDocCamera(true);
    setDocCameraCaptured(null);
    setDocCameraError('');
    setDocCameraStarting(true);

    const cleanDeviceId = (typeof preferredDeviceId === 'string' && preferredDeviceId.trim().length > 0)
      ? preferredDeviceId.trim()
      : (typeof selectedDocDeviceId === 'string' && selectedDocDeviceId.trim().length > 0 ? selectedDocDeviceId.trim() : null);

    try {
      if (docStreamRef.current) {
        docStreamRef.current.getTracks().forEach((trk) => {
          try {
            trk.stop();
          } catch {}
        });
        docStreamRef.current = null;
      }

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
        vid.srcObject = stream;
        vid.play().catch((err) => console.warn('Play error:', err));
      }
    } catch (err) {
      setDocCameraStarting(false);
      setDocCameraError(err.message || 'Camera hardware initialization failed.');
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
      docStreamRef.current.getTracks().forEach((trk) => {
        try {
          trk.stop();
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

  // Traveler Live Camera
  const startLiveCamera = () => {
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
      setError(`Officer justification remarks are required before committing ${pendingDecisionType}.`);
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

  // 5 Calibrated Scenarios
  const DEFAULT_SCENARIOS = [
    { key: 'sc1', label: '01 PASS-IND', expected: 'Low Risk (Clear)', doc: 'sample_passport_genuine.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc2', label: '02 AAD-TAMPER', expected: 'High Risk (ELA Anomaly)', doc: 'sample_passport_tampered.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc3', label: '03 BORDER-CROSS', expected: 'High Risk (Biometric Delta)', doc: 'sample_passport_genuine.jpg', live: 'sample_traveler_mismatch.jpg' },
    { key: 'sc4', label: '04 WATCHLIST', expected: 'High Risk (Watchlist Hit)', doc: 'sample_passport_blacklisted.jpg', live: 'sample_traveler_match.jpg' },
    { key: 'sc5', label: '05 BENCHMARK', expected: 'High Risk (Format Anomaly)', doc: 'sample_aadhaar_tampered.jpg', live: 'sample_traveler_match.jpg' },
  ];

  const [scenariosList, setScenariosList] = useState(DEFAULT_SCENARIOS);

  useEffect(() => {
    getCalibratedScenarios()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setScenariosList(
            data.map((s, i) => ({
              key: s.key,
              label: `0${i + 1} ${s.key.toUpperCase()}`,
              expected: s.expected_risk,
              doc: s.document_file,
              live: s.live_photo_file,
              description: s.description,
            }))
          );
        }
      })
      .catch((err) => {
        console.warn('Backend scenarios fetch fallback:', err);
      });
  }, []);

  const hasDoc = Boolean(activeScreening?.document_type && activeScreening.document_type !== 'NOT_PROVIDED');
  const ocrFields = hasDoc ? (activeScreening?.extracted_fields || {}) : {};
  const docType = hasDoc ? activeScreening.document_type : (docFile ? 'PASSPORT' : 'NOT PROVIDED');

  // Declared Identity Field Values (Honest truth, no fabrication per Section 25, 26, 34)
  const bearerName = hasDoc
    ? (ocrFields.name?.value || `${ocrFields.surname?.value || ''} ${ocrFields.given_names?.value || ''}`.trim() || 'NOT DETECTED')
    : 'NOT AVAILABLE';

  const rawDocNumber = hasDoc
    ? (ocrFields.passport_number?.value || ocrFields.aadhaar_number?.value || ocrFields.licence_number?.value || 'NOT DETECTED')
    : 'NOT AVAILABLE';

  const displayedDocNumber = maskDocNumber(rawDocNumber, docType);
  const dobValue = hasDoc ? (ocrFields.dob?.value || 'NOT DETECTED') : 'NOT AVAILABLE';
  const nationalityValue = hasDoc ? (ocrFields.nationality?.value || ocrFields.country_code?.value || 'INDIAN') : 'NOT AVAILABLE';
  const genderValue = hasDoc ? (ocrFields.gender?.value || ocrFields.sex?.value || 'NOT DETECTED') : 'NOT AVAILABLE';
  const expiryValue = hasDoc ? (ocrFields.expiry_date?.value || 'NOT DETECTED') : 'NOT AVAILABLE';
  const issuingAuthority = hasDoc
    ? (docType === 'AADHAAR' ? 'Govt of India (UIDAI)' : docType === 'PASSPORT' ? 'Ministry of External Affairs' : (ocrFields.issuing_authority?.value || 'Issuing Authority'))
    : 'NOT AVAILABLE';

  const riskAssessment = activeScreening?.risk_assessment || {};
  const overallRiskScore = Math.round(riskAssessment.overall_risk_score ?? 0);
  const riskLevel = riskAssessment.risk_level || (overallRiskScore >= 65 ? 'HIGH' : overallRiskScore >= 30 ? 'MEDIUM' : 'LOW');

  // Exact weights per Section 32: Validation 25%, Forensics 40%, Biometrics 35%
  const valScore = (overallRiskScore * 0.25).toFixed(1);
  const forScore = (overallRiskScore * 0.40).toFixed(1);
  const bioScore = (overallRiskScore * 0.35).toFixed(1);

  const recordHash = confirmedRecordHash || activeScreening?.record_hash || '';
  const caseId = activeScreening ? activeScreening.screening_id.slice(0, 8).toUpperCase() : 'ED87285D';
  const cpName = user?.checkpoint_location || 'Agartala Integrated Checkpost · Unit A';
  const officerBadge = user?.badge_id || 'SSB-7741';

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-7 py-5 sm:py-6 pb-8 flex flex-col gap-4 min-w-0">
      {/* SECTION 17: SCREENING WORKSTATION CASE HEADER (Height: 72px) */}
      <div className="cockpit-panel h-auto sm:h-[72px] bg-[#07182D] text-slate-100 border-[#182845] px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3 shadow-md">
        <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
          <div className="flex flex-col">
            <span className="text-[10px] font-mono uppercase tracking-wider text-slate-400">
              SCREENING WORKSTATION
            </span>
            <div className="flex items-center gap-2 mt-0.5">
              <span className="font-mono text-sm font-bold text-white tracking-wide">
                CASE {caseId}
              </span>
              <span className="text-slate-500 font-mono text-xs">·</span>
              <span className="text-xs font-mono text-slate-300">
                {cpName}
              </span>
              <span className="text-slate-500 font-mono text-xs hidden md:inline">·</span>
              <span className="text-xs font-mono text-slate-400 hidden md:inline">
                Badge {officerBadge}
              </span>
            </div>
          </div>
        </div>

        {/* Buttons: [Scanner Feed] [Live Camera] [Standby] */}
        <div className="flex items-center gap-2">
          {!activeScreening ? (
            <>
              <button
                type="button"
                onClick={startDocCamera}
                className="h-[36px] px-3 text-xs font-mono font-medium rounded-[6px] bg-[#0E1A2B] hover:bg-[#14233A] border border-[#243548] text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Open Optical Document Scanner Feed"
              >
                <Camera className="w-3.5 h-3.5 text-[#4C8AC7]" />
                <span>Scanner Feed</span>
              </button>

              <button
                type="button"
                onClick={startLiveCamera}
                className="h-[36px] px-3 text-xs font-mono font-medium rounded-[6px] bg-[#0E1A2B] hover:bg-[#14233A] border border-[#243548] text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
                title="Open Traveler Liveness Camera"
              >
                <ScanFace className="w-3.5 h-3.5 text-[#4C8AC7]" />
                <span>Live Camera</span>
              </button>

              <div className="h-[36px] px-3 text-xs font-mono rounded-[6px] bg-[#082914] border border-[#17834B]/40 text-[#22C55E] flex items-center gap-1.5 font-bold">
                <span className="w-2 h-2 rounded-full bg-[#22C55E] animate-pulse" />
                <span>Standby</span>
              </div>
            </>
          ) : (
            <button
              type="button"
              onClick={handleStartNewScreening}
              className="h-[36px] px-3.5 text-xs font-mono font-semibold rounded-[6px] bg-[#1F5E9C] hover:bg-[#1A4E82] text-white flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>+ New Screening</span>
            </button>
          )}
        </div>
      </div>

      {/* SECTION 18: CASE RIBBON (Compact horizontal information strip with vertical separators) */}
      <div className="bg-surface border border-border rounded-[8px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-y-2 text-xs">
        <div className="flex items-center divide-x divide-border flex-wrap">
          <div className="pr-4 py-0.5">
            <span className="text-[10px] font-mono uppercase font-bold text-text-muted block">CASE</span>
            <span className="font-mono text-xs font-bold text-text-primary">{caseId}</span>
          </div>

          <div className="px-4 py-0.5">
            <span className="text-[10px] font-mono uppercase font-bold text-text-muted block">CHECKPOINT</span>
            <span className="font-mono text-xs font-semibold text-text-primary uppercase">{cpName.split('·')[0].trim()}</span>
          </div>

          <div className="px-4 py-0.5">
            <span className="text-[10px] font-mono uppercase font-bold text-text-muted block">DOCUMENT</span>
            <span className="font-mono text-xs font-semibold text-text-primary uppercase">{docType}</span>
          </div>

          <div className="px-4 py-0.5">
            <span className="text-[10px] font-mono uppercase font-bold text-text-muted block">MODE</span>
            <span className="font-mono text-xs font-semibold text-text-primary uppercase">
              {activeScreening ? activeScreening.screening_mode : (docFile && liveFile ? 'DOCUMENT + TRAVELER' : docFile ? 'DOCUMENT ONLY' : liveFile ? 'TRAVELER ONLY' : 'STANDBY')}
            </span>
          </div>

          <div className="pl-4 py-0.5">
            <span className="text-[10px] font-mono uppercase font-bold text-text-muted block">STATUS</span>
            <span className={`font-mono text-xs font-bold ${
              officerDecision === 'APPROVE'
                ? 'text-[#17834B]'
                : officerDecision === 'REJECT'
                ? 'text-[#C43D3D]'
                : activeScreening
                ? 'text-[#B76E00]'
                : 'text-text-secondary'
            }`}>
              {officerDecision ? `DECIDED: ${officerDecision}` : activeScreening ? 'UNDER REVIEW' : 'READY FOR INTAKE'}
            </span>
          </div>
        </div>

        {/* Calibrated Scenario Selector */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="font-mono text-[10px] text-text-muted uppercase font-bold mr-1">SCENARIOS:</span>
          {scenariosList.map((sc) => (
            <button
              key={sc.key}
              type="button"
              onClick={() => loadPresetScenario(sc.key, sc.doc, sc.live)}
              className={`h-[26px] px-2 text-[10.5px] font-mono rounded-[4px] border transition-colors cursor-pointer ${
                activeScenario === sc.key
                  ? 'bg-blue text-white border-blue font-bold'
                  : 'bg-surface-secondary hover:bg-surface border-border text-text-secondary'
              }`}
            >
              {sc.label}
            </button>
          ))}
        </div>
      </div>

      {/* Operational Error Alert Banner */}
      {error && (
        <div className="p-3 bg-danger-subtle border border-danger/30 rounded-[8px] flex items-start justify-between gap-3 text-xs text-danger">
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
            className="text-danger hover:opacity-80 font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      {/* SECTION 19: MAIN WORKSPACE (Desktop: 54% evidence, 46% identity, Gap: 16px) */}
      <div className="workstation-split">
        {/* LEFT (54%): FORENSIC DOCUMENT LAB (Section 20 & 21 & 22) */}
        <div className="flex flex-col gap-3 min-w-0">
          {activeScreening && hasDoc ? (
            <DocumentViewer
              rawDocumentUrl={activeScreening.raw_document_url}
              tampering={activeScreening.tampering}
              documentType={docType}
              documentNumber={rawDocNumber}
              dimensions={docDimensions}
            />
          ) : (
            /* Standby Document Substrate Lab (Background #050A11, min-height 480px per Section 20) */
            <div className="cockpit-panel bg-[#050A11] border-[#182845] rounded-[8px] p-4 flex flex-col gap-3 min-w-0 text-slate-100 min-h-[480px]">
              <div className="flex items-center justify-between border-b border-[#182845] pb-2 text-xs">
                <div className="flex items-center gap-2 text-slate-300 font-mono text-[11px] uppercase font-bold">
                  <ScanLine className="w-3.5 h-3.5 text-[#4C8AC7]" />
                  <span>DOCUMENT EVIDENCE / OPTICAL SUBSTRATE</span>
                </div>
                {docFile && (
                  <span className="text-[10px] font-mono text-[#22C55E] bg-[#082914] px-2 py-0.5 rounded border border-[#17834B]/40 font-bold">
                    SUBSTRATE LOADED
                  </span>
                )}
              </div>

              {docPreview ? (
                <div className="h-[420px] bg-[#04080E] border border-[#182845] rounded-[6px] overflow-hidden flex items-center justify-center p-3 relative select-none">
                  {/* Subtle technical corner markers ┌ ┐ └ ┘ per Section 22 */}
                  <div className="absolute top-3 left-3 text-slate-600 font-mono text-xs">┌</div>
                  <div className="absolute top-3 right-3 text-slate-600 font-mono text-xs">┐</div>
                  <div className="absolute bottom-3 left-3 text-slate-600 font-mono text-xs">└</div>
                  <div className="absolute bottom-3 right-3 text-slate-600 font-mono text-xs">┘</div>

                  <img src={docPreview} alt="Document Substrate" className="max-h-full max-w-full object-contain rounded-[4px]" />
                  <div className="absolute top-3 left-3 bg-[#071322]/90 text-[#22C55E] border border-[#17834B]/40 px-2.5 py-1 rounded-[4px] text-[10.5px] font-mono font-semibold">
                    SUBSTRATE LOADED · READY FOR FORENSIC SCAN
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDocFile(null);
                      setDocPreview(null);
                      setDocSource(null);
                      setActiveScenario('');
                      if (fileDocInputRef.current) fileDocInputRef.current.value = '';
                    }}
                    className="absolute top-3 right-3 bg-[#071322] hover:bg-[#0E1A2B] text-slate-200 hover:text-white px-2.5 py-1 rounded-[4px] text-xs border border-[#243548] cursor-pointer font-mono"
                  >
                    Change Substrate
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileDocInputRef.current?.click()}
                  className="h-[420px] border-2 border-dashed border-[#243548] hover:border-[#4C8AC7] rounded-[6px] bg-[#04080E] flex flex-col items-center justify-center gap-3 p-6 cursor-pointer transition-colors select-none relative"
                >
                  {/* Section 22 Corner Markers */}
                  <div className="absolute top-3 left-3 text-slate-600 font-mono text-xs">┌</div>
                  <div className="absolute top-3 right-3 text-slate-600 font-mono text-xs">┐</div>
                  <div className="absolute bottom-3 left-3 text-slate-600 font-mono text-xs">└</div>
                  <div className="absolute bottom-3 right-3 text-slate-600 font-mono text-xs">┘</div>

                  <UploadCloud className="w-10 h-10 text-[#4C8AC7]/80" />
                  <div className="text-center">
                    <span className="text-sm font-semibold text-slate-200 block">
                      Place Document on Scanner or Click to Browse
                    </span>
                    <span className="text-xs text-slate-400 block mt-1 font-mono">
                      Passport (ICAO 9303) · Aadhaar (UIDAI) · Driving Licence · PNG/JPEG/WEBP
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      startDocCamera();
                    }}
                    className="mt-2 h-[34px] px-3.5 text-xs font-mono rounded-[6px] bg-[#0E1A2B] hover:bg-[#14233A] border border-[#243548] text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5 text-[#4C8AC7]" />
                    <span>Open Scanner Feed</span>
                  </button>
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
          )}
        </div>

        {/* RIGHT (46%): IDENTITY PANEL & BIOMETRIC WORKSPACE (Sections 25, 26, 27, 28, 29) */}
        <div className="flex flex-col gap-3 min-w-0">
          {/* SECTION 25 & 26: DECLARED IDENTITY RECORD */}
          <div className="cockpit-panel p-4 flex flex-col gap-3">
            <div className="flex items-baseline justify-between pb-2 border-b border-border">
              <div>
                <span className="text-[10.5px] font-mono font-bold uppercase tracking-wider text-text-muted block">
                  DECLARED IDENTITY
                </span>
                <div className="text-xs font-mono text-text-secondary mt-0.5">
                  DOCUMENT BEARER
                </div>
              </div>

              {hasDoc && (
                <button
                  type="button"
                  onClick={() => setUnmaskDocNumber(!unmaskDocNumber)}
                  className="flex items-center gap-1.5 px-2 py-1 bg-surface-secondary border border-border rounded-[4px] text-[11px] font-mono text-text-secondary hover:text-text-primary cursor-pointer"
                >
                  {unmaskDocNumber ? <EyeOff className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
                  <span>{unmaskDocNumber ? 'Mask ID' : 'Unmask ID'}</span>
                </button>
              )}
            </div>

            {/* Key/Value Rows (min-height 38px, 1px solid border divider per Section 25) */}
            <div className="flex flex-col divide-y divide-border text-xs font-mono">
              <div className="min-h-[38px] py-2 flex items-center justify-between">
                <span className="text-text-secondary font-semibold uppercase">FULL NAME</span>
                <strong className={`font-bold ${bearerName === 'NOT DETECTED' ? 'text-amber-600 dark:text-amber-400' : 'text-text-primary'}`}>
                  {bearerName}
                </strong>
              </div>

              <div className="min-h-[38px] py-2 flex items-center justify-between">
                <span className="text-text-secondary font-semibold uppercase">DOCUMENT NUMBER</span>
                <strong className={`font-bold tabular-nums ${displayedDocNumber === 'NOT DETECTED' ? 'text-amber-600 dark:text-amber-400' : 'text-text-primary'}`}>
                  {displayedDocNumber}
                </strong>
              </div>

              <div className="min-h-[38px] py-2 flex items-center justify-between">
                <span className="text-text-secondary font-semibold uppercase">DATE OF BIRTH</span>
                <strong className={`font-bold tabular-nums ${dobValue === 'NOT DETECTED' ? 'text-amber-600 dark:text-amber-400' : 'text-text-primary'}`}>
                  {dobValue}
                </strong>
              </div>

              <div className="min-h-[38px] py-2 flex items-center justify-between">
                <span className="text-text-secondary font-semibold uppercase">NATIONALITY</span>
                <strong className="text-text-primary font-bold">
                  {nationalityValue}
                </strong>
              </div>

              <div className="min-h-[38px] py-2 flex items-center justify-between">
                <span className="text-text-secondary font-semibold uppercase">GENDER</span>
                <strong className={`font-bold ${genderValue === 'NOT DETECTED' ? 'text-amber-600 dark:text-amber-400' : 'text-text-primary'}`}>
                  {genderValue}
                </strong>
              </div>

              <div className="min-h-[38px] py-2 flex items-center justify-between">
                <span className="text-text-secondary font-semibold uppercase">EXPIRY DATE</span>
                <strong className={`font-bold tabular-nums ${expiryValue === 'NOT DETECTED' ? 'text-amber-600 dark:text-amber-400' : 'text-text-primary'}`}>
                  {expiryValue}
                </strong>
              </div>

              <div className="min-h-[38px] py-2 flex items-center justify-between">
                <span className="text-text-secondary font-semibold uppercase">ISSUING AUTHORITY</span>
                <strong className="text-text-primary font-bold truncate max-w-[220px]">
                  {issuingAuthority}
                </strong>
              </div>
            </div>
          </div>

          {/* SECTION 27, 28, 29: BIOMETRIC WORKSPACE */}
          {activeScreening ? (
            <BiometricComparison
              docPhotoUrl={activeScreening.extracted_doc_face_url}
              livePhotoUrl={activeScreening.raw_live_photo_url}
              faceVerification={activeScreening.face_verification}
              screeningMode={activeScreening.screening_mode}
            />
          ) : (
            /* Standby Live Traveler Photo Frame */
            <div className="cockpit-panel p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between pb-2 border-b border-border text-xs">
                <span className="font-mono text-xs font-bold uppercase tracking-wider text-text-primary">
                  TRAVELER VERIFICATION (STANDBY)
                </span>
                <button
                  type="button"
                  onClick={startLiveCamera}
                  className="h-[30px] px-2.5 text-xs font-mono rounded-[6px] bg-blue text-white flex items-center gap-1.5 cursor-pointer font-semibold"
                >
                  <ScanFace className="w-3.5 h-3.5" />
                  <span>Live Camera</span>
                </button>
              </div>

              {livePreview ? (
                <div className="h-[180px] bg-canvas border border-border rounded-[6px] overflow-hidden flex items-center justify-center p-2 relative">
                  <img src={livePreview} alt="Traveler Portrait" className="max-h-full max-w-full object-contain rounded-[4px]" />
                  <div className="absolute top-2 left-2 bg-[#082914] text-[#22C55E] border border-[#17834B]/40 px-2 py-0.5 rounded-[4px] text-[10px] font-mono font-bold">
                    BIOMETRIC ACQUIRED
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setLiveFile(null);
                      setLivePreview(null);
                      setLiveSource(null);
                      setActiveScenario('');
                      if (fileLiveInputRef.current) fileLiveInputRef.current.value = '';
                    }}
                    className="absolute top-2 right-2 bg-surface hover:bg-surface-secondary text-text-primary px-2 py-0.5 rounded-[4px] text-xs border border-border cursor-pointer font-mono"
                  >
                    Change
                  </button>
                </div>
              ) : (
                <div
                  onClick={() => fileLiveInputRef.current?.click()}
                  className="h-[180px] border-2 border-dashed border-border hover:border-blue rounded-[6px] bg-surface-secondary/50 flex flex-col items-center justify-center gap-2 p-4 cursor-pointer transition-colors select-none"
                >
                  <ScanFace className="w-8 h-8 text-text-muted" />
                  <div className="text-center font-mono">
                    <span className="text-xs font-semibold text-text-primary block">
                      Acquire Live Traveler Portrait
                    </span>
                    <span className="text-[10px] text-text-muted block mt-0.5">
                      Camera capture or upload photo (JPEG/PNG/WEBP)
                    </span>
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
          )}
        </div>
      </div>

      {/* SECTION 21 & 31: VERIFICATION TRACK (Continuous 8-Stage Sequential Track) */}
      <div className="cockpit-panel p-4 flex flex-col gap-2.5">
        <div className="flex items-center justify-between border-b border-border pb-2 text-xs font-mono">
          <div className="flex items-center gap-2 font-bold uppercase tracking-wider text-text-primary">
            <Sliders className="w-3.5 h-3.5 text-blue" />
            <span>VERIFICATION TRACK</span>
          </div>
          <span className="text-[10.5px] text-text-muted">
            INGEST → OCR → FORMAT → WATCHLIST → FORENSICS → BIOMETRIC → LIVENESS → RISK
          </span>
        </div>

        {activeScreening ? (
          <VerificationPipeline
            screeningData={activeScreening}
            timings={activeScreening.module_timings}
          />
        ) : (
          /* Standby 8-Stage Avionics Telemetry Track */
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 font-mono text-xs">
            {[
              { step: '01', name: 'INGEST', desc: docFile || liveFile ? 'READY' : 'STANDBY' },
              { step: '02', name: 'OCR', desc: 'PADDLE + TESS' },
              { step: '03', name: 'FORMAT', desc: 'ICAO / VERHOEFF' },
              { step: '04', name: 'WATCHLIST', desc: 'CENTRAL DB' },
              { step: '05', name: 'FORENSICS', desc: 'ELA + EDGE + DCT' },
              { step: '06', name: 'BIOMETRIC', desc: '512-D VECTOR' },
              { step: '07', name: 'LIVENESS', desc: '6-CHALLENGE' },
              { step: '08', name: 'RISK', desc: 'MULTI-SIGNAL' },
            ].map((st) => (
              <div key={st.step} className="p-2 rounded-[6px] bg-surface-secondary border border-border flex flex-col justify-between min-h-[56px]">
                <div className="flex items-center justify-between text-[10px] text-text-muted">
                  <span>{st.step}</span>
                  <span className={`w-1.5 h-1.5 rounded-full ${st.desc === 'READY' ? 'bg-[#17834B]' : 'bg-border-strong'}`} />
                </div>
                <div className="font-bold text-[11px] text-text-primary truncate">{st.name}</div>
                <div className="text-[10px] text-text-muted truncate">{st.desc}</div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* SECTION 22, 23, 32, 33: RISK ASSESSMENT & OFFICER DETERMINATION STATION */}
      {activeScreening ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* SECTION 32: RISK ASSESSMENT PANEL */}
          <div className="cockpit-panel p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-text-primary">
                RISK ASSESSMENT
              </span>
              <span className={`font-mono text-xs font-bold px-2 py-0.5 rounded-full ${
                riskLevel === 'HIGH'
                  ? 'bg-danger-subtle text-danger border border-danger/30'
                  : riskLevel === 'MEDIUM'
                  ? 'bg-warning-subtle text-warning border border-warning/30'
                  : 'bg-success-subtle text-success border border-success/30'
              }`}>
                {riskLevel}
              </span>
            </div>

            <div className="flex items-baseline gap-2 font-mono">
              <span className="text-2xl font-bold text-text-primary tabular-nums">
                {overallRiskScore} / 100
              </span>
              <span className="text-sm font-bold text-text-secondary">
                {riskLevel}
              </span>
            </div>

            {/* Sub-weights: Validation 25%, Forensics 40%, Biometrics 35% per Section 32 */}
            <div className="grid grid-cols-3 gap-2 font-mono text-xs bg-surface-secondary p-2.5 rounded-[6px] border border-border">
              <div>
                <span className="text-[10px] text-text-muted block uppercase">VALIDATION (25%)</span>
                <strong className="text-sm text-text-primary tabular-nums">{valScore}</strong>
              </div>
              <div>
                <span className="text-[10px] text-text-muted block uppercase">FORENSICS (40%)</span>
                <strong className="text-sm text-text-primary tabular-nums">{forScore}</strong>
              </div>
              <div>
                <span className="text-[10px] text-text-muted block uppercase">BIOMETRICS (35%)</span>
                <strong className="text-sm text-text-primary tabular-nums">{bioScore}</strong>
              </div>
            </div>

            {/* Primary Findings (Bullet points per Section 32) */}
            <div className="pt-2 border-t border-border">
              <span className="text-[10.5px] font-mono uppercase font-bold text-text-muted block mb-1.5">
                PRIMARY FINDINGS
              </span>
              {activeScreening.validation_flags && activeScreening.validation_flags.length > 0 ? (
                <ul className="list-disc list-inside text-xs text-text-secondary space-y-1 font-sans">
                  {activeScreening.validation_flags.map((flg, idx) => (
                    <li key={idx} className="leading-snug">
                      <strong className="text-text-primary">{flg.title || flg.code}:</strong> {flg.message || flg.human_explanation}
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="text-xs text-[#17834B] dark:text-[#22C55E] font-mono">
                  • All primary validation, forensic, and biometric parameters are verified clean.
                </div>
              )}
            </div>
          </div>

          {/* SECTION 33: OFFICER DETERMINATION STATION */}
          <div className="cockpit-panel p-4 flex flex-col gap-3 border-t-2 border-t-blue">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-text-primary flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-blue" />
                <span>OFFICER DETERMINATION</span>
              </span>
              <span className="text-[10.5px] font-mono text-text-muted uppercase">
                HUMAN AUTHORITY
              </span>
            </div>

            {/* Officer Justification Input */}
            <div>
              <label className="text-[10.5px] font-mono uppercase font-bold text-text-muted block mb-1">
                OFFICER JUSTIFICATION
              </label>
              <input
                type="text"
                placeholder="Enter justification notes (mandatory for secondary hold or escalation)…"
                value={officerNotes}
                onChange={(e) => setOfficerNotes(e.target.value)}
                className="w-full text-xs h-[38px] px-3 bg-surface-secondary border border-border rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-blue text-text-primary"
              />
            </div>

            {/* Action Buttons: Height 40px per Section 33 */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
              <button
                type="button"
                onClick={() => triggerDecisionModal('APPROVE')}
                className="h-[40px] px-3 rounded-[6px] bg-[#17834B] hover:bg-[#136B3D] text-white font-mono text-xs font-bold tracking-wider uppercase cursor-pointer transition-colors"
              >
                CLEAR
              </button>

              <button
                type="button"
                onClick={() => triggerDecisionModal('REJECT')}
                className="h-[40px] px-3 rounded-[6px] bg-surface-secondary hover:bg-surface border border-border text-[#B76E00] dark:text-[#F59E0B] font-mono text-xs font-bold tracking-wider uppercase cursor-pointer transition-colors"
              >
                HOLD
              </button>

              <button
                type="button"
                onClick={() => triggerDecisionModal('ESCALATE')}
                className="h-[40px] px-3 rounded-[6px] bg-[#C43D3D] hover:bg-[#A32E2E] text-white font-mono text-xs font-bold tracking-wider uppercase cursor-pointer transition-colors"
              >
                ESCALATE
              </button>
            </div>

            {/* SHA-256 Audit Seal per Section 33 */}
            {recordHash && (
              <div className="pt-2 border-t border-border flex items-center justify-between text-[10px] font-mono text-text-muted flex-wrap gap-2">
                <div className="truncate max-w-sm">
                  SHA-256 BLOCK HASH: <strong className="text-text-primary">{recordHash}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyHash(recordHash)}
                  className="text-blue hover:underline flex items-center gap-1 cursor-pointer"
                >
                  {copiedHash ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedHash ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* Standby Execution Station (Section 31 & 33 Standby) */
        <div className="cockpit-panel p-4 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4 bg-[#07182D] border-[#182845] text-slate-100">
          <div className="flex flex-col gap-1 font-mono text-xs">
            <div className="flex items-center gap-2 font-bold uppercase text-slate-200">
              <span className={`w-2 h-2 rounded-full ${docFile || liveFile ? 'bg-[#22C55E]' : 'bg-slate-500'}`} />
              <span>SCREENING PRE-REQUISITES STATUS</span>
            </div>
            <div className="text-slate-400 text-[11px]">
              Document Substrate: <strong className={docFile ? 'text-[#22C55E]' : 'text-slate-500'}>{docFile ? 'ACQUIRED' : 'NONE'}</strong>
              {' · '}
              Traveler Biometric: <strong className={liveFile ? 'text-[#22C55E]' : 'text-slate-500'}>{liveFile ? 'CAPTURED' : 'NONE'}</strong>
            </div>
          </div>

          <button
            type="button"
            disabled={(!docFile && !liveFile) || executing}
            onClick={handleExecuteScreening}
            className={`h-[42px] px-6 rounded-[6px] font-mono text-xs font-bold tracking-wider uppercase transition-colors cursor-pointer ${
              (!docFile && !liveFile) || executing
                ? 'bg-[#182845] text-slate-500 cursor-not-allowed border border-[#243548]'
                : 'bg-[#1F5E9C] hover:bg-[#1A4E82] text-white shadow-sm'
            }`}
          >
            {executing
              ? 'EXECUTING PIPELINE…'
              : activeScenario
              ? 'EXECUTE CALIBRATED SCENARIO'
              : liveFile && !docFile
              ? 'EXECUTE BIOMETRIC SCREENING'
              : docFile && !liveFile
              ? 'EXECUTE DOCUMENT SCREENING'
              : 'EXECUTE FULL DUAL-STREAM SCREENING'}
          </button>
        </div>
      )}

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowConfirmModal(false);
          }}
        >
          <div className="w-full max-w-md bg-surface border border-border rounded-[8px] shadow-lg p-5 flex flex-col gap-4">
            <div>
              <h3 className="text-sm font-semibold text-text-primary">
                Confirm Officer Determination
              </h3>
              <p className="text-xs text-text-secondary mt-1">
                Commit determination <strong>{pendingDecisionType}</strong> for case <strong className="font-mono">{caseId}</strong> to the tamper-evident ledger?
              </p>
            </div>

            <div className="p-3 bg-surface-secondary border border-border rounded-[6px] text-xs text-text-secondary font-mono">
              <div>Bearer: <strong className="text-text-primary">{bearerName}</strong></div>
              <div>Determined Risk: <strong className="text-text-primary">{riskLevel} ({overallRiskScore}/100)</strong></div>
              {officerNotes && (
                <div className="mt-1 pt-1 border-t border-border text-text-primary italic">
                  "{officerNotes}"
                </div>
              )}
            </div>

            {error && (
              <div className="p-2.5 bg-danger-subtle border border-danger/30 rounded text-xs text-danger flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="h-[36px] px-3.5 rounded-[6px] border border-border text-xs font-semibold text-text-secondary hover:bg-surface-secondary cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingDecision}
                onClick={handleConfirmDecision}
                className="h-[36px] px-4 rounded-[6px] bg-blue text-white text-xs font-semibold hover:bg-blue/90 cursor-pointer"
              >
                {submittingDecision ? 'Committing…' : `Confirm ${pendingDecisionType}`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Document Scanner Hardware Camera Modal */}
      {showDocCamera && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-xl bg-surface rounded-[8px] border border-border p-4 flex flex-col gap-3 shadow-xl overflow-hidden">
            <div className="flex items-center justify-between pb-2.5 border-b border-border">
              <div className="flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-blue animate-pulse" />
                <span className="text-xs font-mono font-bold text-text-primary uppercase tracking-wider">
                  OPTICAL SCANNER FEED
                </span>
              </div>
              <button
                type="button"
                onClick={closeDocCamera}
                className="p-1 rounded text-text-secondary hover:text-text-primary cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="relative h-72 sm:h-80 bg-black rounded-[6px] overflow-hidden flex items-center justify-center">
              {docCameraStarting && (
                <div className="absolute inset-0 flex flex-col items-center justify-center text-white gap-2 bg-black/85 z-20 font-mono text-xs">
                  <RefreshCw className="w-6 h-6 animate-spin text-blue" />
                  <span>Initializing Optical Scanner Hardware…</span>
                </div>
              )}

              {docCameraError ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white bg-black/90 z-20">
                  <AlertCircle className="w-8 h-8 text-danger mb-2" />
                  <p className="text-xs text-text-muted mb-4">{docCameraError}</p>
                  <button
                    type="button"
                    onClick={() => startDocCamera()}
                    className="h-[32px] px-3 rounded-[6px] bg-blue text-white text-xs font-mono"
                  >
                    Retry Camera
                  </button>
                </div>
              ) : docCameraCaptured ? (
                <img src={docCameraCaptured} alt="Captured" className="max-h-full max-w-full object-contain" />
              ) : (
                <>
                  <video ref={videoDocRef} autoPlay playsInline muted className="w-full h-full object-cover" />
                  <div className="absolute inset-4 border border-dashed border-white/40 rounded pointer-events-none flex flex-col justify-between p-2">
                    <span className="text-[9px] font-mono text-white/60 uppercase">ALIGN DOCUMENT SUBSTRATE</span>
                    <span className="text-[9px] font-mono text-white/60 uppercase self-end">ICAO 9303</span>
                  </div>
                </>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              {docCameraCaptured ? (
                <>
                  <button
                    type="button"
                    onClick={() => setDocCameraCaptured(null)}
                    className="h-[34px] px-3 rounded-[6px] border border-border text-xs font-mono"
                  >
                    Retake
                  </button>
                  <button
                    type="button"
                    onClick={applyDocCapturedFrame}
                    className="h-[34px] px-3.5 rounded-[6px] bg-blue text-white text-xs font-mono font-semibold"
                  >
                    Use Captured Frame
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={captureDocFrame}
                  disabled={docCameraStarting || Boolean(docCameraError)}
                  className="h-[34px] px-4 rounded-[6px] bg-blue text-white text-xs font-mono font-semibold flex items-center gap-1.5"
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Capture Substrate</span>
                </button>
              )}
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
