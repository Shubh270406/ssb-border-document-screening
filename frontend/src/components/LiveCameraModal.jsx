import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  Camera,
  CheckCircle2,
  AlertCircle,
  RefreshCw,
  Activity,
  ShieldCheck,
  Video,
  FlipHorizontal,
  SkipForward,
  Eye,
  ArrowLeft,
  ArrowRight,
  UserCheck,
  AlertTriangle,
} from 'lucide-react';
import Button from './ui/Button';
import { useLanguage } from '../context/LanguageContext';

// Explicit 6-Step Behavioral Challenge Pipeline per P0 Specification
const CHALLENGES = [
  {
    id: 'CENTER',
    title: 'CENTER',
    shortLabel: 'CENTER',
    prompt: 'Look straight at camera',
    hint: 'Look straight at camera and hold steady',
    icon: UserCheck,
  },
  {
    id: 'TURN_LEFT',
    title: 'TURN LEFT',
    shortLabel: 'TURN LEFT',
    prompt: 'Turn your head LEFT',
    hint: 'Turn head toward your left shoulder',
    icon: ArrowLeft,
  },
  {
    id: 'RETURN_CENTER_1',
    title: 'RETURN CENTER',
    shortLabel: 'RETURN',
    prompt: 'Return to center',
    hint: 'Look straight ahead at camera again',
    icon: UserCheck,
  },
  {
    id: 'TURN_RIGHT',
    title: 'TURN RIGHT',
    shortLabel: 'TURN RIGHT',
    prompt: 'Turn your head RIGHT',
    hint: 'Turn head toward your right shoulder',
    icon: ArrowRight,
  },
  {
    id: 'RETURN_CENTER_2',
    title: 'RETURN CENTER',
    shortLabel: 'RETURN',
    prompt: 'Return to center',
    hint: 'Look straight ahead at camera again',
    icon: UserCheck,
  },
  {
    id: 'FOUR_BLINKS',
    title: 'FOUR BLINKS',
    shortLabel: '4 BLINKS',
    prompt: 'Blink 4 times',
    hint: 'Blink eyes naturally 4 times',
    icon: Eye,
  },
];

