import React from 'react';
import { Link } from 'react-router-dom';
import {
  ScanLine,
  FileText,
  CheckCircle2,
  Cpu,
  UserCheck,
  ScanFace,
  Activity,
  Database,
  Sliders,
  ShieldCheck,
  Lock,
  ArrowRight,
  Download,
} from 'lucide-react';
import PublicNav from '../components/PublicNav';
import PublicFooter from '../components/PublicFooter';
import { useLanguage } from '../context/LanguageContext';

export default function HowItWorksPage({ user }) {
  const { t } = useLanguage();

  const stages = [
    {
      step: 1,
      title: 'Document Optical Capture & Ingestion',
      icon: ScanLine,
      technical: 'Perspective correction, 300 DPI normalization, boundary quadrilateral extraction.',
      details:
        'The operator places the traveler document on an optical scanner or captures it via high-resolution workstation camera. The system applies auto-crop, perspective rectification, and luminance normalization to ensure reliable downstream signal analysis.',
    },
    {
      step: 2,
      title: 'OCR & Structured Field Extraction',
      icon: FileText,
      technical: 'Tesseract 5.3 / PaddleOCR local engine, regex parsers, bounding box mapping.',
      details:
        'Local offline OCR engines parse document text into structured fields: Document Type, Full Name, Date of Birth, Document Number, Nationality, Expiry Date, and MRZ raw strings. Bounding boxes are indexed for visual cross-referencing.',
    },
    {
      step: 3,
      title: 'Mathematical Checksum & Rule Validation',
      icon: CheckCircle2,
      technical: 'ICAO 9303 composite check digits 1-4, UIDAI Verhoeff Dihedral D5, Sarathi RTO regex.',
      details:
        'Validates document authenticity through deterministic mathematical algorithms. For Passports, all four composite MRZ checksums are recalculated. For Aadhaar, the Verhoeff multiplication permutation table is executed to catch single-digit substitutions and adjacent transpositions.',
    },
    {
      step: 4,
      title: 'Multi-Signal Tampering & Forensics Analysis',
      icon: Cpu,
      technical: 'Error Level Analysis (90% recompression baseline), Canny edge discontinuity, 8x8 DCT grid, EXIF.',
      details:
        'Simultaneously executes four independent tampering signals: ELA detects recompression anomalies around pasted text or photos; Canny edge filters detect physical cutout seams; JPEG DCT analysis detects mismatched 8x8 quantization blocks; EXIF checks detect image editor fingerprints.',
    },
    {
      step: 5,
      title: 'Identity Extraction & Facial Crop',
      icon: UserCheck,
      technical: 'Haar cascade / MTCNN local face detector, bounding box margin expansion (1.2x).',
      details:
        'Locates the traveler portrait photo embedded within the physical document, extracts a clean cropped facial region, verifies minimum 120x120 resolution, and validates face orientation and lighting parameters.',
    },
    {
      step: 6,
      title: 'Biometric Face Verification',
      icon: ScanFace,
      technical: 'ArcFace ONNX (512-D L2 normalized cosine similarity) / OpenCV spatial gradient fallback.',
      details:
        'Generates a 512-dimensional facial feature embedding from both the document photo and the live traveler capture. Measures cosine similarity. Scores above 0.70 represent high biometric confidence; scores below 0.35 trigger an immediate identity mismatch flag.',
    },
    {
      step: 7,
      title: 'Interactive 4-Step Operator Liveness',
      icon: Activity,
      technical: 'Eye Aspect Ratio (EAR), head yaw angle estimation, optical flow frame difference.',
      details:
        'To prevent presentation attacks (printed masks, smartphone video replays), the operator guides the traveler through a 4-step challenge: Look Center → Turn Head Left/Right → Return Center → Blink. Temporal coherence verifies biological presence.',
    },
    {
      step: 8,
      title: 'Local Reference & Watchlist Check',
      icon: Database,
      technical: 'Local SQLite/Postgres hash indexed lookup, synthetic lookout circulars database.',
      details:
        'Queries the local synthetic reference repository for matching document numbers, known revoked IDs, or alert notices. Because this check runs against local storage, it succeeds instantly without sending traveler queries over public networks.',
    },
    {
      step: 9,
      title: 'Explainable Multi-Signal Risk Engine',
      icon: Sliders,
      technical: 'Deterministic weighted model: Validation (25%) + Forensics (40%) + Biometrics (35%).',
      details:
        'Combines all verification signals into an explainable 0–100 risk score: LOW (<30), MEDIUM (30–69), or HIGH (≥70). Hard security floor overrides automatically escalate cases if a watchlist match or severe photo manipulation is detected, regardless of overall score.',
    },
    {
      step: 10,
      title: 'Officer Adjudication & Decision Support',
      icon: ShieldCheck,
      technical: 'Mandatory human sign-off: APPROVE, ESCALATE, or REJECT with optional officer notes.',
      details:
        'The workstation presents an advisory recommendation alongside plain-language reason codes. The SSB officer exercises statutory authority by selecting the final decision and submitting the verification package into the permanent record.',
    },
    {
      step: 11,
      title: 'Cryptographic SHA-256 Audit Ledgering',
      icon: Lock,
      technical: 'HMAC-SHA256 record hash, parent linkage to prev_log_hash, tamper-evident verification.',
      details:
        'The committed case is serialized into an immutable audit ledger row. A SHA-256 hash is computed over all inputs, signals, officer badge ID, and previous record hash. Any post-facto tampering with audit records immediately breaks the chain and flags verification failure.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink font-sans">
      <PublicNav user={user} />

      {/* HEADER STRIP */}
      <section className="w-full bg-[#07182D] text-white border-b border-[#182845] py-12 px-4 sm:px-8 select-none">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-[4px] bg-[#12253E] border border-[#1F5E9C]/60 text-sky-300 text-xs font-mono mb-3">
            <span>TECHNICAL VERIFICATION ARCHITECTURE</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold text-white mb-3">
            How ECLIPSE Works: The 11-Stage Pipeline
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            A step-by-step breakdown of the multi-signal forensic analysis, mathematical checksum validation, offline biometric matching, and cryptographic audit chaining performed on every screened identity document.
          </p>
        </div>
      </section>

      {/* WORKFLOW PIPELINE STEPS */}
      <main className="max-w-4xl mx-auto py-12 px-4 sm:px-8 flex flex-col gap-6">
        {stages.map((stage) => {
          const Icon = stage.icon;
          return (
            <div
              key={stage.step}
              className="p-5 bg-surface border border-border rounded-[8px] flex flex-col sm:flex-row gap-5"
            >
              {/* Step indicator */}
              <div className="flex sm:flex-col items-center sm:items-start justify-between sm:justify-start gap-2 shrink-0 sm:w-28">
                <span className="font-mono font-bold text-xs px-2 py-0.5 rounded-[4px] bg-[#1F5E9C]/15 text-[#1F5E9C] dark:text-sky-300 border border-[#1F5E9C]/30">
                  STAGE {String(stage.step).padStart(2, '0')}
                </span>
                <div className="p-2.5 rounded-[6px] bg-surface-secondary border border-border text-ink">
                  <Icon className="w-5 h-5 text-accent" />
                </div>
              </div>

              {/* Step description */}
              <div className="flex-1 flex flex-col justify-between">
                <div>
                  <h3 className="font-bold text-base text-ink mb-1">
                    {stage.title}
                  </h3>
                  <div className="font-mono text-[11px] text-accent mb-2.5">
                    <strong>Tech:</strong> {stage.technical}
                  </div>
                  <p className="text-[12.5px] text-ink-secondary leading-relaxed">
                    {stage.details}
                  </p>
                </div>
              </div>
            </div>
          );
        })}

        {/* Navigation CTAs */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-border">
          <Link
            to="/security"
            className="flex items-center gap-2 text-sm font-semibold text-accent hover:underline"
          >
            <span>Learn About Security & PII Protection</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/screening"
            className="flex items-center gap-2 px-4 py-2 bg-[#1F5E9C] hover:bg-[#184c7e] text-white rounded-[6px] text-xs font-semibold shadow-sm transition-colors"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Open Screening Workstation</span>
          </Link>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
