import React from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  ShieldCheck,
  FileCheck2,
  ScanFace,
  Cpu,
  Lock,
  Download,
  ArrowRight,
  Database,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Activity,
  Layers,
  Terminal,
} from 'lucide-react';
import PublicNav from '../components/PublicNav';
import PublicFooter from '../components/PublicFooter';
import { useLanguage } from '../context/LanguageContext';

export default function LandingPage({ user }) {
  const { t } = useLanguage();

  const workflowSteps = [
    { num: '01', title: 'DOCUMENT INGESTION', desc: 'High-resolution scan or optical capture of Passport, Aadhaar, Driving Licence, or Voter ID with boundary extraction.', tag: 'INPUT' },
    { num: '02', title: 'OCR & CHECKSUMS', desc: 'ICAO 9303 composite MRZ validation, Verhoeff D5 Aadhaar checksum calculation, and Sarathi state-code validation.', tag: 'PARSER' },
    { num: '03', title: 'MULTI-SIGNAL FORENSICS', desc: 'Error Level Analysis (ELA 90%), Canny photo edge discontinuity, 8x8 DCT quantization grid, and EXIF camera signatures.', tag: 'FORENSICS' },
    { num: '04', title: 'BIOMETRIC MATCHING', desc: '512-dimensional facial embedding cosine similarity comparison between extracted document portrait and live capture.', tag: 'BIOMETRICS' },
    { num: '05', title: 'OPERATOR LIVENESS', desc: 'Structured 4-step active challenge (Look Center → Turn Head → Return Center → Blink) to prevent spoofing.', tag: 'LIVENESS' },
    { num: '06', title: 'WATCHLIST LOOKUP', desc: 'Deterministic lookup against local synthetic reference database for flagged serials, revoked IDs, and lookout circulars.', tag: 'INTELLIGENCE' },
    { num: '07', title: 'EXPLAINABLE RISK ENGINE', desc: 'Transparent weighted assessment (25% Validation, 40% Forensics, 35% Biometrics) with itemized plain-language reason codes.', tag: 'ASSESSMENT' },
    { num: '08', title: 'OFFICER ADJUDICATION', desc: 'Human-in-the-loop statutory authority: on-duty officer commits an explicit APPROVE, ESCALATE, or REJECT decision with notes.', tag: 'DECISION' },
    { num: '09', title: 'IMMUTABLE AUDIT TRAIL', desc: 'Cryptographic SHA-256 hash chaining linking every screening decision to previous log hash for tamper-evident oversight.', tag: 'LEDGER' },
  ];

  const capabilities = [
    {
      title: '100% Air-Gapped / Offline First',
      desc: 'Operates completely air-gapped on checkpoint hardware with local SQLite WAL database and ONNX/OpenCV inference. Zero reliance on internet or external cloud AI APIs.',
      icon: Database,
      badge: 'AIR-GAPPED',
    },
    {
      title: 'Multi-Signal Tampering Forensics',
      desc: 'Simultaneous evaluation of compression variance (ELA), physical photo overlay edges, JPEG DCT grid anomalies, and camera hardware EXIF metadata signatures.',
      icon: Cpu,
      badge: 'FORENSICS',
    },
    {
      title: 'Cryptographic SHA-256 Audit Chain',
      desc: 'Every screening event generates a deterministic SHA-256 record hash linked to the previous transaction hash, guaranteeing verifiable audit integrity.',
      icon: Lock,
      badge: 'VERIFIABLE',
    },
    {
      title: 'Human-in-the-Loop Decision Support',
      desc: 'The AI never approves or rejects a traveler autonomously. It provides explainable evidence signals; statutory border authority remains strictly with the SSB officer.',
      icon: ShieldCheck,
      badge: 'STATUTORY',
    },
    {
      title: 'Real-Time Biometric & Liveness Verification',
      desc: 'Facial cosine similarity paired with a 4-step interactive challenge loop, falling back to spatial gradient analysis if specialized hardware is unavailable.',
      icon: ScanFace,
      badge: 'BIOMETRICS',
    },
    {
      title: 'Server-Side PII Masking',
      desc: 'Passports masked as P*****67, Aadhaar as XXXX XXXX 9012. Complies with MHA data protection protocols while maintaining cryptographic auditability.',
      icon: Shield,
      badge: 'PRIVACY',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink font-sans">
      <PublicNav user={user} />

      {/* HERO SECTION */}
      <section className="relative w-full bg-[#07182D] text-white border-b border-[#182845] py-16 sm:py-24 px-4 sm:px-8 overflow-hidden select-none">
        <div className="max-w-6xl mx-auto flex flex-col items-center text-center relative z-10">
          {/* Institutional Badge */}
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-[4px] bg-[#12253E] border border-[#1F5E9C]/60 text-sky-300 text-xs font-mono mb-6">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span>SIH26188 · SASHASTRA SEEMA BAL (SSB) · MINISTRY OF HOME AFFAIRS</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white max-w-4xl leading-tight mb-5">
            ECLIPSE SSB
            <span className="block text-xl sm:text-2xl font-normal text-sky-200 mt-2">
              Border Identity Screening & Document Verification System
            </span>
          </h1>

          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed mb-8">
            Engineered for land border checkpoints along the Indo-Nepal and Indo-Bhutan corridors. Delivers rapid, offline-first multi-signal document forensics, biometric matching, and explainable risk intelligence without cloud dependency.
          </p>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center justify-center gap-3.5 mb-12">
            <Link
              to="/screening"
              className="flex items-center gap-2 px-5 py-2.5 bg-[#1F5E9C] hover:bg-[#184c7e] text-white text-sm font-semibold rounded-[6px] shadow-sm transition-colors border border-sky-400/30"
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Launch Workstation</span>
            </Link>

            <a
              href="/downloads/eclipse-ssb.apk"
              download="eclipse-ssb.apk"
              className="flex items-center gap-2 px-5 py-2.5 bg-[#12253E] hover:bg-[#1a3557] text-sky-200 hover:text-white text-sm font-mono font-semibold rounded-[6px] transition-colors border border-[#1F5E9C]/50"
            >
              <Download className="w-4 h-4 text-sky-400" />
              <span>Download Android APK</span>
            </a>

            <Link
              to="/how-it-works"
              className="flex items-center gap-2 px-4 py-2.5 text-slate-300 hover:text-white text-sm font-medium hover:bg-[#122035] rounded-[6px] transition-colors"
            >
              <span>Explore 11-Stage Pipeline</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {/* Core System Guarantees Strip */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3 w-full max-w-3xl pt-6 border-t border-slate-800 text-left">
            <div className="p-3 bg-[#0B1A2C] border border-[#182B46] rounded-[6px]">
              <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">LATENCY</div>
              <div className="text-sm font-mono font-bold text-emerald-400 mt-0.5">0.15s – 0.40s</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Local CPU inference</div>
            </div>
            <div className="p-3 bg-[#0B1A2C] border border-[#182B46] rounded-[6px]">
              <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">NETWORK</div>
              <div className="text-sm font-mono font-bold text-sky-300 mt-0.5">100% AIR-GAPPED</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Zero cloud transmission</div>
            </div>
            <div className="p-3 bg-[#0B1A2C] border border-[#182B46] rounded-[6px]">
              <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">AUTHORITY</div>
              <div className="text-sm font-mono font-bold text-amber-300 mt-0.5">HUMAN DECISION</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Statutory officer sign-off</div>
            </div>
            <div className="p-3 bg-[#0B1A2C] border border-[#182B46] rounded-[6px]">
              <div className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">AUDIT</div>
              <div className="text-sm font-mono font-bold text-purple-300 mt-0.5">SHA-256 LEDGER</div>
              <div className="text-[11px] text-slate-400 mt-0.5">Tamper-evident chain</div>
            </div>
          </div>
        </div>
      </section>

      {/* THE PROBLEM & MANDATE */}
      <section className="py-14 px-4 sm:px-8 border-b border-border bg-surface-secondary">
        <div className="max-w-6xl mx-auto">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-accent mb-2">
            OPERATIONAL PROBLEM STATEMENT
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink mb-4">
            Securing High-Throughput Transit Posts Without Cloud Vulnerability
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-[13px] leading-relaxed text-ink-secondary">
            <div className="p-5 bg-surface border border-border rounded-[8px]">
              <div className="font-bold text-ink mb-2">1. Intermittent Border Connectivity</div>
              <p>
                Remote SSB transit posts frequently suffer from severe network drops or zero internet connectivity. Border screening software that relies on external cloud APIs or remote AI models fails under real deployment conditions.
              </p>
            </div>
            <div className="p-5 bg-surface border border-border rounded-[8px]">
              <div className="font-bold text-ink mb-2">2. Sophisticated Counterfeiting</div>
              <p>
                Modern fraudulent documents routinely bypass standard visual inspection through high-quality print overlays, altered check digits, and manipulated photo boundaries. Officers need multi-signal mathematical forensics in real-time.
              </p>
            </div>
            <div className="p-5 bg-surface border border-border rounded-[8px]">
              <div className="font-bold text-ink mb-2">3. Uncompromised Auditability</div>
              <p>
                In high-stakes border security, automated decisions are legally unacceptable and untracked actions create grave liability. Every determination requires explicit officer sign-off backed by an immutable cryptographic hash chain.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 11-STAGE VERIFICATION WORKFLOW */}
      <section className="py-16 px-4 sm:px-8 border-b border-border bg-surface">
        <div className="max-w-6xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-10 gap-4">
            <div>
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-accent mb-2">
                END-TO-END VERIFICATION WORKFLOW
              </div>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">
                From Document Optical Scan to Immutable Hash Ledger
              </h2>
            </div>
            <Link
              to="/how-it-works"
              className="text-xs font-mono font-semibold text-accent hover:underline flex items-center gap-1"
            >
              <span>View technical forensics specs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {workflowSteps.map((step) => (
              <div
                key={step.num}
                className="p-4 bg-surface-secondary border border-border rounded-[8px] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-bold text-accent px-1.5 py-0.5 bg-accent-subtle rounded-[4px]">
                      {step.num}
                    </span>
                    <span className="font-mono text-[10px] font-semibold text-ink-tertiary">
                      {step.tag}
                    </span>
                  </div>
                  <div className="font-mono font-bold text-[13px] text-ink mb-1.5">
                    {step.title}
                  </div>
                  <p className="text-[12px] text-ink-secondary leading-relaxed">
                    {step.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CORE SYSTEM CAPABILITIES */}
      <section className="py-16 px-4 sm:px-8 border-b border-border bg-surface-secondary">
        <div className="max-w-6xl mx-auto">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-accent mb-2">
            ARCHITECTURAL ADVANTAGES
          </div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-ink mb-8">
            Engineered for Precision, Sovereignty, and Speed
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {capabilities.map((cap, i) => {
              const Icon = cap.icon;
              return (
                <div
                  key={i}
                  className="p-5 bg-surface border border-border rounded-[8px] flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <div className="p-2 rounded-[6px] bg-accent-subtle text-accent">
                        <Icon className="w-4 h-4" />
                      </div>
                      <span className="font-mono text-[9.5px] font-bold px-1.5 py-0.5 bg-surface-secondary text-ink-secondary border border-border rounded-[4px]">
                        {cap.badge}
                      </span>
                    </div>
                    <div className="font-semibold text-sm text-ink mb-2">
                      {cap.title}
                    </div>
                    <p className="text-[12px] text-ink-secondary leading-relaxed">
                      {cap.desc}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* REAL ANDROID APK DOWNLOAD BANNER */}
      <section className="py-12 px-4 sm:px-8 bg-[#0B2341] text-white border-b border-[#182845] select-none">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-[4px] bg-[#1F5E9C]/40 text-sky-300 font-mono text-[10.5px] mb-2 border border-[#1F5E9C]/60">
              FIELD WORKSTATION CLIENT
            </div>
            <h3 className="text-xl font-bold text-white mb-1">
              Deployable on Rugged Android Field Terminals
            </h3>
            <p className="text-xs sm:text-sm text-slate-300 max-w-xl">
              Wrapped via Capacitor with hardware camera access for document capture and interactive operator liveness verification. Air-gapped and optimized for low-latency tablet workstations.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <a
              href="/downloads/eclipse-ssb.apk"
              download="eclipse-ssb.apk"
              className="flex items-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-600 text-white font-mono font-bold text-xs rounded-[6px] shadow-sm transition-colors border border-emerald-500/40"
            >
              <Download className="w-4 h-4" />
              <span>DOWNLOAD ANDROID APK</span>
            </a>
            <Link
              to="/about"
              className="px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white border border-slate-700 hover:bg-slate-800 rounded-[6px] transition-colors"
            >
              Learn More
            </Link>
          </div>
        </div>
      </section>

      {/* EVALUATION & ACCREDITATION BANNER */}
      <section className="py-12 px-4 sm:px-8 bg-surface">
        <div className="max-w-6xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 p-6 bg-surface-secondary border border-border rounded-[8px]">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-[6px] bg-[#1F5E9C] text-white font-mono font-bold text-sm flex items-center justify-center shrink-0">
              SIH
            </div>
            <div>
              <div className="font-semibold text-sm text-ink">
                Team ECLIPSE · Smart India Hackathon (SIH26188)
              </div>
              <div className="text-[12px] text-ink-secondary">
                Ministry of Home Affairs / Sashastra Seema Bal (SSB) Problem Statement Evaluation
              </div>
            </div>
          </div>
          <Link
            to="/evaluation-team"
            className="flex items-center gap-1.5 px-4 py-2 bg-surface border border-border text-xs font-semibold text-ink hover:text-accent rounded-[6px] shadow-sm transition-colors"
          >
            <span>View Team Profile</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </section>

      <PublicFooter />
    </div>
  );
}
