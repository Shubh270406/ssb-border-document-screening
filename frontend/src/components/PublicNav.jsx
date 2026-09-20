import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  ShieldCheck,
  Download,
  LogIn,
  Layers,
  Info,
  Shield,
  Users,
} from 'lucide-react';
import ThemeToggle from './ThemeToggle';
import LanguageToggle from './LanguageToggle';
import { useLanguage } from '../context/LanguageContext';

export default function PublicNav({ user }) {
  const { t } = useLanguage();
  const location = useLocation();

  const navLinks = [
    { to: '/', label: t('nav.home', 'Home'), icon: Layers },
    { to: '/how-it-works', label: t('nav.how_it_works', 'How It Works'), icon: Layers },
    { to: '/about', label: t('nav.about', 'About'), icon: Info },
    { to: '/security', label: t('nav.security', 'Security'), icon: Shield },
    { to: '/evaluation-team', label: t('nav.evaluation_team', 'Evaluation Team'), icon: Users },
  ];

  return (
    <header className="sticky top-0 z-40 w-full h-[56px] bg-[#07182D] text-slate-100 border-b border-[#182845] px-4 sm:px-6 flex items-center justify-between select-none">
      {/* Brand Identity */}
      <div className="flex items-center gap-3">
        <Link to="/" className="flex items-center gap-2.5 focus:outline-none group">
          <div className="flex items-center justify-center w-7 h-7 rounded-[5px] bg-[#1F5E9C] text-white font-mono font-bold text-xs shadow-sm border border-sky-400/30">
            SSB
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-2">
              <span className="font-mono font-bold text-sm tracking-wider text-white group-hover:text-sky-300 transition-colors">
                ECLIPSE
              </span>
              <span className="hidden sm:inline-block text-[10px] font-mono font-semibold px-1.5 py-0.2 bg-[#1F5E9C]/30 text-sky-300 border border-[#1F5E9C]/40 rounded-[3px]">
                SIH26188
              </span>
            </div>
            <span className="hidden md:inline-block text-[9.5px] font-mono text-slate-400 tracking-tight">
              Border Document Screening Console
            </span>
          </div>
        </Link>
      </div>

      {/* Center Nav Links */}
      <nav className="hidden lg:flex items-center gap-1">
        {navLinks.map((link) => {
          const isActive = location.pathname === link.to;
          return (
            <Link
              key={link.to}
              to={link.to}
              className={`px-3 py-1.5 rounded-[5px] text-[12.5px] font-medium transition-colors ${
                isActive
                  ? 'bg-[#1F5E9C]/25 text-sky-200 border border-[#1F5E9C]/40'
                  : 'text-slate-300 hover:text-white hover:bg-[#122035]'
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>

      {/* Right Actions */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        <ThemeToggle />
        <LanguageToggle />

        {/* APK Download Button */}
        <a
          href="/downloads/eclipse-ssb.apk"
          download="eclipse-ssb.apk"
          className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] font-mono font-semibold text-sky-200 bg-[#12253E] border border-[#1F5E9C]/50 hover:bg-[#1B3658] hover:text-white rounded-[5px] transition-colors"
          title="Download Real Android APK (com.eclipse.ssb.screening)"
        >
          <Download className="w-3.5 h-3.5 text-sky-400" />
          <span>Android APK</span>
        </a>

        {/* Login / Workstation Link */}
        {user ? (
          <Link
            to="/screening"
            className="flex items-center gap-1.5 px-3 py-1 text-[12px] font-semibold text-white bg-[#1F5E9C] hover:bg-[#164879] rounded-[5px] shadow-sm transition-colors border border-sky-400/30"
          >
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Workstation</span>
          </Link>
        ) : (
          <Link
            to="/login"
            className="flex items-center gap-1.5 px-3 py-1 text-[12px] font-semibold text-white bg-[#1F5E9C] hover:bg-[#164879] rounded-[5px] shadow-sm transition-colors border border-sky-400/30"
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Officer Sign In</span>
          </Link>
        )}
      </div>
    </header>
  );
}
