import {
  Sliders,
  Lock,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminConfigurationPage() {
  const { t } = useLanguage();
  const configSections = [
    {
      title: 'Digital Forensic Inspection Engine',
      description: 'Image forensics algorithms evaluating physical and digital alteration signatures',
      items: [
        {
          label: 'Error Level Analysis (ELA) Anomaly Cutoff',
          value: '≥ 40 / 100',
          type: 'Numeric Threshold',
          detail: 'Detects JPEG resave compression artifacts and spliced photo/text boundaries',
          status: 'ENFORCED',
        },
        {
          label: 'Sobel Spatial Gradient Boundary Analysis',
          value: '0.65 Boundary Metric',
          type: 'Spatial Filter',
          detail: 'Validates sharpness continuity across document photo edges and paper borders',
          status: 'ENFORCED',
        },
        {
          label: 'EXIF Metadata Tampering Inspection',
          value: 'Strict Matching',
          type: 'Metadata Rule',
          detail: 'Rejects images created by Photoshop, GIMP, or synthetic graphic tools',
          status: 'ACTIVE',
        },
      ],
    },
    {
      title: 'Biometric Face Verification Engine',
      description: 'Local 512-dimensional facial vector extraction and cosine similarity matching',
      items: [
        {
          label: 'Facial Verification Pass Cutoff',
          value: '≥ 70.0% Similarity',
          type: 'Vector Cosine Metric',
          detail: 'Normalized cosine similarity between document face photo and live capture',
          status: 'ENFORCED',
        },
        {
          label: 'ArcFace ONNX Primary Model',
          value: '512-D MobileNet Backbone',
          type: 'Neural Model',
          detail: 'Local ONNX runtime inference with zero internet requirement',
          status: 'READY',
        },
        {
          label: 'Spatial Gradient 512-D Fallback Engine',
          value: '256 Lum + 256 Sobel Grad',
          type: 'Local CV Engine',
          detail: 'Zero-dependency OpenCV feature extractor for isolated frontier posts',
          status: 'ACTIVE',
        },
        {
          label: 'Active Liveness Challenge Flow',
          value: '4-Step Challenge Flow',
          type: 'Operator Protocol',
          detail: 'LOOK AT CAMERA → TURN HEAD → RETURN CENTER → BLINK verification',
          status: 'MANDATED',
        },
      ],
    },
    {
      title: 'Document Validation & Mathematical Checksums',
      description: 'Standardized international and statutory check-digit verification algorithms',
      items: [
        {
          label: 'ICAO Doc 9303 MRZ Checksums',
          value: '7-3-1 Weight Modulo 10',
          type: 'International Standard',
          detail: 'Check digits across document number, birth date, expiry, and composite fields',
          status: 'STRICT',
        },
        {
          label: 'UIDAI Aadhaar Verhoeff Algorithm',
          value: 'Dihedral Group D5',
          type: 'Mathematical Checksum',
          detail: 'Catches all single-digit typos and adjacent transposition errors',
          status: 'STRICT',
        },
        {
          label: 'Sarathi Driving Licence Schema',
          value: 'State Code + Year + 11-Digits',
          type: 'National Format',
          detail: 'Parses standard Indian transport department format conventions',
          status: 'ACTIVE',
        },
      ],
    },
    {
      title: 'Adjudication & Cryptographic Ledger Consensus',
      description: 'Advisory risk scoring thresholds and SHA-256 block hash provenance',
      items: [
        {
          label: 'High-Risk Escalation Threshold',
          value: '≥ 65 / 100',
          type: 'Scoring Boundary',
          detail: 'Scores at or above 65 mandate secondary review queue hold or supervisor action',
          status: 'ENFORCED',
        },
        {
          label: 'Medium-Risk Inspection Cutoff',
          value: '≥ 35 / 100',
          type: 'Scoring Boundary',
          detail: 'Scores between 35 and 64 trigger advisory warning flags for officer review',
          status: 'ENFORCED',
        },
        {
          label: 'Ledger Audit Chain Consensus',
          value: 'SHA-256 Hash Chaining',
          type: 'Cryptographic Hash',
          detail: 'Each screening record binds to the parent block hash; zero retention of raw biometric vectors',
          status: 'ACTIVE',
        },
      ],
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="pb-4 border-b border-border">
        <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-accent font-semibold mb-1">
          <Sliders className="w-4 h-4" />
          <span>ALGORITHM PARAMETERS // DETERMINISTIC THRESHOLDS</span>
        </div>
        <h1 className="text-xl font-bold text-ink tracking-tight">
          {t('admin.config_title', 'Screening Configuration & Thresholds')}
        </h1>
        <p className="text-xs text-ink-secondary mt-0.5">
          {t('admin.config_subtitle', 'Standardized forensic analysis cutoffs, mathematical checksum rules, and biometric matching bounds')}
        </p>
      </div>

      {/* Operational Standard Notice */}
      <div className="p-3.5 rounded-lg bg-accent/10 border border-accent/30 text-xs text-ink flex items-start gap-3">
        <Lock className="w-4 h-4 text-accent shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-ink">Deterministic Parameters Notice: </strong>
          All forensic thresholds and checksum algorithms below are deterministic law-enforcement standards compiled into the screening engine. To ensure evidentiary integrity in border interdictions, parameters cannot be casually modified at runtime without cryptographic command change authorization.
        </div>
      </div>

      {/* Configuration Parameter Groups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {configSections.map((sec) => (
          <div key={sec.title} className="rounded-lg bg-surface border border-border p-4 sm:p-5 flex flex-col justify-between">
            <div>
              <div className="mb-3">
                <h2 className="text-sm font-bold text-ink tracking-tight">{sec.title}</h2>
                <p className="text-[11px] text-ink-secondary mt-0.5">{sec.description}</p>
              </div>

              <div className="space-y-2.5">
                {sec.items.map((item) => (
                  <div
                    key={item.label}
                    className="p-3 rounded bg-surface-alt border border-border flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-ink">{item.label}</span>
                      <span className="font-mono text-xs font-bold text-accent bg-accent/10 px-2 py-0.5 rounded border border-accent/30">
                        {item.value}
                      </span>
                    </div>
                    <div className="text-[11px] text-ink-secondary leading-snug">{item.detail}</div>
                    <div className="flex items-center justify-between text-[10px] font-mono text-ink-tertiary pt-1 mt-0.5 border-t border-border">
                      <span>TYPE: {item.type}</span>
                      <span className="text-emerald-400 font-semibold">{item.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
