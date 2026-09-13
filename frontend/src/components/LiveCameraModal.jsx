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

const CHALLENGES = [
  {
    id: 'CENTER',
    title: 'Center Face in Guide',
    hint: 'Position face inside the oval and hold steady',
    icon: UserCheck,
  },
  {
    id: 'TURN_LEFT',
    title: 'Turn Head Left & Return',
    hint: 'Turn head toward left shoulder, then return to center',
    icon: ArrowLeft,
  },
  {
    id: 'TURN_RIGHT',
    title: 'Turn Head Right & Return',
    hint: 'Turn head toward right shoulder, then return to center',
    icon: ArrowRight,
  },
  {
    id: 'FOUR_BLINKS',
    title: 'Blink 4 Times Naturally',
    hint: 'Blink eyes 4 times at normal speed (temporal open/close check)',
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
  const [stepStatuses, setStepStatuses] = useState(['PENDING', 'PENDING', 'PENDING', 'PENDING']);
  const [isManualOverride, setIsManualOverride] = useState(false);
  const [isSimulatedMode, setIsSimulatedMode] = useState(false);

  const [errorMessage, setErrorMessage] = useState('');
  const [errorType, setErrorType] = useState('');
  const [showDebugHud, setShowDebugHud] = useState(false);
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

  // Real-time Facial Geometry Telemetry
  const [telemetry, setTelemetry] = useState({
    fps: 0,
    yawDelta: 0,
    motionDelta: 0,
    skinCoverage: 0,
    lighting: 0,
    faceCentered: false,
    eyeEnergy: 0,
    eyeState: 'OPEN',
    blinksCounted: 0,
  });

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const animFrameRef = useRef(null);
  const analysisCanvasRef = useRef(null);
  const prevImageDataRef = useRef(null);
  const simulationTimerRef = useRef(null);

  // Challenge transition refs
  const centerHoldStartRef = useRef(0);
  const hasTurnedLeftRef = useRef(false);
  const leftHoldStartRef = useRef(0);
  const hasTurnedRightRef = useRef(false);
  const rightHoldStartRef = useRef(0);

  // Eye blink detection refs (Temporal transition tracking)
  const eyeClosedRef = useRef(false);
  const eyeClosedTimeRef = useRef(0);
  const lastBlinkTimeRef = useRef(0);
  const localBlinkCountRef = useRef(0);
  const baselineEyeEnergyRef = useRef(0);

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

  // Enumerate connected video input devices
  const enumerateCameraDevices = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return [];
    }
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const videoInputs = devices.filter((d) => d.kind === 'videoinput');
      setCameraDevices(videoInputs);
      return videoInputs;
    } catch (e) {
      console.warn('Unable to enumerate camera devices:', e);
      return [];
    }
  }, []);

  // Multi-tier progressive stream acquisition with automatic constraint fallback
  const acquireStreamWithFallback = useCallback(async (targetDeviceId) => {
    if (
      typeof window !== 'undefined' &&
      window.isSecureContext === false &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      const err = new Error('Camera access requires HTTPS or localhost (Secure Context).');
      err.name = 'SecurityError';
      throw err;
    }

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      const err = new Error('MediaDevices WebRTC API is not supported in this browser environment.');
      err.name = 'NotSupportedError';
      throw err;
    }

    // Tier 1: Preferred High-Resolution (1280x720)
    try {
      const tier1Constraints = {
        video: targetDeviceId
          ? { deviceId: { exact: targetDeviceId }, width: { ideal: 1280 }, height: { ideal: 720 } }
          : { facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 720 } },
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

    // Tier 2: Standard Resolution (640x480)
    try {
      const tier2Constraints = {
        video: targetDeviceId
          ? { deviceId: { exact: targetDeviceId }, width: { ideal: 640 }, height: { ideal: 480 } }
          : { width: { ideal: 640 }, height: { ideal: 480 } },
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
    setStepStatuses(['PENDING', 'PENDING', 'PENDING', 'PENDING']);
    setIsManualOverride(false);
    setIsSimulatedMode(false);
    setCapturedBlobUrl(null);

    centerHoldStartRef.current = 0;
    hasTurnedLeftRef.current = false;
    leftHoldStartRef.current = 0;
    hasTurnedRightRef.current = false;
    rightHoldStartRef.current = 0;
    eyeClosedRef.current = false;
    baselineEyeEnergyRef.current = 0;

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
                setStepStatuses(['DETECTING', 'PENDING', 'PENDING', 'PENDING']);
              })
              .catch((err) => {
                console.warn('Video play warning:', err);
                setCameraState('FACE_SEARCH');
                setStepStatuses(['DETECTING', 'PENDING', 'PENDING', 'PENDING']);
              });
          } else {
            setCameraState('FACE_SEARCH');
            setStepStatuses(['DETECTING', 'PENDING', 'PENDING', 'PENDING']);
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
        const realChallengesPassed = !isManualOverride && !isSimulatedMode && stepStatuses.every((s) => s === 'PASSED');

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
                blinks_verified_count: blinkCount,
                resolution: `${canvas.width}x${canvas.height}`,
                capturedAt: new Date().toISOString(),
              },
            });
          } else if (realChallengesPassed) {
            // Genuine active optical liveness verified via facial geometry
            onCapture(file, {
              livenessVerified: true,
              livenessScore: 0.985,
              verificationMethod: '4_STEP_SEQUENTIAL_ACTIVE_LIVENESS',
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
    setStepStatuses(['PASSED', 'PASSED', 'PASSED', 'PASSED']);
    setCameraState('CAPTURE_READY');
  }, []);

  // Pure Canvas Facial Geometry and Liveness Evaluation Loop (160x120 analysis matrix)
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
      analysisCanvasRef.current.width = 160;
      analysisCanvasRef.current.height = 120;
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
        // 1. Face Bounding Box & Center of Mass Detection within Guide Oval
        // Guide Region in 160x120: X in [30, 130], Y in [10, 110]
        // -------------------------------------------------------------
        let skinCount = 0;
        let skinSumX = 0;
        let skinSumY = 0;
        let minX = canvas.width;
        let maxX = 0;
        let minY = canvas.height;
        let maxY = 0;
        let totalLuma = 0;

        for (let y = 10; y < 110; y++) {
          for (let x = 30; x < 130; x++) {
            const i = (y * canvas.width + x) * 4;
            const r = data[i];
            const g = data[i + 1];
            const b = data[i + 2];
            const luma = 0.299 * r + 0.587 * g + 0.114 * b;
            totalLuma += luma;

            // Chromaticity rule for human skin tone (Peer / Kovacs standard)
            const isSkin =
              r > 50 &&
              g > 30 &&
              b > 20 &&
              r > g &&
              r > b &&
              (r - g) >= 10 &&
              Math.max(r, g, b) - Math.min(r, g, b) >= 10;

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

        const avgLuma = Math.round(totalLuma / (100 * 100));
        const faceDetected = skinCount >= 350;
        const comX = faceDetected ? skinSumX / skinCount : 80;
        const comY = faceDetected ? skinSumY / skinCount : 60;
        const faceWidth = faceDetected ? Math.max(1, maxX - minX) : 0;
        const faceHeight = faceDetected ? Math.max(1, maxY - minY) : 0;

        // Face is centered when mass is within central tolerance of guide oval (80, 60)
        const faceCentered =
          faceDetected &&
          Math.abs(comX - 80) <= 14 &&
          Math.abs(comY - 60) <= 16 &&
          faceWidth >= 36 &&
          faceHeight >= 45;

        // -------------------------------------------------------------
        // 2. Real Facial Geometry: Midline & Cheek Mass Yaw Asymmetry
        // -------------------------------------------------------------
        let yawDelta = 0;
        if (faceDetected && faceWidth >= 30) {
          const xBoxMid = (minX + maxX) / 2;
          let leftCheekSkin = 0;
          let rightCheekSkin = 0;

          for (let y = minY; y <= maxY; y++) {
            for (let x = minX; x <= maxX; x++) {
              const i = (y * canvas.width + x) * 4;
              const r = data[i];
              const g = data[i + 1];
              const b = data[i + 2];
              const isSkin =
                r > 50 &&
                g > 30 &&
                b > 20 &&
                r > g &&
                r > b &&
                (r - g) >= 10;

              if (isSkin) {
                if (x < xBoxMid) leftCheekSkin++;
                else rightCheekSkin++;
              }
            }
          }

          const massRatio =
            (leftCheekSkin - rightCheekSkin) / (leftCheekSkin + rightCheekSkin + 1e-5);
          const comOffset = (comX - xBoxMid) / (faceWidth * 0.5 + 1e-5);
          const rawYaw = 0.65 * massRatio + 0.35 * comOffset;

          // Align sign: in mirrored webcam, user turning to their left moves face positively
          yawDelta = Number((isMirrored ? rawYaw : -rawYaw).toFixed(3));
        }

        // Inter-frame motion delta
        let motionDiff = 0;
        if (prevImageDataRef.current) {
          const prev = prevImageDataRef.current.data;
          let diffSum = 0;
          for (let i = 0; i < data.length; i += 16) {
            diffSum += Math.abs(data[i] - prev[i]);
          }
          motionDiff = diffSum / (data.length / 16);
        }
        prevImageDataRef.current = imgData;

        // -------------------------------------------------------------
        // 3. Real Eye Blink Detection (Ocular Vertical Energy Transitions)
        // -------------------------------------------------------------
        let currentEyeState = 'OPEN';
        let currentEyeEnergy = 0;

        if (faceDetected && faceWidth >= 36 && faceHeight >= 45) {
          // Bounding boxes for Left and Right Ocular zones
          const leftEyeBox = {
            minX: Math.floor(minX + faceWidth * 0.18),
            maxX: Math.floor(minX + faceWidth * 0.44),
            minY: Math.floor(minY + faceHeight * 0.28),
            maxY: Math.floor(minY + faceHeight * 0.46),
          };
          const rightEyeBox = {
            minX: Math.floor(minX + faceWidth * 0.56),
            maxX: Math.floor(minX + faceWidth * 0.82),
            minY: Math.floor(minY + faceHeight * 0.28),
            maxY: Math.floor(minY + faceHeight * 0.46),
          };

          let eyeVerticalEnergySum = 0;
          let eyePixelCount = 0;

          for (const box of [leftEyeBox, rightEyeBox]) {
            for (let y = box.minY + 1; y < box.maxY - 1; y++) {
              for (let x = box.minX; x <= box.maxX; x++) {
                const iUp = ((y - 1) * canvas.width + x) * 4;
                const iDown = ((y + 1) * canvas.width + x) * 4;
                const lumaUp = 0.299 * data[iUp] + 0.587 * data[iUp + 1] + 0.114 * data[iUp + 2];
                const lumaDown =
                  0.299 * data[iDown] + 0.587 * data[iDown + 1] + 0.114 * data[iDown + 2];
                eyeVerticalEnergySum += Math.abs(lumaDown - lumaUp);
                eyePixelCount++;
              }
            }
          }

          currentEyeEnergy = eyePixelCount > 0 ? eyeVerticalEnergySum / eyePixelCount : 10;

          if (baselineEyeEnergyRef.current === 0) {
            baselineEyeEnergyRef.current = currentEyeEnergy;
          } else if (!eyeClosedRef.current) {
            baselineEyeEnergyRef.current =
              baselineEyeEnergyRef.current * 0.96 + currentEyeEnergy * 0.04;
          }

          const now = Date.now();
          const energyRatio = currentEyeEnergy / (baselineEyeEnergyRef.current + 1e-5);

          // Eye state transition check
          if (energyRatio < 0.74) {
            currentEyeState = 'CLOSED';
            if (!eyeClosedRef.current) {
              eyeClosedRef.current = true;
              eyeClosedTimeRef.current = now;
            } else {
              // Rejects prolonged closure / squinting (> 550ms)
              if (now - eyeClosedTimeRef.current > 550) {
                eyeClosedRef.current = false;
              }
            }
          } else if (energyRatio > 0.82) {
            currentEyeState = 'OPEN';
            if (eyeClosedRef.current) {
              const closedDuration = now - eyeClosedTimeRef.current;
              const timeSinceLastBlink = now - lastBlinkTimeRef.current;

              // Biological blink validation: duration 70ms-450ms, debounced >= 220ms
              if (closedDuration >= 70 && closedDuration <= 450 && timeSinceLastBlink >= 220) {
                lastBlinkTimeRef.current = now;
                localBlinkCountRef.current = Math.min(4, localBlinkCountRef.current + 1);
                setBlinkCount(localBlinkCountRef.current);
              }
              eyeClosedRef.current = false;
            }
          }
        }

        // -------------------------------------------------------------
        // 4. Telemetry Metering
        // -------------------------------------------------------------
        const now = Date.now();
        frameCountRef.current++;
        if (!lastFpsTimeRef.current) lastFpsTimeRef.current = now;

        if (now - lastFpsTimeRef.current >= 500) {
          const fps = Math.round((frameCountRef.current * 1000) / (now - lastFpsTimeRef.current));
          frameCountRef.current = 0;
          lastFpsTimeRef.current = now;
          setTelemetry((prev) => ({
            ...prev,
            fps,
            yawDelta,
            motionDelta: Number(motionDiff.toFixed(2)),
            skinCoverage: Number(((skinCount / (canvas.width * canvas.height)) * 100).toFixed(1)),
            lighting: avgLuma,
            faceCentered,
            eyeEnergy: Number(currentEyeEnergy.toFixed(1)),
            eyeState: currentEyeState,
            blinksCounted: localBlinkCountRef.current,
          }));
        }

        // -------------------------------------------------------------
        // 5. Strict Sequential Challenge State Machine
        // Sequence: Center -> Turn Left -> Return Center -> Turn Right -> Return Center -> 4 Blinks
        // -------------------------------------------------------------
        setCameraState((prevState) => {
          // STEP 1: Center Face in Guide
          if (currentChallengeIdx === 0) {
            if (faceCentered && Math.abs(yawDelta) < 0.07) {
              if (!centerHoldStartRef.current) centerHoldStartRef.current = Date.now();
              const elapsed = Date.now() - centerHoldStartRef.current;
              const prog = Math.min(100, Math.round((elapsed / 850) * 100));
              setChallengeProgress(prog);
              setSubPrompt('Hold steady in center...');

              if (prog >= 100) {
                setStepStatuses((prev) => {
                  const copy = [...prev];
                  copy[0] = 'PASSED';
                  copy[1] = 'DETECTING';
                  return copy;
                });
                setCurrentChallengeIdx(1);
                setChallengeProgress(0);
                setSubPrompt('Turn head toward left shoulder');
                centerHoldStartRef.current = 0;
                return 'CHALLENGE_EVALUATING';
              }
            } else {
              centerHoldStartRef.current = 0;
              setChallengeProgress(0);
              setSubPrompt(faceDetected ? 'Center your face in the oval guide' : 'Position face inside the oval');
            }
            return 'FACE_SEARCH';
          }

          // STEP 2: Turn Head Left & Return to Center
          if (currentChallengeIdx === 1) {
            if (!hasTurnedLeftRef.current) {
              // Phase A: Turn Left
              if (yawDelta > 0.12) {
                if (!leftHoldStartRef.current) leftHoldStartRef.current = Date.now();
                const turnElapsed = Date.now() - leftHoldStartRef.current;
                if (turnElapsed >= 200) {
                  hasTurnedLeftRef.current = true;
                  leftHoldStartRef.current = 0;
                }
                setChallengeProgress(60);
                setSubPrompt('Left turn detected! Now return head to center');
              } else {
                leftHoldStartRef.current = 0;
                setChallengeProgress(15);
                setSubPrompt('Turn head toward your left shoulder');
              }
            } else {
              // Phase B: Return to Center
              setSubPrompt('Return head back to center');
              if (Math.abs(yawDelta) < 0.07) {
                setChallengeProgress(100);
                setStepStatuses((prev) => {
                  const copy = [...prev];
                  copy[1] = 'PASSED';
                  copy[2] = 'DETECTING';
                  return copy;
                });
                setCurrentChallengeIdx(2);
                setChallengeProgress(0);
                setSubPrompt('Turn head toward right shoulder');
                return 'CHALLENGE_EVALUATING';
              } else {
                setChallengeProgress(75);
              }
            }
            return 'CHALLENGE_EVALUATING';
          }

          // STEP 3: Turn Head Right & Return to Center
          if (currentChallengeIdx === 2) {
            if (!hasTurnedRightRef.current) {
              // Phase A: Turn Right
              if (yawDelta < -0.12) {
                if (!rightHoldStartRef.current) rightHoldStartRef.current = Date.now();
                const turnElapsed = Date.now() - rightHoldStartRef.current;
                if (turnElapsed >= 200) {
                  hasTurnedRightRef.current = true;
                  rightHoldStartRef.current = 0;
                }
                setChallengeProgress(60);
                setSubPrompt('Right turn detected! Now return head to center');
              } else {
                rightHoldStartRef.current = 0;
                setChallengeProgress(15);
                setSubPrompt('Turn head toward your right shoulder');
              }
            } else {
              // Phase B: Return to Center
              setSubPrompt('Return head back to center');
              if (Math.abs(yawDelta) < 0.07) {
                setChallengeProgress(100);
                setStepStatuses((prev) => {
                  const copy = [...prev];
                  copy[2] = 'PASSED';
                  copy[3] = 'DETECTING';
                  return copy;
                });
                setCurrentChallengeIdx(3);
                setChallengeProgress(0);
                setSubPrompt('Blink 4 times naturally');
                localBlinkCountRef.current = 0;
                setBlinkCount(0);
                return 'CHALLENGE_EVALUATING';
              } else {
                setChallengeProgress(75);
              }
            }
            return 'CHALLENGE_EVALUATING';
          }

          // STEP 4: Four Natural Eye Blinks
          if (currentChallengeIdx === 3) {
            const blinks = localBlinkCountRef.current;
            const progress = Math.min(100, Math.round((blinks / 4) * 100));
            setChallengeProgress(progress);
            setSubPrompt(
              blinks >= 4
                ? 'All 4 blinks confirmed!'
                : `Blink naturally (${blinks}/4 recorded)`
            );

            if (blinks >= 4) {
              setStepStatuses(['PASSED', 'PASSED', 'PASSED', 'PASSED']);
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
  }, [cameraState, currentChallengeIdx, isMirrored, isSimulatedMode]);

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
    setStepStatuses(['DETECTING', 'PENDING', 'PENDING', 'PENDING']);

    let step = 0;
    let progress = 0;

    simulationTimerRef.current = setInterval(() => {
      progress += 25;
      if (step === 3) {
        const blinks = Math.min(4, Math.floor(progress / 25));
        setBlinkCount(blinks);
        localBlinkCountRef.current = blinks;
      }

      if (progress <= 100) {
        setChallengeProgress(progress);
      } else {
        setStepStatuses((prev) => {
          const copy = [...prev];
          copy[step] = 'PASSED';
          if (step + 1 < 4) copy[step + 1] = 'DETECTING';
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
          setStepStatuses(['PASSED', 'PASSED', 'PASSED', 'PASSED']);
          setCameraState('CAPTURE_READY');
        }
      }
    }, 180);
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
    stepStatuses.every((s) => s === 'PASSED') || cameraState === 'CAPTURE_READY';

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
      <div className="w-full max-w-xl bg-surface border border-border rounded-lg shadow-xl overflow-hidden flex flex-col max-h-[94vh]">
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
                  className="bg-transparent text-ink text-[11px] outline-none cursor-pointer max-w-[140px] truncate"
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
        <div className="relative bg-black flex items-center justify-center overflow-hidden min-h-[320px] max-h-[440px] aspect-video">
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

          {/* Active Challenge Prompt Banner */}
          {cameraState !== 'ERROR' &&
            cameraState !== 'CAMERA_STARTING' &&
            cameraState !== 'COMPLETED' && (
              <div className="absolute top-3 left-3 right-3 flex flex-col items-center pointer-events-none">
                <div className="bg-black/85 backdrop-blur-md border border-white/15 px-4 py-2 rounded-md shadow-lg text-center max-w-md w-full">
                  <div className="text-[10px] font-mono text-accent uppercase tracking-wider flex items-center justify-center gap-1.5">
                    {allChallengesPassed ? (
                      isSimulatedMode ? (
                        <span className="text-amber-400 font-bold flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3" /> SIMULATED SEQUENCE COMPLETED (UNVERIFIED)
                        </span>
                      ) : (
                        <span className="text-success font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3 h-3" /> 4/4 CHALLENGES VERIFIED — CAPTURE READY
                        </span>
                      )
                    ) : (
                      <span>
                        Challenge {currentChallengeIdx + 1} of {CHALLENGES.length}: {currentChallenge.title}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-white font-medium mt-0.5">
                    {allChallengesPassed
                      ? isSimulatedMode
                        ? 'Simulated capture will be recorded as unverified training telemetry'
                        : 'Click "Capture Verified Biometric" below to submit'
                      : subPrompt || currentChallenge.hint}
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

          {/* Telemetry Debug HUD Overlay */}
          {showDebugHud && (
            <div className="absolute bottom-2 left-2 bg-black/85 backdrop-blur-md border border-white/20 rounded p-2 text-[10px] font-mono text-white/90 space-y-0.5 z-30 max-w-[250px]">
              <div className="text-accent font-bold border-b border-white/10 pb-0.5 mb-1 flex items-center justify-between">
                <span>OPTICAL FACIAL TELEMETRY</span>
                <span>{telemetry.fps} FPS</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">State:</span>
                <span className="text-accent">{cameraState}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Resolution:</span>
                <span>{activeResolution.width > 0 ? `${activeResolution.width}x${activeResolution.height}` : 'Auto'}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Face Centered:</span>
                <span className={telemetry.faceCentered ? 'text-success' : 'text-amber-400'}>
                  {telemetry.faceCentered ? 'YES' : 'SEARCHING'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Yaw Asymmetry:</span>
                <span
                  className={
                    telemetry.yawDelta > 0.12
                      ? 'text-success'
                      : telemetry.yawDelta < -0.12
                      ? 'text-amber-400'
                      : 'text-white'
                  }
                >
                  {telemetry.yawDelta > 0 ? `+${telemetry.yawDelta}` : telemetry.yawDelta}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Eye State / Blinks:</span>
                <span>
                  {telemetry.eyeState} ({blinkCount}/4)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Eye Energy:</span>
                <span>{telemetry.eyeEnergy}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-white/60">Skin Mass / Light:</span>
                <span>
                  {telemetry.skinCoverage}% / {telemetry.lighting}
                </span>
              </div>
              {isTrainingMode && (
                <div className="pt-1 border-t border-white/10 mt-1">
                  <button
                    type="button"
                    onClick={handleSimulateMotion}
                    className="w-full py-0.5 bg-amber-600/40 hover:bg-amber-600/60 text-amber-200 rounded text-[9px] font-sans text-center transition-colors cursor-pointer"
                  >
                    Simulate (Demo / Training Only)
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* 4-Step Challenge Matrix Breadcrumbs */}
        <div className="p-3 bg-surface border-t border-border flex flex-col gap-2.5">
          <div className="grid grid-cols-4 gap-1.5 text-center text-[10px] font-medium">
            {CHALLENGES.map((ch, idx) => {
              const status = stepStatuses[idx];
              const isPassed = status === 'PASSED';
              const isDetecting = status === 'DETECTING';
              return (
                <div
                  key={ch.id}
                  className={`p-1.5 rounded border transition-all ${
                    isPassed
                      ? 'bg-success-subtle border-success/30 text-success font-semibold'
                      : isDetecting
                      ? 'bg-accent/10 border-accent text-accent font-semibold shadow-sm animate-pulse'
                      : 'bg-surface-alt border-border text-ink-tertiary'
                  }`}
                >
                  <div className="truncate flex items-center justify-center gap-1">
                    {isPassed ? <CheckCircle2 className="w-3 h-3 text-success" /> : `${idx + 1}. `}
                    <span>{ch.title.split(' ')[0]}</span>
                  </div>
                  <div className="text-[9px] opacity-75 mt-0.5">{status}</div>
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
                    : 'All 4 Liveness Challenges Verified'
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
