import React from 'react';
import { Link } from 'react-router-dom';
import {
  ShieldCheck,
  Building2,
  Cpu,
  Lock,
  Download,
  CheckCircle2,
  FileText,
  ScanFace,
  Database,
  ArrowRight,
} from 'lucide-react';
import PublicNav from '../components/PublicNav';
import PublicFooter from '../components/PublicFooter';
import { useLanguage } from '../context/LanguageContext';

export default function AboutPage({ user }) {
  const { t } = useLanguage();

  const supportedDocs = [
    {
      type: 'PASSPORT',
      standard: 'ICAO Doc 9303 Part 3 & 4 (TD3)',
      validation: 'Machine Readable Zone (MRZ) composite checksums, check digits 1-4, country code ISO 3166-1, expiry verification.',
      tampering: 'Photo boundary Canny gradient, Error Level Analysis (ELA 90%), JPEG 8x8 DCT grid misalignment.',
    },
    {
      type: 'AADHAAR CARD',
      standard: 'UIDAI 12-Digit Format',
      validation: 'Dihedral group D5 Verhoeff mathematical checksum algorithm validation, QR code block verification.',
      tampering: 'Font anomaly screening, photo window recompression variance, EXIF editing signatures.',
    },
    {
      type: 'DRIVING LICENCE',
      standard: 'MoRTH Sarathi Formats',
      validation: 'State RTO code prefix verification (e.g. DL-14, BR-06), issue year sanity checks, numeric sequence validation.',
      tampering: 'Lamination reflection analysis, badge edge continuity, background pattern distortion.',
    },
    {
      type: 'VOTER ID (EPIC)',
      standard: 'ECI Standard Formats',
      validation: 'Three-letter alphanumeric state prefix parsing (e.g. WB/01/..., BR/...), 7-digit serial validation.',
      tampering: 'Emblem sharpness, typography spacing anomalies, photo paste-over boundary analysis.',
    },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink font-sans">
      <PublicNav user={user} />

      {/* HEADER STRIP */}
      <section className="w-full bg-[#07182D] text-white border-b border-[#182845] py-12 px-4 sm:px-8 select-none">
        <div className="max-w-4xl mx-auto">
          <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-[4px] bg-[#12253E] border border-[#1F5E9C]/60 text-sky-300 text-xs font-mono mb-3">
            <span>INSTITUTIONAL OVERVIEW & SPECIFICATIONS</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold text-white mb-3">
            About ECLIPSE SSB Border Screening System
          </h1>
          <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
            A specialized decision-support console engineered for Sashastra Seema Bal (SSB) border checkpoints, combining multi-signal physical tampering forensics, offline biometric comparison, and immutable cryptographic audit logging.
          </p>
        </div>
      </section>

      {/* MAIN CONTENT */}
      <main className="max-w-4xl mx-auto py-12 px-4 sm:px-8 flex flex-col gap-10">
        {/* Mandate & Users */}
        <section className="p-6 bg-surface border border-border rounded-[8px]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-accent uppercase tracking-wider mb-2">
            <Building2 className="w-4 h-4" />
            <span>OPERATIONAL MANDATE & TARGET USERS</span>
          </div>
          <h2 className="text-lg font-bold text-ink mb-3">
            Who ECLIPSE Is Designed For
          </h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed mb-4">
            ECLIPSE was created specifically for the operational needs of <strong>Sashastra Seema Bal (SSB)</strong> personnel stationed at land border checkpoints (such as Raxaul, Raniganj, Panitanki, and Jaigaon) along the Indo-Nepal and Indo-Bhutan international borders. Under the Indo-Nepal Treaty of Peace and Friendship (1950), citizens of both nations move freely without visas, making rapid, robust document and identity verification essential.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-[12px]">
            <div className="p-3 bg-surface-secondary border border-border rounded-[6px]">
              <div className="font-semibold text-ink">Border Officers</div>
              <div className="text-ink-secondary mt-1">Screen travelers in real-time, review multi-signal forensics, and commit statutory decisions.</div>
            </div>
            <div className="p-3 bg-surface-secondary border border-border rounded-[6px]">
              <div className="font-semibold text-ink">Supervisors</div>
              <div className="text-ink-secondary mt-1">Manage escalated cases, inspect secondary evidence trails, and verify audit chain continuity.</div>
            </div>
            <div className="p-3 bg-surface-secondary border border-border rounded-[6px]">
              <div className="font-semibold text-ink">Analysts</div>
              <div className="text-ink-secondary mt-1">Track checkpoint throughput, inspect tampering patterns, and monitor systemic trends.</div>
            </div>
          </div>
        </section>

        {/* Why Offline-First */}
        <section className="p-6 bg-surface border border-border rounded-[8px]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-accent uppercase tracking-wider mb-2">
            <Database className="w-4 h-4" />
            <span>AIR-GAPPED ARCHITECTURE</span>
          </div>
          <h2 className="text-lg font-bold text-ink mb-3">
            Why 100% Offline-First Is Non-Negotiable
          </h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed mb-4">
            Land border crossings often experience severe fiber cuts, weather outages, or deliberate jamming. Systems relying on commercial cloud AI APIs (such as OpenAI, Google Vision, or AWS Rekognition) fail completely when connectivity drops, stall passenger queues, and introduce unacceptable national security data exfiltration risks.
          </p>
          <div className="p-4 bg-surface-secondary border border-border rounded-[6px] text-[12.5px] leading-relaxed text-ink-secondary">
            <strong>ECLIPSE operates 100% locally:</strong> All OCR models, image recompression analyses, edge gradient filters, and 512-dimensional facial embedding extractors run locally on the checkpoint workstation CPU/NPU. Zero traveler identity data ever crosses an external network.
          </div>
        </section>

        {/* Human-in-the-Loop Principle */}
        <section className="p-6 bg-surface border border-border rounded-[8px]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-accent uppercase tracking-wider mb-2">
            <ShieldCheck className="w-4 h-4" />
            <span>STATUTORY AUTHORITY</span>
          </div>
          <h2 className="text-lg font-bold text-ink mb-3">
            Strict Human-in-the-Loop Decision Support
          </h2>
          <p className="text-[13px] text-ink-secondary leading-relaxed mb-3">
            Under sovereign legal frameworks, algorithmic systems must never possess autonomous authority to detain, approve, or reject an individual at an international border.
          </p>
          <p className="text-[13px] text-ink-secondary leading-relaxed">
            ECLIPSE acts strictly as an <strong>intelligent advisor</strong>. The system provides clear, itemized reason codes and confidence ranges, but the on-duty SSB officer must review the evidence and commit an explicit statutory determination (<strong>APPROVE</strong>, <strong>ESCALATE</strong>, or <strong>REJECT</strong>). Every determination is tied to the officer's badge ID and cryptographically signed.
          </p>
        </section>

        {/* Document Support Matrix */}
        <section className="p-6 bg-surface border border-border rounded-[8px]">
          <div className="flex items-center gap-2 text-xs font-mono font-bold text-accent uppercase tracking-wider mb-2">
            <FileText className="w-4 h-4" />
            <span>COMPREHENSIVE PARSING MATRIX</span>
          </div>
          <h2 className="text-lg font-bold text-ink mb-3">
            Supported Identity Document Types
          </h2>
          <div className="flex flex-col gap-3">
            {supportedDocs.map((doc) => (
              <div key={doc.type} className="p-4 bg-surface-secondary border border-border rounded-[6px]">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="font-mono font-bold text-sm text-ink">{doc.type}</span>
                  <span className="font-mono text-[10.5px] px-1.5 py-0.5 bg-surface text-ink-secondary border border-border rounded-[4px]">{doc.standard}</span>
                </div>
                <div className="text-[12px] text-ink-secondary mb-1">
                  <strong className="text-ink">Validation Logic:</strong> {doc.validation}
                </div>
                <div className="text-[12px] text-ink-secondary">
                  <strong className="text-ink">Forensic Checks:</strong> {doc.tampering}
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Navigation CTAs */}
        <div className="flex flex-wrap items-center justify-between gap-4 pt-4 border-t border-border">
          <Link
            to="/how-it-works"
            className="flex items-center gap-2 text-sm font-semibold text-accent hover:underline"
          >
            <span>See How the 11-Stage Pipeline Works</span>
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
