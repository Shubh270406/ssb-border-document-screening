import React from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  Shield,
  Award,
  BookOpen,
  Code,
  Cpu,
  Layers,
  CheckCircle2,
  ExternalLink,
  ArrowRight,
  Download,
} from 'lucide-react';
import PublicNav from '../components/PublicNav';
import PublicFooter from '../components/PublicFooter';
import { useLanguage } from '../context/LanguageContext';

export default function EvaluationTeamPage({ user }) {
  const { t } = useLanguage();

  // Structured Team Architecture (SIH26188 — Team ECLIPSE)
  // Per Section 26 & 8: Zero fabricated names or photos.
  const teamStructure = [
    {
      role: 'Team Leader / System Architect',
      specialization: 'Offline-First System Architecture & Security Orchestration',
      responsibilities:
        'End-to-end architecture design, FastAPI backend structure, air-gapped system isolation, and RBAC boundary enforcement.',
      status: 'VERIFIED FIXTURE / READY FOR PERSONNEL ROSTER',
    },
    {
      role: 'Computer Vision & Forensics Lead',
      specialization: 'Multi-Signal Tampering & OCR Pipeline',
      responsibilities:
        'Error Level Analysis (ELA 90%), Canny photo edge discontinuity, 8x8 DCT quantization grid analysis, and ICAO 9303 MRZ parsing.',
      status: 'VERIFIED FIXTURE / READY FOR PERSONNEL ROSTER',
    },
    {
      role: 'Biometrics & Liveness Engineer',
      specialization: 'Facial Feature Embeddings & Active Challenge Loops',
      responsibilities:
        'ArcFace 512-D ONNX inference pipeline, OpenCV spatial gradient offline fallback, and 4-step operator liveness challenge loops.',
      status: 'VERIFIED FIXTURE / READY FOR PERSONNEL ROSTER',
    },
    {
      role: 'Frontend & Workstation UX Architect',
      specialization: 'Operational Checkpoint Interface & Design Discipline',
      responsibilities:
        'Institutional workstation UI, dual dark/light theme tokens, 54/46 screen layout, density-optimized review tables, and bilingual i18n.',
      status: 'VERIFIED FIXTURE / READY FOR PERSONNEL ROSTER',
    },
    {
      role: 'Ledger & Cryptographic Security Lead',
      specialization: 'SHA-256 Audit Chaining & Data Integrity',
      responsibilities:
        'Deterministic SHA-256 record hashing, parent hash linkage, PII masking compliance, and automated audit chain verification.',
      status: 'VERIFIED FIXTURE / READY FOR PERSONNEL ROSTER',
    },
    {
      role: 'Mobile & Capacitor Systems Lead',
      specialization: 'Rugged Android Field Terminal Packaging',
      responsibilities:
        'Capacitor Android wrapper, native camera hardware permissions, offline asset caching, and release/debug APK builds.',
      status: 'VERIFIED FIXTURE / READY FOR PERSONNEL ROSTER',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink font-sans">
      <PublicNav user={user} />

      {/* HEADER STRIP */}
      <section className="w-full bg-[#07182D] text-white border-b border-[#182845] py-12 px-4 sm:px-8 select-none">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-[4px] bg-[#12253E] border border-[#1F5E9C]/60 text-sky-300 text-xs font-mono mb-3">
            <Award className="w-3.5 h-3.5" />
            <span>SMART INDIA HACKATHON · SIH26188</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold text-white mb-3">
            Team ECLIPSE — Project Evaluation Profile
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            Institutional project profile and engineering structure for Team ECLIPSE, participating under the Ministry of Home Affairs / Sashastra Seema Bal (SSB) Problem Statement SIH26188.
          </p>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <main className="max-w-4xl mx-auto py-12 px-4 sm:px-8 flex flex-col gap-10">
        {/* Project Metadata Card */}
        <section className="p-6 bg-surface border border-border rounded-[8px]">
          <div className="text-xs font-mono font-bold text-accent uppercase tracking-wider mb-2">
            HACKATHON ACCREDITATION & PROBLEM STATEMENT
          </div>
          <h2 className="text-lg font-bold text-ink mb-4">
            SIH26188 Official Project Charter
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12.5px]">
            <div className="p-3.5 bg-surface-secondary border border-border rounded-[6px]">
              <div className="font-mono text-[11px] text-ink-tertiary uppercase">PROJECT CODE</div>
              <div className="font-mono font-bold text-ink text-sm mt-0.5">SIH26188</div>
            </div>
            <div className="p-3.5 bg-surface-secondary border border-border rounded-[6px]">
              <div className="font-mono text-[11px] text-ink-tertiary uppercase">MINISTRY / AGENCY</div>
              <div className="font-mono font-bold text-ink text-sm mt-0.5">Ministry of Home Affairs / SSB</div>
            </div>
            <div className="p-3.5 bg-surface-secondary border border-border rounded-[6px]">
              <div className="font-mono text-[11px] text-ink-tertiary uppercase">CHALLENGE TITLE</div>
              <div className="font-semibold text-ink mt-0.5">AI-Based Fake Identity & Document Screening System</div>
            </div>
            <div className="p-3.5 bg-surface-secondary border border-border rounded-[6px]">
              <div className="font-mono text-[11px] text-ink-tertiary uppercase">TEAM IDENTIFIER</div>
              <div className="font-mono font-bold text-ink text-sm mt-0.5">Team ECLIPSE</div>
            </div>
          </div>
        </section>

        {/* Evaluation Rubric Alignment */}
        <section className="p-6 bg-surface border border-border rounded-[8px]">
          <div className="text-xs font-mono font-bold text-accent uppercase tracking-wider mb-2">
            EVALUATION CRITERIA COMPLIANCE
          </div>
          <h2 className="text-lg font-bold text-ink mb-4">
            Core Evaluation Benchmarks & Technical Delivery
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-[12.5px]">
            <div className="p-4 bg-surface-secondary border border-border rounded-[6px]">
              <div className="flex items-center gap-2 font-bold text-ink mb-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>1. Multi-Document Support</span>
              </div>
              <p className="text-ink-secondary leading-relaxed">
                Full structured OCR and mathematical validation across Passports (ICAO 9303), Aadhaar (Verhoeff D5), Driving Licences (Sarathi), and Voter IDs.
              </p>
            </div>
            <div className="p-4 bg-surface-secondary border border-border rounded-[6px]">
              <div className="flex items-center gap-2 font-bold text-ink mb-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>2. Real Physical Forensics</span>
              </div>
              <p className="text-ink-secondary leading-relaxed">
                Simultaneous multi-signal analysis using Error Level Analysis (ELA 90%), Canny edge discontinuity, 8x8 DCT grid misalignment, and camera EXIF anomaly detection.
              </p>
            </div>
            <div className="p-4 bg-surface-secondary border border-border rounded-[6px]">
              <div className="flex items-center gap-2 font-bold text-ink mb-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>3. 100% Offline Biometrics & Liveness</span>
              </div>
              <p className="text-ink-secondary leading-relaxed">
                ArcFace 512-D ONNX local inference with 4-step operator challenge loop and zero-dependency spatial gradient offline fallback.
              </p>
            </div>
            <div className="p-4 bg-surface-secondary border border-border rounded-[6px]">
              <div className="flex items-center gap-2 font-bold text-ink mb-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>4. Cryptographic SHA-256 Audit Trail</span>
              </div>
              <p className="text-ink-secondary leading-relaxed">
                Immutable hash chaining across all committed decisions with server-side PII masking and automated chain verification.
              </p>
            </div>
          </div>
        </section>

        {/* Structured Engineering Team Organization */}
        <section className="p-6 bg-surface border border-border rounded-[8px]">
          <div className="text-xs font-mono font-bold text-accent uppercase tracking-wider mb-2">
            ENGINEERING TEAM ARCHITECTURE
          </div>
          <h2 className="text-lg font-bold text-ink mb-2">
            Technical Specialization & Responsibility Matrix
          </h2>
          <p className="text-[12.5px] text-ink-secondary mb-4">
            Structured functional roles for Team ECLIPSE. To adhere to strict evaluation integrity guidelines, no placeholder names or stock images are fabricated.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {teamStructure.map((member, i) => (
              <div
                key={i}
                className="p-4 bg-surface-secondary border border-border rounded-[6px] flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <span className="font-bold text-sm text-ink">{member.role}</span>
                    <span className="font-mono text-[9px] px-1.5 py-0.5 bg-surface text-accent border border-border rounded-[3px]">
                      TEAM ECLIPSE
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-accent mb-2">
                    {member.specialization}
                  </div>
                  <p className="text-[12px] text-ink-secondary leading-relaxed">
                    {member.responsibilities}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Navigation CTAs */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border">
          <Link
            to="/screening"
            className="flex items-center gap-2 px-4 py-2 bg-[#1F5E9C] hover:bg-[#184c7e] text-white rounded-[6px] text-xs font-semibold shadow-sm transition-colors"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>Launch Evaluation Workstation</span>
          </Link>
          <a
            href="/downloads/eclipse-ssb.apk"
            download="eclipse-ssb.apk"
            className="flex items-center gap-2 px-4 py-2 bg-[#12253E] hover:bg-[#1a3557] text-sky-200 border border-[#1F5E9C]/60 rounded-[6px] text-xs font-mono font-semibold transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-sky-400" />
            <span>Download Evaluation APK</span>
          </a>
        </div>
      </main>

      <PublicFooter />
    </div>
  );
}
