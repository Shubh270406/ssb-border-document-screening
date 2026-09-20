import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Download, ExternalLink, Lock } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function PublicFooter() {
  const { t } = useLanguage();

  return (
    <footer className="w-full bg-[#07182D] text-slate-300 border-t border-[#182845] py-10 px-4 sm:px-8 select-none">
      <div className="max-w-6xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 mb-8 text-[12.5px]">
        {/* Brand & Mandate */}
        <div className="md:col-span-2 flex flex-col gap-3">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-[4px] bg-[#1F5E9C] text-white font-mono font-bold text-xs flex items-center justify-center">
              SSB
            </div>
            <span className="font-mono font-bold text-white text-sm tracking-wider">
              ECLIPSE SSB BORDER WORKSTATION
            </span>
          </div>
          <p className="text-slate-400 text-[12px] leading-relaxed max-w-md">
            AI-assisted identity document verification and multi-signal forensic screening system engineered for Sashastra Seema Bal (SSB) border checkpoints. Built on 100% air-gapped, zero-cloud architecture with immutable cryptographic audit ledgering.
          </p>
          <div className="flex items-center gap-2 font-mono text-[10.5px] text-slate-400">
            <span className="text-emerald-400 font-bold">●</span>
            <span>SIH26188 · MINISTRY OF HOME AFFAIRS · GOVT OF INDIA</span>
          </div>
        </div>

        {/* System Architecture */}
        <div className="flex flex-col gap-2.5">
          <span className="font-mono font-bold text-[11px] uppercase tracking-wider text-slate-200">
            System & Architecture
          </span>
          <Link to="/how-it-works" className="text-slate-400 hover:text-white transition-colors">
            11-Stage Workflow
          </Link>
          <Link to="/security" className="text-slate-400 hover:text-white transition-colors">
            Security & PII Masking
          </Link>
          <Link to="/about" className="text-slate-400 hover:text-white transition-colors">
            Operational Principles
          </Link>
          <Link to="/evaluation-team" className="text-slate-400 hover:text-white transition-colors">
            Team ECLIPSE
          </Link>
        </div>

        {/* Deployment & Download */}
        <div className="flex flex-col gap-2.5">
          <span className="font-mono font-bold text-[11px] uppercase tracking-wider text-slate-200">
            Deployment & Access
          </span>
          <Link to="/login" className="text-slate-400 hover:text-white transition-colors flex items-center gap-1">
            <span>Workstation Login</span>
          </Link>
          <a
            href="/downloads/eclipse-ssb.apk"
            download="eclipse-ssb.apk"
            className="text-sky-400 hover:text-sky-300 transition-colors flex items-center gap-1 font-mono font-medium"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Download Android APK</span>
          </a>
          <div className="pt-2 border-t border-slate-800">
            <Link
              to="/admin/login"
              className="text-[11px] font-mono text-amber-400/80 hover:text-amber-300 flex items-center gap-1 transition-colors"
            >
              <Lock className="w-3 h-3" />
              <span>Admin Control Plane</span>
            </Link>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto pt-6 border-t border-[#182845] flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-300 font-mono">
        <div>
          © 2026 Team ECLIPSE · SIH26188 · Prototype Decision Support System
        </div>
        <div className="flex items-center gap-4 text-slate-300">
          <span>SHA-256 LEDGER VALIDATED</span>
          <span>AIR-GAPPED COMPATIBLE</span>
          <span>HUMAN-IN-THE-LOOP</span>
        </div>
      </div>
    </footer>
  );
}
