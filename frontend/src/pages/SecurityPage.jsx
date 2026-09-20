import React from 'react';
import { Link } from 'react-router-dom';
import {
  Shield,
  Lock,
  EyeOff,
  Database,
  FileCheck,
  Cpu,
  Layers,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Download,
} from 'lucide-react';
import PublicNav from '../components/PublicNav';
import PublicFooter from '../components/PublicFooter';
import { useLanguage } from '../context/LanguageContext';

export default function SecurityPage({ user }) {
  const { t } = useLanguage();

  const securityPillars = [
    {
      title: '100% Offline-First / Air-Gapped Operation',
      badge: 'AIR-GAPPED',
      desc: 'All computer vision, OCR, forensic signal calculations, and facial feature extraction models execute strictly on the local checkpoint workstation CPU/NPU. Zero outbound requests are made to external cloud servers, preventing data leakage and ensuring continuous operation during network blackouts.',
    },
    {
      title: 'Zero Third-Party Cloud AI APIs',
      badge: 'SOVEREIGN',
      desc: 'No traveler documents, biometric photos, or citizen identifiers are ever sent to commercial third-party LLMs, cloud vision APIs, or remote data brokers. The inference stack is self-contained within Python runtime binaries and local ONNX models.',
    },
    {
      title: 'Role-Based Access Control (RBAC)',
      badge: 'RBAC',
      desc: 'Four distinct operational tiers (Border Officer, Supervisor, Analyst, and Commandant/Admin) enforce strict clearance boundaries. Officers handle primary screening; Supervisors review escalations; Analysts access cross-station forensics; Admins configure station infrastructure.',
    },
    {
      title: 'Server-Side PII Masking & Redaction',
      badge: 'PII MASKING',
      desc: 'Sensitive citizen document numbers are masked server-side before delivery to standard UI terminals (e.g. Passports: P*****67, Aadhaar: XXXX XXXX 9012, Driving Licences: DL-14****2345). Unmasked values exist only in restricted database schemas to compute deterministic SHA-256 hashes.',
    },
    {
      title: 'Immutable SHA-256 Cryptographic Audit Chaining',
      badge: 'HASH CHAIN',
      desc: 'Every completed screening case is recorded into an append-only cryptographic ledger. Each row contains an HMAC-SHA256 record hash linked directly to the parent row\'s hash. Any modification to a past row permanently breaks chain validation.',
    },
    {
      title: 'Strict Upload Sanitization & File Constraints',
      badge: 'INPUT SANITIZATION',
      desc: 'Uploads are constrained to 4MB max size and validated against strict MIME allowlists (JPEG/PNG/PDF). Incoming files are assigned non-deterministic UUID filenames and quarantined from root executable directories to block path-traversal attacks.',
    },
    {
      title: 'Database Engine Abstraction (SQLite / PostgreSQL)',
      badge: 'ARCHITECTURE',
      desc: 'Unified SQLAlchemy repository layer supports embedded SQLite with Write-Ahead Logging (WAL) mode for air-gapped single-terminal posts, and seamlessly transitions to enterprise connection-pooled PostgreSQL 16+ for integrated multi-lane border checkpoints.',
    },
    {
      title: 'Isolated Synthetic Reference Database',
      badge: 'ISOLATION',
      desc: 'Lookout circulars and watchlist benchmarks are stored in a dedicated local reference repository. All prototype evaluation records are explicitly flagged SYNTHETIC to prevent cross-contamination with actual national security intelligence databases.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink font-sans">
      <PublicNav user={user} />

      {/* HEADER STRIP */}
      <section className="w-full bg-[#07182D] text-white border-b border-[#182845] py-12 px-4 sm:px-8 select-none">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-[4px] bg-[#12253E] border border-[#1F5E9C]/60 text-sky-300 text-xs font-mono mb-3">
            <span>DEFENSE-IN-DEPTH ARCHITECTURE</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold text-white mb-3">
            Security & Cryptographic Integrity
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            A comprehensive overview of the air-gapped isolation, server-side data masking, input sanitization, and SHA-256 cryptographic audit mechanisms protecting the ECLIPSE SSB workstation.
          </p>
        </div>
      </section>

      {/* MAIN SECURITY CONTENT */}
      <main className="max-w-4xl mx-auto py-12 px-4 sm:px-8 flex flex-col gap-8">
        <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-[8px] flex items-start gap-3 text-xs leading-relaxed text-ink">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div>
            <strong>Institutional Security Baseline:</strong> ECLIPSE does not make hyperbolic claims of being "100% unhackable" or "military-grade." Instead, security is achieved through disciplined, auditable principles: strict air-gapping, mathematical checksums, deterministic models, zero third-party cloud data transmission, and verifiable cryptographic ledgers.
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {securityPillars.map((pillar, i) => (
            <div key={i} className="p-5 bg-surface border border-border rounded-[8px] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 bg-accent-subtle text-accent rounded-[3px]">
                    {pillar.badge}
                  </span>
                  <Shield className="w-3.5 h-3.5 text-slate-400" />
                </div>
                <h3 className="font-bold text-sm text-ink mb-2">
                  {pillar.title}
                </h3>
                <p className="text-[12.5px] text-ink-secondary leading-relaxed">
                  {pillar.desc}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* SHA-256 Ledger Diagram */}
        <section className="p-6 bg-surface border border-border rounded-[8px]">
          <div className="text-xs font-mono font-bold text-accent uppercase tracking-wider mb-2">
            CRYPTOGRAPHIC CHAIN LINKAGE
          </div>
          <h2 className="text-base font-bold text-ink mb-3">
            How the Immutable Audit Chain Verifies Integrity
          </h2>
          <div className="p-4 bg-[#07182D] text-slate-200 rounded-[6px] font-mono text-[11.5px] leading-relaxed border border-[#182845] overflow-x-auto">
            <div className="text-slate-400">// Deterministic SHA-256 Audit Chaining Protocol</div>
            <div className="mt-2 text-sky-300">Record N:</div>
            <div className="ml-4">├── Case ID: <span className="text-white">SCN-2026-0920-7741</span></div>
            <div className="ml-4">├── Officer: <span className="text-white">SSB-7741 (Raxaul Unit A)</span></div>
            <div className="ml-4">├── Decision: <span className="text-emerald-400">APPROVE</span></div>
            <div className="ml-4">├── Prev Log Hash: <span className="text-slate-400">a94f8b2c1e8... [Record N-1]</span></div>
            <div className="ml-4">└── Current Record Hash: <span className="text-amber-300">SHA256(Record_N_Payload + Prev_Hash)</span></div>
            <div className="mt-3 text-slate-400">// Verification endpoint: GET /api/v1/audit/verify-chain</div>
            <div className="text-emerald-400 mt-1">✓ Recalculates all hashes from Genesis to Head; flags exact row if compromised.</div>
          </div>
        </section>

        {/* Navigation CTAs */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border">
          <Link
            to="/about"
            className="flex items-center gap-2 text-sm font-semibold text-accent hover:underline"
          >
            <span>Learn About the SSB Mandate</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <a
            href="/downloads/eclipse-ssb.apk"
            download="eclipse-ssb.apk"
            className="flex items-center gap-2 px-4 py-2 bg-[#12253E] hover:bg-[#1a3557] text-sky-200 border border-[#1F5E9C]/60 rounded-[6px] text-xs font-mono font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>Download Field APK</span>
          </a>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