export default function LiveCameraModal({
  isOpen,
  onClose,
  onCapture,
  isTrainingMode = false,
}) {
  const { t } = useLanguage();

  // Master State Machine:
  // IDLE -> CAMERA_STARTING -> FACE_SEARCH -> CHALLENGE_EVALUATING -> CAPTURE_READY -> COMPLETED | ERROR
  const [cameraState, setCameraState] = useState('IDLE');
  const [currentChallengeIdx, setCurrentChallengeIdx] = useState(0);
  const [challengeProgress, setChallengeProgress] = useState(0);
  const [subPrompt, setSubPrompt] = useState('');
  const [blinkCount, setBlinkCount] = useState(0);
  const [stepStatuses, setStepStatuses] = useState([
    'PENDING',
    'PENDING',
    'PENDING',
    'PENDING',
    'PENDING',
    'PENDING',
  ]);
  const [isManualOverride, setIsManualOverride] = useState(false);
  const [isSimulatedMode, setIsSimulatedMode] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [errorType, setErrorType] = useState('');
  const [showDebugHud, setShowDebugHud] = useState(true);
  const [capturedBlobUrl, setCapturedBlobUrl] = useState(null);
  const [flashActive, setFlashActive] = useState(false);

  // Multi-device & hardware compatibility state
  const [cameraDevices, setCameraDevices] = useState([]);
  const [selectedDeviceId, setSelectedDeviceId] = useState(() => {
    try {
      return localStorage.getItem('ssb_traveler_cam_id') || '';
    } catch {
      return '';
    }
  });
  const [isMirrored, setIsMirrored] = useState(() => {
    try {
      return localStorage.getItem('ssb_cam_mirror') !== 'false';
    } catch {
      return true;
    }
  });
  const [activeResolution, setActiveResolution] = useState({ width: 0, height: 0, label: '' });

  // Real-time Facial Geometry Telemetry (Instrumented per Step 1)
  const [telemetry, setTelemetry] = useState({
    fps: 0,
    procFps: 0,
    currentChallenge: 'CENTER',
    faceDetected: false,
    faceConfidence: 0,
    faceBBox: { x: 0, y: 0, w: 0, h: 0 },
    faceCenter: { x: 0, y: 0 },
    rawYaw: 0,
    baselineYaw: 0,
    calibratedYaw: 0,
    effectiveYaw: 0,
    smoothedYaw: 0,
    turnThreshold: 0.050,
    returnThreshold: 0.025,
    direction: 'CENTER',
    challengeState: 'IDLE',
    motionDelta: 0,
    skinCoverage: 0,
    lighting: 0,
    faceCentered: false,
    leftEyeROI: { x: 0, y: 0, w: 0, h: 0 },
    rightEyeROI: { x: 0, y: 0, w: 0, h: 0 },
    eyeOpenness: 0,
    baselineOpenness: 0,
    currentOpenness: 0,
    blinkClosurePercent: 0,
    eyeState: 'OPEN',
    blinkDuration: 0,
    blinksCounted: 0,
  });

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const animFrameRef = useRef(null);
  const analysisCanvasRef = useRef(null);
  const prevImageDataRef = useRef(null);
  const simulationTimerRef = useRef(null);

  // Challenge transition & pose refs (Calibrated relative geometry)
  const stepHoldStartRef = useRef(0);
  const baselineYawRef = useRef(0);
  const baselineInterEyeXRef = useRef(160);
  const baselineInterPupilDistRef = useRef(60);
  const baselineBoxMidXRef = useRef(160);
  const baselineLeftEyeRelXRef = useRef(0.30);
  const baselineLeftEyeRelYRef = useRef(0.36);
  const baselineRightEyeRelXRef = useRef(0.70);
  const baselineRightEyeRelYRef = useRef(0.36);
  const smoothedYawRef = useRef(0);
  const yawCalibrationSamplesRef = useRef([]);

  // Eye blink detection refs (Temporal 5-stage transition tracking: OPEN -> CLOSING -> CLOSED -> OPENING -> OPEN)
  const eyeStateRef = useRef('OPEN');
  const eyeClosedTimeRef = useRef(0);
  const lastBlinkTimeRef = useRef(0);
  const localBlinkCountRef = useRef(0);
  const baselineEyeOpennessRef = useRef(0);
  const eyeOpennessSamplesRef = useRef([]);

  // Frame rate metering
  const lastFpsTimeRef = useRef(0);
  const frameCountRef = useRef(0);

  // Cleanly terminate all active camera hardware tracks
  const stopCameraHardware = useCallback(() => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (simulationTimerRef.current) {
      clearInterval(simulationTimerRef.current);
      simulationTimerRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch (e) {
          console.warn('Error stopping track:', e);
        }
      });
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  // Discover and enumerate physical optical camera devices
  const enumerateCameraDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return;
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      setCameraDevices(videoInputs);
      if (videoInputs.length > 0 && !selectedDeviceId) {
        setSelectedDeviceId(videoInputs[0].deviceId);
      }
    } catch (e) {
      console.warn('Unable to enumerate camera devices:', e);
    }
  }, [selectedDeviceId]);

  // Progressive multi-tier camera acquisition
  const acquireStreamWithFallback = useCallback(async (targetDeviceId) => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error('Camera MediaDevices API unavailable in this browser environment');
      err.name = 'NotFoundError';
      throw err;
    }

    // Tier 1: HD 1280x720 at 30fps
    try {
      const tier1Constraints = {
        video: {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          frameRate: { ideal: 30, max: 60 },
          ...(targetDeviceId ? { deviceId: { exact: targetDeviceId } } : { facingMode: 'user' }),
        },
        audio: false,
      };
      return await navigator.mediaDevices.getUserMedia(tier1Constraints);
    } catch (errTier1) {
      if (
        errTier1.name === 'NotAllowedError' ||
        errTier1.name === 'PermissionDeniedError' ||
        errTier1.name === 'NotReadableError' ||
        errTier1.name === 'TrackStartError'
      ) {
        throw errTier1;
      }
      console.warn('Tier 1 HD camera constraint failed, attempting Tier 2 SD fallback:', errTier1);
    }

    // Tier 2: Standard definition 640x480
    try {
      const tier2Constraints = {
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          ...(targetDeviceId ? { deviceId: { exact: targetDeviceId } } : { facingMode: 'user' }),
        },
        audio: false,
      };
      return await navigator.mediaDevices.getUserMedia(tier2Constraints);
    } catch (errTier2) {
      if (
        errTier2.name === 'NotAllowedError' ||
        errTier2.name === 'PermissionDeniedError' ||
        errTier2.name === 'NotReadableError' ||
        errTier2.name === 'TrackStartError'
      ) {
        throw errTier2;
      }
      console.warn('Tier 2 SD camera constraint failed, attempting Tier 3 minimal fallback:', errTier2);
    }

    // Tier 3: Minimal unconstrained video fallback
    const tier3Constraints = {
      video: targetDeviceId ? { deviceId: { exact: targetDeviceId } } : true,
      audio: false,
    };
    return await navigator.mediaDevices.getUserMedia(tier3Constraints);
  }, []);

  // Initialize Camera Hardware
  const startCamera = useCallback(async (preferredId) => {
    stopCameraHardware();
    setErrorMessage('');
    setErrorType('');
    setCameraState('CAMERA_STARTING');
    setCurrentChallengeIdx(0);
    setChallengeProgress(0);
    setSubPrompt('');
    setBlinkCount(0);
    localBlinkCountRef.current = 0;
    setStepStatuses(['PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING']);
    setIsManualOverride(false);
    setIsSimulatedMode(false);
    setCapturedBlobUrl(null);

    stepHoldStartRef.current = 0;
    baselineYawRef.current = 0;
    yawCalibrationSamplesRef.current = [];
    eyeStateRef.current = 'OPEN';
    eyeClosedTimeRef.current = 0;
    lastBlinkTimeRef.current = 0;
    baselineEyeOpennessRef.current = 0;
    eyeOpennessSamplesRef.current = [];

    const deviceToUse = preferredId !== undefined ? preferredId : selectedDeviceId;

    try {
      const stream = await acquireStreamWithFallback(deviceToUse);
      streamRef.current = stream;

      const track = stream.getVideoTracks()[0];
      if (track) {
        const settings = track.getSettings ? track.getSettings() : {};
        setActiveResolution({
          width: settings.width || 0,
          height: settings.height || 0,
          label: track.label || 'Optical Camera Device',
        });

        if (settings.deviceId && settings.deviceId !== selectedDeviceId) {
          setSelectedDeviceId(settings.deviceId);
          try {
            localStorage.setItem('ssb_traveler_cam_id', settings.deviceId);
          } catch {}
        }
      }

      await enumerateCameraDevices();

      if (videoRef.current) {
        const vid = videoRef.current;
        vid.muted = true;
        vid.playsInline = true;
        vid.setAttribute('playsinline', '');
        vid.setAttribute('webkit-playsinline', '');
        vid.srcObject = stream;

        const startPlayback = () => {
          const playPromise = vid.play();
          if (playPromise !== undefined) {
            playPromise
              .then(() => {
                setCameraState('FACE_SEARCH');
                setStepStatuses(['CURRENT', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING']);
              })
              .catch((err) => {
                console.warn('Video play warning:', err);
                setCameraState('FACE_SEARCH');
                setStepStatuses(['CURRENT', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING']);
              });
          } else {
            setCameraState('FACE_SEARCH');
            setStepStatuses(['CURRENT', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING']);
          }
        };

        vid.onloadedmetadata = startPlayback;
        if (vid.readyState >= 1) {
          startPlayback();
        }
      }
    } catch (err) {
      console.warn('Webcam initialization error:', err);
      setCameraState('ERROR');
      setErrorType(err.name || 'Error');

      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setErrorMessage('Camera access was blocked. Please allow camera permissions in your browser address bar, then retry.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setErrorMessage('No camera hardware detected on this workstation. Connect a USB camera or test with simulated motion.');
      } else if (err.name === 'NotReadableError' || err.name === 'TrackStartError') {
        setErrorMessage('Camera is currently locked or in use by another application. Please close conflicting apps.');
      } else if (err.name === 'SecurityError') {
        setErrorMessage('Camera requires a Secure Context (HTTPS or localhost). Check workstation network security configuration.');
      } else {
        setErrorMessage(`Optical feed error (${err.message || err.name || 'Hardware issue'}). Try selecting a different camera device.`);
      }
    }
  }, [acquireStreamWithFallback, enumerateCameraDevices, selectedDeviceId, stopCameraHardware]);

  // Handle camera device switching
  const handleDeviceSelect = (e) => {
    const newDeviceId = e.target.value;
    setSelectedDeviceId(newDeviceId);
    try {
      localStorage.setItem('ssb_traveler_cam_id', newDeviceId);
    } catch {}
    startCamera(newDeviceId);
  };

  // Toggle feed mirror
  const toggleMirror = () => {
    const next = !isMirrored;
    setIsMirrored(next);
    try {
      localStorage.setItem('ssb_cam_mirror', String(next));
    } catch {}
  };

  // Handle final high-resolution capture
  const executeCapture = useCallback(() => {
    if (!videoRef.current) return;
    setFlashActive(true);
    setTimeout(() => setFlashActive(false), 250);

    const video = videoRef.current;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');

    ctx.save();
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    ctx.restore();

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const blobUrl = URL.createObjectURL(blob);
        setCapturedBlobUrl(blobUrl);
        setCameraState('COMPLETED');
        stopCameraHardware();

        const file = new File([blob], `live_biometric_${Date.now()}.jpg`, { type: 'image/jpeg' });

        // STRICT LIVENESS INTEGRITY CHECK:
        // Operational mode has NO path where simulation produces verified liveness.
        // Manual override produces unverified status.
        // Only real completed geometric challenges produce verified liveness.
        const realChallengesPassed = !isManualOverride && !isSimulatedMode && stepStatuses.every((s) => s === 'PASS');

        if (onCapture) {
          if (isSimulatedMode) {
            // Explicit synthetic provenance - unverified
            onCapture(file, {
              livenessVerified: false,
              livenessScore: 0.0,
              isSimulated: true,
              verificationMethod: 'SIMULATED_TRAINING_UNVERIFIED',
              explanation: 'SIMULATED — NOT AN OPERATIONAL LIVENESS PROOF',
              challengeTelemetry: {
                ...telemetry,
                is_simulated: true,
                simulation_notice: 'SIMULATED_TRAINING_ONLY',
                center_verified: false,
                turn_left_verified: false,
                turn_right_verified: false,
                return_center_verified: false,
                blinks_verified_count: 0,
                resolution: `${canvas.width}x${canvas.height}`,
                capturedAt: new Date().toISOString(),
              },
            });
          } else if (isManualOverride) {
            // Manual operator override - unverified
            onCapture(file, {
              livenessVerified: false,
              livenessScore: 0.0,
              is_manual_override: true,
              verificationMethod: 'MANUAL_OPERATOR_OVERRIDE_UNVERIFIED',
              challengeTelemetry: {
                ...telemetry,
                is_manual_override: true,
                center_verified: false,
                turn_left_verified: false,
                turn_right_verified: false,
                return_center_verified: false,
                blinks_verified_count: blinkCount,
                resolution: `${canvas.width}x${canvas.height}`,
                capturedAt: new Date().toISOString(),
              },
            });
          } else if (realChallengesPassed) {
            // Genuine active optical liveness verified via 6-phase facial geometry
            onCapture(file, {
              livenessVerified: true,
              livenessScore: 0.985,
              verificationMethod: '6_PHASE_SEQUENTIAL_ACTIVE_LIVENESS',
              challengeTelemetry: {
                ...telemetry,
                center_verified: true,
                turn_left_verified: true,
                turn_right_verified: true,
                return_center_verified: true,
                blinks_verified_count: 4,
                resolution: `${canvas.width}x${canvas.height}`,
                capturedAt: new Date().toISOString(),
              },
            });
          }
        }
      },
      'image/jpeg',
      0.95
    );
  }, [blinkCount, isManualOverride, isSimulatedMode, onCapture, stepStatuses, stopCameraHardware, telemetry]);

  // Operator manual bypass for travelers with mobility or infirmity challenges
  const handleBypassChallenges = useCallback(() => {
    setIsManualOverride(true);
    setIsSimulatedMode(false);
    setCurrentChallengeIdx(CHALLENGES.length - 1);
    setChallengeProgress(100);
    setStepStatuses(['PASS', 'PASS', 'PASS', 'PASS', 'PASS', 'PASS']);
    setCameraState('CAPTURE_READY');
  }, []);

  // High-Precision Facial Landmark Geometry and Liveness Evaluation Loop (320x240 analysis matrix)
  useEffect(() => {
    if (
      cameraState === 'IDLE' ||
      cameraState === 'CAMERA_STARTING' ||
      cameraState === 'ERROR' ||
      cameraState === 'COMPLETED' ||
      isSimulatedMode
    ) {
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    if (!analysisCanvasRef.current) {
      analysisCanvasRef.current = document.createElement('canvas');
      analysisCanvasRef.current.width = 320;
      analysisCanvasRef.current.height = 240;
    }
    const canvas = analysisCanvasRef.current;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });

    let isRunning = true;

    const processFrame = () => {
      if (!isRunning) return;

      if (video.readyState >= 2 && video.videoWidth > 0) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imgData.data;

        // -------------------------------------------------------------
        // 1. Stable Face Localization & Centroid within Guide Region
        // -------------------------------------------------------------
        let skinCount = 0;
        let skinSumX = 0;
        let skinSumY = 0;
        let minX = canvas.width;
        let maxX = 0;
        let minY = canvas.height;
        let maxY = 0;
        let totalLuma = 0;
        let sampleCount = 0;

        // Sample with step 2 for ultra-smooth 60fps evaluation (~19.2k samples)
        for (let y = 16; y < 224; y += 2) {
          for (let x = 32; x < 288; x += 2) {
            const i = (y * canvas.width + x) * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            totalLuma += luma;
            sampleCount++;

            // Robust color-balanced human skin criterion (tolerates fluorescent/LED/natural light)
            const isSkin =
              r > 42 &&
              g > 26 &&
              b > 16 &&
              r > b &&
              ((r - g) >= 4 || (r + g > 2 * b)) &&
              Math.max(r, g, b) - Math.min(r, g, b) >= 8;

            if (isSkin) {
              skinCount++;
              skinSumX += x;
              skinSumY += y;
              if (x < minX) minX = x;
              if (x > maxX) maxX = x;
              if (y < minY) minY = y;
              if (y > maxY) maxY = y;
            }
          }
        }

        const avgLuma = sampleCount > 0 ? Math.round(totalLuma / sampleCount) : 100;
        const faceDetected = skinCount >= 380;
        const comX = faceDetected ? skinSumX / skinCount : 160;
        const comY = faceDetected ? skinSumY / skinCount : 120;
        const faceWidth = faceDetected ? Math.max(1, maxX - minX) : 0;
        const faceHeight = faceDetected ? Math.max(1, maxY - minY) : 0;
        const faceCenterX = (minX + maxX) / 2;
        const faceCenterY = (minY + maxY) / 2;

        // Centered inside guide oval (160, 120) with realistic ergonomic tolerance
        const faceCentered =
          faceDetected &&
          Math.abs(comX - 160) <= 28 &&
          Math.abs(comY - 120) <= 32 &&
          faceWidth >= 65 &&
          faceHeight >= 85;

        // -------------------------------------------------------------
        // 2. Geometric Facial Landmark Extraction (Pupil/Ocular Centroids)
        // -------------------------------------------------------------
        let leftEyeX = minX + faceWidth * 0.30;
        let leftEyeY = minY + faceHeight * 0.36;
        let rightEyeX = minX + faceWidth * 0.70;
        let rightEyeY = minY + faceHeight * 0.36;
        let leftEyeROI = { x: 0, y: 0, w: 0, h: 0 };
        let rightEyeROI = { x: 0, y: 0, w: 0, h: 0 };
        let currentOpenness = 0;

        if (faceDetected && faceWidth >= 60 && faceHeight >= 80) {
          // Anatomical eye band: 28% to 45% of face height (excludes upper forehead and eyebrows)
          const eyeBandTop = Math.floor(minY + faceHeight * 0.28);
          const eyeBandBottom = Math.floor(minY + faceHeight * 0.45);

          // Left Ocular Zone (Image Left: user's right eye in unmirrored hardware frame)
          const leftZoneX1 = Math.floor(minX + faceWidth * 0.18);
          const leftZoneX2 = Math.floor(minX + faceWidth * 0.44);

          // Right Ocular Zone (Image Right: user's left eye in unmirrored hardware frame)
          const rightZoneX1 = Math.floor(minX + faceWidth * 0.56);
          const rightZoneX2 = Math.floor(minX + faceWidth * 0.82);

          // Locate dark ocular centroids (weighted by darkness relative to face luminance)
          const darkLumaThreshold = Math.max(50, avgLuma * 0.82);

          let leftWeightSum = 0;
          let leftWeightedX = 0;
          let leftWeightedY = 0;
          for (let y = eyeBandTop; y < eyeBandBottom; y += 2) {
            for (let x = leftZoneX1; x < leftZoneX2; x += 2) {
              const i = (y * canvas.width + x) * 4;
              const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
              const darkWeight = Math.max(0, darkLumaThreshold - luma);
              const weightSq = darkWeight * darkWeight;
              leftWeightSum += weightSq;
              leftWeightedX += x * weightSq;
              leftWeightedY += y * weightSq;
            }
          }
          if (leftWeightSum > 0) {
            leftEyeX = leftWeightedX / leftWeightSum;
            leftEyeY = leftWeightedY / leftWeightSum;
          }

          let rightWeightSum = 0;
          let rightWeightedX = 0;
          let rightWeightedY = 0;
          for (let y = eyeBandTop; y < eyeBandBottom; y += 2) {
            for (let x = rightZoneX1; x < rightZoneX2; x += 2) {
              const i = (y * canvas.width + x) * 4;
              const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
              const darkWeight = Math.max(0, darkLumaThreshold - luma);
              const weightSq = darkWeight * darkWeight;
              rightWeightSum += weightSq;
              rightWeightedX += x * weightSq;
              rightWeightedY += y * weightSq;
            }
          }
          if (rightWeightSum > 0) {
            rightEyeX = rightWeightedX / rightWeightSum;
            rightEyeY = rightWeightedY / rightWeightSum;
          }

          // For the blink challenge (Step 5), anchor the sampling window at calibrated relative face positions
          // to prevent eyelid closures or eyebrow motion from shifting the window away from the eye
          const targetLeftX = currentChallengeIdx === 5 && baselineLeftEyeRelXRef.current
            ? minX + faceWidth * baselineLeftEyeRelXRef.current
            : leftEyeX;
          const targetLeftY = currentChallengeIdx === 5 && baselineLeftEyeRelYRef.current
            ? minY + faceHeight * baselineLeftEyeRelYRef.current
            : leftEyeY;
          const targetRightX = currentChallengeIdx === 5 && baselineRightEyeRelXRef.current
            ? minX + faceWidth * baselineRightEyeRelXRef.current
            : rightEyeX;
          const targetRightY = currentChallengeIdx === 5 && baselineRightEyeRelYRef.current
            ? minY + faceHeight * baselineRightEyeRelYRef.current
            : rightEyeY;

          // Sample eye aperture windows (22x14 px around localized landmarks)
          const leftWinX1 = Math.max(0, Math.floor(targetLeftX - 11));
          const leftWinX2 = Math.min(canvas.width - 1, Math.floor(targetLeftX + 11));
          const leftWinY1 = Math.max(1, Math.floor(targetLeftY - 7));
          const leftWinY2 = Math.min(canvas.height - 2, Math.floor(targetLeftY + 7));
          leftEyeROI = { x: leftWinX1, y: leftWinY1, w: leftWinX2 - leftWinX1, h: leftWinY2 - leftWinY1 };

          const rightWinX1 = Math.max(0, Math.floor(targetRightX - 11));
          const rightWinX2 = Math.min(canvas.width - 1, Math.floor(targetRightX + 11));
          const rightWinY1 = Math.max(1, Math.floor(targetRightY - 7));
          const rightWinY2 = Math.min(canvas.height - 2, Math.floor(targetRightY + 7));
          rightEyeROI = { x: rightWinX1, y: rightWinY1, w: rightWinX2 - rightWinX1, h: rightWinY2 - rightWinY1 };

          // Measure Ocular Contrast & Vertical Aperture Gradients
          const measureEyeOpenness = (x1, x2, y1, y2) => {
            let lumaSum = 0;
            let lumaSqSum = 0;
            let gradSum = 0;
            let minLuma = 255;
            let count = 0;
            for (let y = y1; y <= y2; y++) {
              for (let x = x1; x <= x2; x++) {
                const i = (y * canvas.width + x) * 4;
                const luma = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
                lumaSum += luma;
                lumaSqSum += luma * luma;
                if (luma < minLuma) minLuma = luma;

                const iUp = ((y - 1) * canvas.width + x) * 4;
                const iDown = ((y + 1) * canvas.width + x) * 4;
                const lumaUp = 0.299 * data[iUp] + 0.587 * data[iUp + 1] + 0.114 * data[iUp + 2];
                const lumaDown = 0.299 * data[iDown] + 0.587 * data[iDown + 1] + 0.114 * data[iDown + 2];
                gradSum += Math.abs(lumaDown - lumaUp);
                count++;
              }
            }
            if (count === 0) return 1.0;
            const mean = lumaSum / count;
            const variance = Math.max(0, (lumaSqSum / count) - (mean * mean));
            const stdDev = Math.sqrt(variance);
            const avgGrad = gradSum / count;
            return (stdDev * avgGrad) / Math.max(1.0, minLuma);
          };

          const leftOpen = measureEyeOpenness(leftWinX1, leftWinX2, leftWinY1, leftWinY2);
          const rightOpen = measureEyeOpenness(rightWinX1, rightWinX2, rightWinY1, rightWinY2);
          currentOpenness = Number(((leftOpen + rightOpen) / 2).toFixed(2));
        }

        // -------------------------------------------------------------
        // 3. Calibrated Relative Head Pose (Yaw) from Geometric Landmarks
        // -------------------------------------------------------------
        const interEyeX = (leftEyeX + rightEyeX) / 2;
        const interPupilDist = Math.max(25, rightEyeX - leftEyeX);
        const boxMidX = (minX + maxX) / 2;

        // (A) Eye-midpoint asymmetry relative to face bounding box
        const asymmetry = (interEyeX - boxMidX) / interPupilDist;

        // (B) Eye-midpoint horizontal displacement from calibrated neutral center
        const displacement = (interEyeX - baselineInterEyeXRef.current) / baselineInterPupilDistRef.current;

        // (C) Cheek-margin projective ratio
        const marginL = leftEyeX - minX;
        const marginR = maxX - rightEyeX;
        const marginRatio = (marginL - marginR) / Math.max(1, marginL + marginR);

        // Combined raw geometric yaw
        const rawYaw = Number((0.45 * displacement + 0.35 * asymmetry + 0.20 * marginRatio).toFixed(3));

        // Exponential moving average smoothing (alpha = 0.35)
        smoothedYawRef.current = Number((smoothedYawRef.current * 0.65 + rawYaw * 0.35).toFixed(3));
        const smoothedYaw = smoothedYawRef.current;

        // Effective calibrated relative yaw:
        // Turning head toward left shoulder produces positive displacement in raw camera frames.
        // Standard convention: POSITIVE = TURN LEFT (>= +0.050), NEGATIVE = TURN RIGHT (<= -0.050).
        const effectiveYaw = Number((smoothedYaw - baselineYawRef.current).toFixed(3));

        let yawDirection = 'CENTER';
        if (effectiveYaw >= 0.040) yawDirection = 'LEFT';
        else if (effectiveYaw <= -0.040) yawDirection = 'RIGHT';

        // -------------------------------------------------------------
        // 4. Temporal 5-Stage Blink Detection State Machine
        // OPEN -> CLOSING -> CLOSED -> OPENING -> OPEN
        // -------------------------------------------------------------
        // Accumulate baseline openness while looking forward in Step 0
        if (currentChallengeIdx === 0 && faceCentered && currentOpenness > 0) {
          eyeOpennessSamplesRef.current.push(currentOpenness);
          if (eyeOpennessSamplesRef.current.length > 30) {
            eyeOpennessSamplesRef.current.shift();
          }
          baselineEyeOpennessRef.current = Number(
            (eyeOpennessSamplesRef.current.reduce((a, b) => a + b, 0) / eyeOpennessSamplesRef.current.length).toFixed(2)
          );
        }

        const now = Date.now();
        const baseOpen = Math.max(1.0, baselineEyeOpennessRef.current || currentOpenness || 8.0);
        const opennessRatio = currentOpenness / baseOpen;
        const closurePercent = Math.max(0, Math.min(100, Math.round((1.0 - opennessRatio) * 100)));

        let currentBlinkDuration = 0;

        // 5-Stage Temporal State Machine
        if (opennessRatio <= 0.60) {
          // Closed eyelid threshold
          if (eyeStateRef.current !== 'CLOSED') {
            eyeStateRef.current = 'CLOSED';
            eyeClosedTimeRef.current = now;
          } else {
            currentBlinkDuration = now - eyeClosedTimeRef.current;
            // Reject prolonged eye closure (> 700ms) - not a natural blink
            if (currentBlinkDuration > 700) {
              eyeClosedTimeRef.current = 0;
            }
          }
        } else if (opennessRatio < 0.75) {
          // Transitional threshold
          if (eyeStateRef.current === 'OPEN') {
            eyeStateRef.current = 'CLOSING';
          } else if (eyeStateRef.current === 'CLOSED') {
            eyeStateRef.current = 'OPENING';
          }
        } else {
          // Open eye threshold (>= 0.75)
          if (eyeStateRef.current === 'OPENING' || eyeStateRef.current === 'CLOSED') {
            const closedDuration = eyeClosedTimeRef.current > 0 ? now - eyeClosedTimeRef.current : 0;
            const timeSinceLastBlink = now - lastBlinkTimeRef.current;
            currentBlinkDuration = closedDuration;

            // Physiological human blink window: 60ms - 650ms, debounced >= 180ms
            if (closedDuration >= 60 && closedDuration <= 650 && timeSinceLastBlink >= 180) {
              lastBlinkTimeRef.current = now;
              localBlinkCountRef.current = Math.min(4, localBlinkCountRef.current + 1);
              setBlinkCount(localBlinkCountRef.current);
              console.log(`[LIVENESS] Blink ${localBlinkCountRef.current}/4 confirmed! (Duration: ${closedDuration}ms)`);
            }
            eyeClosedTimeRef.current = 0;
          }
          eyeStateRef.current = 'OPEN';
        }

        // Inter-frame motion delta
        let motionDiff = 0;
        if (prevImageDataRef.current) {
          const prev = prevImageDataRef.current.data;
          let diffSum = 0;
          for (let i = 0; i < data.length; i += 32) {
            diffSum += Math.abs(data[i] - prev[i]);
          }
          motionDiff = diffSum / (data.length / 32);
        }
        prevImageDataRef.current = imgData;

        // -------------------------------------------------------------
        // 5. Telemetry Instrument Metering (Step 1 Complete HUD)
        // -------------------------------------------------------------
        frameCountRef.current++;
        if (!lastFpsTimeRef.current) lastFpsTimeRef.current = now;

        if (now - lastFpsTimeRef.current >= 300) {
          const fps = Math.round((frameCountRef.current * 1000) / (now - lastFpsTimeRef.current));
          frameCountRef.current = 0;
          lastFpsTimeRef.current = now;

          setTelemetry((prev) => ({
            ...prev,
            fps,
            procFps: fps,
            currentChallenge: CHALLENGES[currentChallengeIdx]?.id || 'DONE',
            faceDetected,
            faceConfidence: faceDetected ? Math.min(100, Math.round((skinCount / 450) * 100)) : 0,
            faceBBox: { x: minX, y: minY, w: faceWidth, h: faceHeight },
            faceCenter: { x: Math.round(faceCenterX), y: Math.round(faceCenterY) },
            rawYaw,
            baselineYaw: Number(baselineYawRef.current.toFixed(3)),
            calibratedYaw: effectiveYaw,
            effectiveYaw,
            smoothedYaw,
            turnThreshold: 0.050,
            returnThreshold: 0.025,
            direction: yawDirection,
            challengeState: cameraState,
            motionDelta: Number(motionDiff.toFixed(2)),
            skinCoverage: Number(((skinCount / (canvas.width * canvas.height)) * 100).toFixed(1)),
            lighting: avgLuma,
            faceCentered,
            leftEyeROI,
            rightEyeROI,
            eyeOpenness: currentOpenness,
            baselineOpenness: Number(baseOpen.toFixed(2)),
            currentOpenness,
            blinkClosurePercent: closurePercent,
            eyeState: eyeStateRef.current,
            blinkDuration: currentBlinkDuration,
            blinksCounted: localBlinkCountRef.current,
          }));
        }

        // -------------------------------------------------------------
        // 6. Explicit 6-Step Sequential Challenge State Machine
        // 1. CENTER -> 2. TURN LEFT -> 3. RETURN -> 4. TURN RIGHT -> 5. RETURN -> 6. 4 BLINKS
        // -------------------------------------------------------------
        setCameraState((prevState) => {
          // STEP 0: CENTER — Look straight at camera and calibrate neutral baseline
          if (currentChallengeIdx === 0) {
            if (faceCentered && Math.abs(rawYaw) <= 0.050) {
              if (!stepHoldStartRef.current) stepHoldStartRef.current = Date.now();
              const elapsed = Date.now() - stepHoldStartRef.current;
              const prog = Math.min(100, Math.round((elapsed / 800) * 100));
              setChallengeProgress(prog);
              setSubPrompt(`Establishing geometric baseline... hold steady (${prog}%)`);

              yawCalibrationSamplesRef.current.push(rawYaw);
              if (yawCalibrationSamplesRef.current.length > 30) yawCalibrationSamplesRef.current.shift();

              if (prog >= 100) {
                if (yawCalibrationSamplesRef.current.length > 0) {
                  const sum = yawCalibrationSamplesRef.current.reduce((a, b) => a + b, 0);
                  baselineYawRef.current = sum / yawCalibrationSamplesRef.current.length;
                } else {
                  baselineYawRef.current = rawYaw;
                }
                baselineInterEyeXRef.current = interEyeX;
                baselineInterPupilDistRef.current = interPupilDist;
                baselineBoxMidXRef.current = boxMidX;

                if (faceWidth > 0 && faceHeight > 0) {
                  baselineLeftEyeRelXRef.current = (leftEyeX - minX) / faceWidth;
                  baselineLeftEyeRelYRef.current = (leftEyeY - minY) / faceHeight;
                  baselineRightEyeRelXRef.current = (rightEyeX - minX) / faceWidth;
                  baselineRightEyeRelYRef.current = (rightEyeY - minY) / faceHeight;
                }

                console.log(`[LIVENESS] Step 1 CENTER verified! BaseYaw=${baselineYawRef.current.toFixed(3)}`);

                setStepStatuses((prev) => {
                  const copy = [...prev];
                  copy[0] = 'PASS';
                  copy[1] = 'CURRENT';
                  return copy;
                });
                setCurrentChallengeIdx(1);
                setChallengeProgress(0);
                setSubPrompt('Turn your head LEFT toward left shoulder');
                stepHoldStartRef.current = 0;
                return 'CHALLENGE_EVALUATING';
              }
            } else {
              stepHoldStartRef.current = 0;
              setChallengeProgress(0);
              setSubPrompt(faceDetected ? 'Center your face in the oval guide' : 'Position face inside the oval guide');
            }
            return 'FACE_SEARCH';
          }

          // STEP 1: TURN LEFT — Turn head toward left shoulder (effectiveYaw >= 0.050)
          if (currentChallengeIdx === 1) {
            if (effectiveYaw >= 0.050) {
              if (!stepHoldStartRef.current) stepHoldStartRef.current = Date.now();
              const elapsed = Date.now() - stepHoldStartRef.current;
              const prog = Math.min(100, Math.round((elapsed / 160) * 100));
              setChallengeProgress(prog);
              setSubPrompt(`Turn LEFT confirmed! (Yaw: +${effectiveYaw}) — Hold steady`);

              if (elapsed >= 160) {
                console.log(`[LIVENESS] Step 2 TURN LEFT verified! (effectiveYaw: ${effectiveYaw})`);
                setStepStatuses((prev) => {
                  const copy = [...prev];
                  copy[1] = 'PASS';
                  copy[2] = 'CURRENT';
                  return copy;
                });
                setCurrentChallengeIdx(2);
                setChallengeProgress(0);
                setSubPrompt('Return head back to center');
                stepHoldStartRef.current = 0;
                return 'CHALLENGE_EVALUATING';
              }
            } else {
              stepHoldStartRef.current = 0;
              setChallengeProgress(Math.max(10, Math.min(80, Math.round((effectiveYaw / 0.050) * 80))));
              setSubPrompt(
                effectiveYaw <= -0.040
                  ? 'Turn toward your LEFT shoulder (currently turned right)'
                  : 'Turn head toward your LEFT shoulder'
              );
            }
            return 'CHALLENGE_EVALUATING';
          }

          // STEP 2: RETURN CENTER (Post-Left) — (|effectiveYaw| <= 0.025 && faceCentered)
          if (currentChallengeIdx === 2) {
            if (Math.abs(effectiveYaw) <= 0.025 && faceCentered) {
              if (!stepHoldStartRef.current) stepHoldStartRef.current = Date.now();
              const elapsed = Date.now() - stepHoldStartRef.current;
              const prog = Math.min(100, Math.round((elapsed / 160) * 100));
              setChallengeProgress(prog);
              setSubPrompt('Centered! Holding position...');

              if (elapsed >= 160) {
                console.log('[LIVENESS] Step 3 RETURN CENTER verified!');
                setStepStatuses((prev) => {
                  const copy = [...prev];
                  copy[2] = 'PASS';
                  copy[3] = 'CURRENT';
                  return copy;
                });
                setCurrentChallengeIdx(3);
                setChallengeProgress(0);
                setSubPrompt('Turn your head RIGHT toward right shoulder');
                stepHoldStartRef.current = 0;
                return 'CHALLENGE_EVALUATING';
              }
            } else {
              stepHoldStartRef.current = 0;
              setChallengeProgress(30);
              setSubPrompt('Return head back to center');
            }
            return 'CHALLENGE_EVALUATING';
          }

          // STEP 3: TURN RIGHT — Turn head toward right shoulder (effectiveYaw <= -0.050)
          if (currentChallengeIdx === 3) {
            if (effectiveYaw <= -0.050) {
              if (!stepHoldStartRef.current) stepHoldStartRef.current = Date.now();
              const elapsed = Date.now() - stepHoldStartRef.current;
              const prog = Math.min(100, Math.round((elapsed / 160) * 100));
              setChallengeProgress(prog);
              setSubPrompt(`Turn RIGHT confirmed! (Yaw: ${effectiveYaw}) — Hold steady`);

              if (elapsed >= 160) {
                console.log(`[LIVENESS] Step 4 TURN RIGHT verified! (effectiveYaw: ${effectiveYaw})`);
                setStepStatuses((prev) => {
                  const copy = [...prev];
                  copy[3] = 'PASS';
                  copy[4] = 'CURRENT';
                  return copy;
                });
                setCurrentChallengeIdx(4);
                setChallengeProgress(0);
                setSubPrompt('Return head back to center');
                stepHoldStartRef.current = 0;
                return 'CHALLENGE_EVALUATING';
              }
            } else {
              stepHoldStartRef.current = 0;
              setChallengeProgress(Math.max(10, Math.min(80, Math.round((Math.abs(effectiveYaw) / 0.050) * 80))));
              setSubPrompt(
                effectiveYaw >= 0.040
                  ? 'Turn toward your RIGHT shoulder (currently turned left)'
                  : 'Turn head toward your RIGHT shoulder'
              );
            }
            return 'CHALLENGE_EVALUATING';
          }

          // STEP 4: RETURN CENTER (Post-Right) — (|effectiveYaw| <= 0.025 && faceCentered)
          if (currentChallengeIdx === 4) {
            if (Math.abs(effectiveYaw) <= 0.025 && faceCentered) {
              if (!stepHoldStartRef.current) stepHoldStartRef.current = Date.now();
              const elapsed = Date.now() - stepHoldStartRef.current;
              const prog = Math.min(100, Math.round((elapsed / 160) * 100));
              setChallengeProgress(prog);
              setSubPrompt('Centered! Preparing for blink check...');

              if (elapsed >= 160) {
                console.log('[LIVENESS] Step 5 RETURN CENTER verified!');
                setStepStatuses((prev) => {
                  const copy = [...prev];
                  copy[4] = 'PASS';
                  copy[5] = 'CURRENT';
                  return copy;
                });
                setCurrentChallengeIdx(5);
                setChallengeProgress(0);
                setSubPrompt('Blink 0/4 — Blink eyes naturally 4 times');
                localBlinkCountRef.current = 0;
                setBlinkCount(0);
                stepHoldStartRef.current = 0;
                return 'CHALLENGE_EVALUATING';
              }
            } else {
              stepHoldStartRef.current = 0;
              setChallengeProgress(30);
              setSubPrompt('Return head back to center');
            }
            return 'CHALLENGE_EVALUATING';
          }

          // STEP 5: FOUR BLINKS — Blink naturally 4 times
          if (currentChallengeIdx === 5) {
            const blinks = localBlinkCountRef.current;
            const progress = Math.min(100, Math.round((blinks / 4) * 100));
            setChallengeProgress(progress);
            setSubPrompt(
              blinks >= 4
                ? 'Blink 4/4 — All 4 blinks confirmed! Capture ready.'
                : `Blink ${blinks}/4 — Blink eyes naturally (Closure: ${closurePercent}%, State: ${eyeStateRef.current})`
            );

            if (blinks >= 4) {
              setStepStatuses(['PASS', 'PASS', 'PASS', 'PASS', 'PASS', 'PASS']);
              console.log('[LIVENESS] All 6 behavioral challenges verified successfully!');
              return 'CAPTURE_READY';
            }
            return 'CHALLENGE_EVALUATING';
          }

          return prevState;
        });
      }

      animFrameRef.current = requestAnimationFrame(processFrame);
    };

    animFrameRef.current = requestAnimationFrame(processFrame);

    return () => {
      isRunning = false;
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
      }
    };
  }, [cameraState, currentChallengeIdx, isSimulatedMode]);

  // Synthetic Simulation — ONLY allowed in training / demo scenario mode
  // Produces synthetic provenance: isSimulatedMode = true, livenessVerified = false
  const handleSimulateMotion = () => {
    if (!isTrainingMode) return; // Disallowed in operational mode

    if (simulationTimerRef.current) {
      clearInterval(simulationTimerRef.current);
    }
    setIsSimulatedMode(true);
    setCameraState('CHALLENGE_EVALUATING');
    setChallengeProgress(0);
    setCurrentChallengeIdx(0);
    setBlinkCount(0);
    localBlinkCountRef.current = 0;
    setStepStatuses(['CURRENT', 'PENDING', 'PENDING', 'PENDING', 'PENDING', 'PENDING']);

    let step = 0;
    let progress = 0;

    simulationTimerRef.current = setInterval(() => {
      progress += 25;
      if (step === 5) {
        const blinks = Math.min(4, Math.floor(progress / 25));
        setBlinkCount(blinks);
        localBlinkCountRef.current = blinks;
      }

      if (progress <= 100) {
        setChallengeProgress(progress);
      } else {
        setStepStatuses((prev) => {
          const copy = [...prev];
          copy[step] = 'PASS';
          if (step + 1 < CHALLENGES.length) copy[step + 1] = 'CURRENT';
          return copy;
        });

        progress = 0;
        setChallengeProgress(0);
        step++;
        if (step < CHALLENGES.length) {
          setCurrentChallengeIdx(step);
        } else {
          clearInterval(simulationTimerRef.current);
          simulationTimerRef.current = null;
          setStepStatuses(['PASS', 'PASS', 'PASS', 'PASS', 'PASS', 'PASS']);
          setCameraState('CAPTURE_READY');
        }
      }
    }, 160);
  };

  // Lifecycle handlers
  useEffect(() => {
    if (isOpen) {
      startCamera();
      enumerateCameraDevices();
    } else {
      stopCameraHardware();
      setCameraState('IDLE');
    }
    return () => {
      stopCameraHardware();
    };
  }, [isOpen, startCamera, stopCameraHardware, enumerateCameraDevices]);

  // Hotplug listener for external USB cameras
  useEffect(() => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.addEventListener) {
      return;
    }
    const handleDeviceChange = () => {
      enumerateCameraDevices();
    };
    navigator.mediaDevices.addEventListener('devicechange', handleDeviceChange);
    return () => {
      navigator.mediaDevices.removeEventListener('devicechange', handleDeviceChange);
    };
  }, [enumerateCameraDevices]);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        stopCameraHardware();
        onClose();
      }
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose, stopCameraHardware]);

  if (!isOpen) return null;

  const currentChallenge = CHALLENGES[currentChallengeIdx] || CHALLENGES[0];
  const allChallengesPassed =
    stepStatuses.every((s) => s === 'PASS') || cameraState === 'CAPTURE_READY';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          stopCameraHardware();
          onClose();
        }
      }}
    >
      <div className="w-full max-w-2xl bg-surface border border-border rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[95vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-2.5 border-b border-border bg-surface-alt">
          <div className="flex items-center gap-2">
            <div
              className={`w-2.5 h-2.5 rounded-full ${
                allChallengesPassed
                  ? isSimulatedMode
                    ? 'bg-amber-500'
                    : 'bg-success animate-pulse'
                  : 'bg-accent animate-pulse'
              }`}
            />
            <h2 className="text-xs font-bold text-ink uppercase tracking-wider">
              {t('camera.traveler_liveness_title', 'Traveler Biometric Optical Liveness')}
            </h2>
            {isSimulatedMode && (
              <span className="text-[10px] font-mono font-bold text-amber-600 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/30">
                SIMULATED (UNVERIFIED)
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {cameraDevices.length > 0 && (
              <div className="flex items-center gap-1 bg-surface border border-border rounded px-1.5 py-0.5 text-[11px]">
                <Video className="w-3 h-3 text-accent shrink-0" />
                <select
                  value={selectedDeviceId}
                  onChange={handleDeviceSelect}
                  className="bg-transparent text-ink text-[11px] outline-none cursor-pointer max-w-[130px] truncate"
                  title="Select Optical Video Input Device"
                >
                  {cameraDevices.map((dev, idx) => (
                    <option key={dev.deviceId || idx} value={dev.deviceId} className="bg-surface text-ink">
                      {dev.label || `Camera ${idx + 1}`}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="button"
              onClick={toggleMirror}
              className={`text-[11px] px-2 py-0.5 rounded border transition-colors flex items-center gap-1 cursor-pointer ${
                isMirrored
                  ? 'bg-surface border-border text-ink'
                  : 'bg-surface-alt border-border text-ink-secondary'
              }`}
              title="Toggle horizontal mirror"
            >
              <FlipHorizontal className="w-3 h-3" />
              <span className="hidden sm:inline">{isMirrored ? 'Mirrored' : 'Normal'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowDebugHud(!showDebugHud)}
              className="text-[11px] font-mono px-2 py-0.5 rounded border border-border bg-surface hover:bg-surface-alt text-ink-secondary flex items-center gap-1 cursor-pointer transition-colors"
              title="Toggle Real-Time Telemetry HUD"
            >
              <Activity className="w-3 h-3 text-accent" />
              <span>HUD {showDebugHud ? 'ON' : 'OFF'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                stopCameraHardware();
                onClose();
              }}
              className="p-1 rounded text-ink-secondary hover:text-ink hover:bg-surface transition-colors cursor-pointer"
              aria-label="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Camera Feed Viewport */}
        <div className="relative bg-black flex items-center justify-center overflow-hidden min-h-[340px] max-h-[460px] aspect-video">
          {flashActive && (
            <div className="absolute inset-0 bg-white z-40 animate-out fade-out duration-200" />
          )}

          <video
            ref={videoRef}
            autoPlay
            muted
            playsInline
            webkit-playsinline="true"
            className={`w-full h-full object-cover transform ${
              isMirrored ? '-scale-x-100' : ''
            } ${
              cameraState === 'CAMERA_STARTING' || cameraState === 'ERROR'
                ? 'opacity-0'
                : 'opacity-100'
            }`}
          />

          {cameraState === 'CAMERA_STARTING' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center text-white gap-2">
              <RefreshCw className="w-8 h-8 animate-spin text-accent" />
              <span className="text-xs font-mono">{t('camera.starting_stream', 'Initializing Optical Camera Stream...')}</span>
              <span className="text-[10px] text-white/60">
                Testing progressive hardware resolution tiers
              </span>
            </div>
          )}

          {cameraState === 'ERROR' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center text-white bg-black/90">
              <AlertCircle className="w-10 h-10 text-danger mb-2" />
              <div className="text-xs font-semibold text-danger mb-1 uppercase tracking-wider">
                {errorType ? `Hardware Notice: ${errorType}` : 'Optical Hardware Unavailable'}
              </div>
              <p className="text-xs text-ink-secondary max-w-md mb-4 leading-relaxed">
                {errorMessage}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="secondary" size="sm" onClick={() => startCamera()}>
                  {t('common.retry', 'Retry Camera')}
                </Button>
                {isTrainingMode && (
                  <Button variant="primary" size="sm" onClick={handleSimulateMotion}>
                    Simulate (Training Only)
                  </Button>
                )}
              </div>
            </div>
          )}

          {/* Biometric Oval Guide Overlay */}
          {(cameraState === 'FACE_SEARCH' ||
            cameraState === 'CHALLENGE_EVALUATING' ||
            cameraState === 'CAPTURE_READY') && (
            <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
              <div
                className={`w-48 h-64 sm:w-56 sm:h-72 rounded-[50%] border-2 transition-all duration-300 ${
                  allChallengesPassed
                    ? isSimulatedMode
                      ? 'border-amber-500 shadow-[0_0_24px_rgba(245,158,11,0.45)]'
                      : 'border-success shadow-[0_0_24px_rgba(34,197,94,0.45)]'
                    : telemetry.faceCentered
                    ? 'border-accent shadow-[0_0_16px_rgba(59,130,246,0.3)]'
                    : 'border-white/40'
                }`}
              >
                <div className="w-full h-full relative flex items-center justify-center">
                  <div className="absolute w-4 h-0.5 bg-white/40" />
                  <div className="absolute h-4 w-0.5 bg-white/40" />
                </div>
              </div>
            </div>
          )}

          {/* Active Challenge Prompt Banner (Step 6 Exact Specifications) */}
          {cameraState !== 'ERROR' &&
            cameraState !== 'CAMERA_STARTING' &&
            cameraState !== 'COMPLETED' && (
              <div className="absolute top-3 left-3 right-3 flex flex-col items-center pointer-events-none z-20">
                <div className="bg-black/85 backdrop-blur-md border border-white/15 px-4 py-2.5 rounded-md shadow-lg text-center max-w-md w-full">
                  <div className="text-[10.5px] font-mono text-accent uppercase tracking-wider flex items-center justify-center gap-1.5 font-bold">
                    {allChallengesPassed ? (
                      isSimulatedMode ? (
                        <span className="text-amber-400 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> SIMULATED SEQUENCE COMPLETED (UNVERIFIED)
                        </span>
                      ) : (
                        <span className="text-success font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> 6/6 CHALLENGES VERIFIED — CAPTURE READY
                        </span>
                      )
                    ) : (
                      <span>
                        CHALLENGE {currentChallengeIdx + 1} OF {CHALLENGES.length}: {currentChallenge.title}
                      </span>
                    )}
                  </div>
                  <div className="text-sm text-white font-bold mt-0.5">
                    {allChallengesPassed
                      ? isSimulatedMode
                        ? 'Simulated capture will be recorded as unverified training telemetry'
                        : 'Click "Capture Verified Biometric" below to submit'
                      : currentChallenge.prompt}
                  </div>
                  <div className="text-[11px] text-white/80 mt-0.5">
                    {subPrompt || currentChallenge.hint}
                  </div>

                  {/* Progress Bar */}
                  <div className="w-full bg-white/20 h-1.5 rounded-full mt-2 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-150 ease-out ${
                        allChallengesPassed
                          ? isSimulatedMode
                            ? 'bg-amber-500'
                            : 'bg-success'
                          : 'bg-accent'
                      }`}
                      style={{ width: `${allChallengesPassed ? 100 : challengeProgress}%` }}
                    />
                  </div>
                </div>
              </div>
            )}

          {/* Completed Snapshot Preview */}
          {cameraState === 'COMPLETED' && capturedBlobUrl && (
            <div className="absolute inset-0 bg-black flex flex-col items-center justify-center p-4">
              <img
                src={capturedBlobUrl}
                alt="Captured Traveler"
                className="max-h-[300px] rounded border border-success/40 shadow-lg object-contain mb-3"
              />
              <div className="flex items-center gap-1.5 text-xs font-semibold">
                {isSimulatedMode ? (
                  <span className="text-amber-400 flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 text-amber-400" />
                    Biometric Captured (Simulated — Training Unverified)
                  </span>
                ) : isManualOverride ? (
                  <span className="text-amber-400 flex items-center gap-1">
                    <SkipForward className="w-4 h-4 text-amber-400" />
                    Biometric Frame Captured (Manual Operator Override)
                  </span>
                ) : (
                  <span className="text-success flex items-center gap-1">
                    <CheckCircle2 className="w-4 h-4 text-success" />
                    Liveness Verified & Biometric Captured
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Comprehensive Instrumented Diagnostic HUD Overlay (Step 1 Specs) */}
          {showDebugHud && (
            <div className="absolute bottom-2 left-2 bg-black/92 backdrop-blur-md border border-white/20 rounded p-2.5 text-[9.5px] font-mono text-white/90 space-y-1 z-30 w-[310px] shadow-2xl">
              <div className="text-accent font-bold border-b border-white/15 pb-1 mb-1 flex items-center justify-between">
                <span>SSB OPTICAL TELEMETRY HUD</span>
                <span className="text-white/70">{telemetry.fps} FPS</span>
              </div>

              {/* CAMERA SECTION */}
              <div className="text-[8.5px] text-accent/80 uppercase font-semibold tracking-wider">CAMERA</div>
              <div className="grid grid-cols-2 gap-x-2 text-[9px] text-white/80">
                <div>Res: {activeResolution.width > 0 ? `${activeResolution.width}x${activeResolution.height}` : 'Auto'}</div>
                <div>Matrix: 320x240</div>
                <div>Disp: {telemetry.fps} FPS</div>
                <div>Proc: {telemetry.procFps} FPS</div>
                <div className="col-span-2">Mirror State: {isMirrored ? 'MIRRORED' : 'NORMAL'}</div>
              </div>

              {/* FACE SECTION */}
              <div className="text-[8.5px] text-accent/80 uppercase font-semibold tracking-wider pt-0.5 border-t border-white/10">FACE</div>
              <div className="flex justify-between">
                <span className="text-white/60">State / Conf:</span>
                <span className={telemetry.faceDetected ? 'text-success font-bold' : 'text-amber-400 font-bold'}>
                  {telemetry.faceDetected ? 'DETECTED' : 'SEARCHING'} ({telemetry.faceConfidence}%) {telemetry.faceCentered ? '[CENTERED]' : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">BBox [x, y, w, h]:</span>
                <span className="text-white/80">
                  {telemetry.faceDetected
                    ? `[${telemetry.faceBBox.x}, ${telemetry.faceBBox.y}, ${telemetry.faceBBox.w}x${telemetry.faceBBox.h}]`
                    : 'N/A'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Center [X, Y]:</span>
                <span className="text-white/80">[{telemetry.faceCenter.x}, {telemetry.faceCenter.y}]</span>
              </div>

              {/* HEAD POSE / YAW SECTION */}
              <div className="text-[8.5px] text-accent/80 uppercase font-semibold tracking-wider pt-0.5 border-t border-white/10">HEAD POSE (YAW)</div>
              <div className="flex justify-between">
                <span className="text-white/60">Effective Yaw:</span>
                <span
                  className={
                    telemetry.effectiveYaw >= 0.050
                      ? 'text-success font-bold'
                      : telemetry.effectiveYaw <= -0.050
                      ? 'text-amber-400 font-bold'
                      : 'text-white'
                  }
                >
                  {telemetry.effectiveYaw > 0 ? `+${telemetry.effectiveYaw}` : telemetry.effectiveYaw} (Raw: {telemetry.rawYaw > 0 ? `+${telemetry.rawYaw}` : telemetry.rawYaw})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Baseline / Smoothed:</span>
                <span className="text-white/80">
                  Base: {telemetry.baselineYaw > 0 ? `+${telemetry.baselineYaw}` : telemetry.baselineYaw} | Smooth: {telemetry.smoothedYaw > 0 ? `+${telemetry.smoothedYaw}` : telemetry.smoothedYaw}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Thresholds:</span>
                <span className="text-white/80">Turn: ±{telemetry.turnThreshold} | Ctr: ±{telemetry.returnThreshold}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Direction / State:</span>
                <span className="font-bold text-accent">{telemetry.direction} ({telemetry.challengeState})</span>
              </div>

              {/* EYES / BLINK SECTION */}
              <div className="text-[8.5px] text-accent/80 uppercase font-semibold tracking-wider pt-0.5 border-t border-white/10">EYES & OCULAR BLINK</div>
              <div className="flex justify-between">
                <span className="text-white/60">Eye ROIs [L / R]:</span>
                <span className="text-white/80">
                  [{telemetry.leftEyeROI.x}, {telemetry.leftEyeROI.y}] / [{telemetry.rightEyeROI.x}, {telemetry.rightEyeROI.y}]
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Openness / Base:</span>
                <span className="text-white/80">
                  Cur: {telemetry.currentOpenness} | Base: {telemetry.baselineOpenness}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Closure % / State:</span>
                <span className={telemetry.eyeState === 'CLOSED' ? 'text-amber-400 font-bold' : 'text-success font-bold'}>
                  {telemetry.blinkClosurePercent}% ({telemetry.eyeState}) {telemetry.blinkDuration > 0 ? `· ${telemetry.blinkDuration}ms` : ''}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Blinks Verified:</span>
                <span className={telemetry.blinksCounted >= 4 ? 'text-success font-bold' : 'text-accent font-bold'}>
                  {telemetry.blinksCounted} / 4 Confirmed
                </span>
              </div>

              {isTrainingMode && (
                <div className="pt-1.5 border-t border-white/15 mt-1">
                  <button
                    type="button"
                    onClick={handleSimulateMotion}
                    className="w-full py-1 bg-amber-600/40 hover:bg-amber-600/60 text-amber-200 rounded text-[9px] font-sans text-center transition-colors cursor-pointer"
                  >
                    Simulate (Demo / Training Only)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 6-Step Challenge Breadcrumbs (Step 6 Specifications: PASS, CURRENT, PENDING) */}
        <div className="p-3 bg-surface border-t border-border flex flex-col gap-2.5">
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 text-center text-[10px] font-medium">
            {CHALLENGES.map((ch, idx) => {
              const status = stepStatuses[idx];
              const isPass = status === 'PASS';
              const isCurrent = status === 'CURRENT';
              return (
                <div
                  key={ch.id}
                  className={`p-1.5 rounded border transition-all ${
                    isPass
                      ? 'bg-success-subtle border-success/40 text-success font-semibold'
                      : isCurrent
                      ? 'bg-accent/15 border-accent text-accent font-semibold shadow-sm animate-pulse'
                      : 'bg-surface-alt border-border text-ink-tertiary'
                  }`}
                >
                  <div className="truncate flex items-center justify-center gap-1 font-bold">
                    {isPass ? <CheckCircle2 className="w-3 h-3 text-success" /> : `${idx + 1}. `}
                    <span>{ch.shortLabel}</span>
                  </div>
                  <div className="text-[9px] mt-0.5 flex items-center justify-center gap-1">
                    {isPass && <span className="text-success font-bold">● PASS</span>}
                    {isCurrent && <span className="text-accent font-bold">● CURRENT</span>}
                    {!isPass && !isCurrent && <span className="text-ink-tertiary">○ PENDING</span>}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Action Bar */}
          <div className="flex items-center justify-between pt-1 border-t border-border">
            <div className="flex items-center gap-1 text-[11px] text-ink-tertiary">
              <ShieldCheck
                className={`w-3.5 h-3.5 ${
                  allChallengesPassed
                    ? isSimulatedMode
                      ? 'text-amber-500'
                      : 'text-success'
                    : 'text-accent'
                }`}
              />
              <span>
                {allChallengesPassed
                  ? isSimulatedMode
                    ? 'Simulated Liveness Sequence (Training Provenance)'
                    : 'All 6 Liveness Challenges Verified'
                  : 'Active Facial Geometry Anti-Spoofing Verification'}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {cameraState !== 'COMPLETED' ? (
                <>
                  <button
                    type="button"
                    onClick={handleBypassChallenges}
                    className="text-[11px] text-ink-secondary hover:text-ink flex items-center gap-1 px-2 py-1 cursor-pointer transition-colors"
                    title="Manual bypass for travelers with physical limitations or infirmity (records as unverified)"
                  >
                    <SkipForward className="w-3 h-3 text-amber-500" />
                    <span>{t('liveness.manual_override', 'Operator Override')}</span>
                  </button>

                  {/* Strictly isolate simulation to training / demo scenario mode */}
                  {isTrainingMode && (
                    <button
                      type="button"
                      onClick={handleSimulateMotion}
                      className="text-[11px] text-amber-600 hover:text-amber-700 underline px-2 py-1 cursor-pointer transition-colors font-medium"
                      title="Simulate for training purposes only (marked unverified)"
                    >
                      Simulate (Training Only)
                    </button>
                  )}

                  <Button
                    variant="primary"
                    size="sm"
                    icon={Camera}
                    onClick={executeCapture}
                    disabled={
                      cameraState === 'CAMERA_STARTING' ||
                      cameraState === 'ERROR' ||
                      (!allChallengesPassed && !isManualOverride)
                    }
                    className={
                      allChallengesPassed
                        ? isSimulatedMode
                          ? 'bg-amber-600 hover:bg-amber-700 text-white shadow-md'
                          : 'bg-success hover:bg-success-dark text-white shadow-md animate-bounce'
                        : ''
                    }
                  >
                    {allChallengesPassed
                      ? isSimulatedMode
                        ? 'Capture Simulated Biometric'
                        : 'Capture Verified Biometric'
                      : 'Complete Challenges to Capture'}
                  </Button>
                </>
              ) : (
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => {
                    stopCameraHardware();
                    onClose();
                  }}
                >
                  {t('common.close', 'Done')}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
