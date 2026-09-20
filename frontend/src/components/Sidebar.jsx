import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  ScanLine,
  FileCheck2,
  ScrollText,
  BarChart3,
  LayoutDashboard,
  ShieldCheck,
  Info,
  Layers,
  Shield,
  Users,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Sidebar({
  user,
  flaggedCount = 0,
  mobileOpen = false,
  onCloseMobile,
}) {
  const { t } = useLanguage();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && mobileOpen && onCloseMobile) {
        onCloseMobile();
      }
    };
    if (mobileOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [mobileOpen, onCloseMobile]);

  const userRole = user?.role || 'OFFICER';

  // Primary Operational Navigation
  const operationalItems = [
    {
      to: '/screening',
      label: t('nav.screening', 'SCREENING'),
      icon: ScanLine,
      roles: ['OFFICER', 'SUPERVISOR', 'ADMIN'],
    },
    {
      to: '/review',
      label: t('nav.reviews_queue', 'REVIEW QUEUE'),
      icon: FileCheck2,
      badge: flaggedCount > 0 ? flaggedCount : null,
      roles: ['OFFICER', 'SUPERVISOR', 'ADMIN'],
    },
    {
      to: '/analytics',
      label: t('nav.analytics', 'ANALYTICS'),
      icon: BarChart3,
      roles: ['SUPERVISOR', 'ANALYST', 'ADMIN'],
    },
    {
      to: '/audit',
      label: t('nav.audit', 'AUDIT'),
      icon: ScrollText,
      roles: ['SUPERVISOR', 'ANALYST', 'ADMIN'],
    },
    {
      to: '/station',
      label: t('nav.station', 'STATION'),
      icon: LayoutDashboard,
      roles: ['OFFICER', 'SUPERVISOR', 'ANALYST', 'ADMIN'],
    },
  ].filter((item) => item.roles.includes(userRole));

  // Secondary Information Navigation
  const infoItems = [
    { to: '/about', label: t('nav.about', 'ABOUT'), icon: Info },
    { to: '/how-it-works', label: t('nav.how_it_works', 'HOW IT WORKS'), icon: Layers },
    { to: '/security', label: t('nav.security', 'SECURITY'), icon: Shield },
    { to: '/evaluation-team', label: t('nav.evaluation_team', 'EVALUATION TEAM'), icon: Users },
  ];

  const renderNavContent = () => (
    <div className="flex flex-col h-full justify-between select-none">
      {/* Top Brand Header */}
      <div className="px-4 py-3.5 border-b border-[#182845] bg-[#07182D]">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center justify-center w-7 h-7 rounded-[5px] bg-[#1F5E9C] text-white font-mono font-bold text-xs shadow-sm border border-sky-400/30">
            SSB
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 font-mono font-bold text-xs tracking-wider text-white">
              <span>ECLIPSE</span>
              <span className="text-[10px] text-sky-400 font-semibold">SSB</span>
            </div>
            <div className="text-[10px] font-mono text-slate-400 tracking-tight truncate">
              Border Screening System
            </div>
          </div>
        </div>
      </div>

      {/* Navigation Sections */}
      <div className="flex-1 overflow-y-auto px-2 py-3 flex flex-col gap-4">
        {/* Primary Operational Navigation */}
        <div className="flex flex-col gap-0.5">
          <div className="px-2.5 py-1 text-[9.5px] font-mono font-bold tracking-[0.12em] uppercase text-slate-400">
            OPERATIONAL MODULES
          </div>
          {operationalItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => onCloseMobile && onCloseMobile()}
                className={({ isActive }) =>
                  `flex items-center justify-between px-2.5 h-[38px] text-[12.5px] font-mono font-semibold rounded-[5px] transition-colors select-none group cursor-pointer ${
                    isActive
                      ? 'bg-[#172A40] text-white border-l-[3px] border-l-[#1F5E9C] shadow-inner'
                      : 'text-slate-300 hover:text-white hover:bg-[#122035] border-l-[3px] border-l-transparent'
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon
                        className={`w-4 h-4 shrink-0 transition-colors ${
                          isActive ? 'text-sky-400' : 'text-slate-400 group-hover:text-slate-200'
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </div>

                    {item.badge !== null && item.badge !== undefined && (
                      <span className="font-mono text-[10px] font-bold px-1.5 py-0.2 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full">
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>

        {/* Admin Control Plane (Strictly for ADMIN role only) */}
        {userRole === 'ADMIN' && (
          <div className="flex flex-col gap-0.5 pt-1 border-t border-[#182845]">
            <div className="px-2.5 py-1 text-[9.5px] font-mono font-bold tracking-[0.12em] uppercase text-amber-400/90">
              CONTROL PLANE
            </div>
            <NavLink
              to="/admin"
              onClick={() => onCloseMobile && onCloseMobile()}
              className={({ isActive }) =>
                `flex items-center justify-between px-2.5 h-[38px] text-[12.5px] font-mono font-semibold rounded-[5px] transition-colors group cursor-pointer ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-200 border-l-[3px] border-l-amber-500'
                    : 'text-amber-300/80 hover:text-amber-100 hover:bg-amber-500/10 border-l-[3px] border-l-transparent'
                }`
              }
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <ShieldCheck className="w-4 h-4 shrink-0 text-amber-400" />
                <span className="truncate">ADMIN CONSOLE</span>
              </div>
            </NavLink>
          </div>
        )}

        {/* Secondary / Information Navigation */}
        <div className="flex flex-col gap-0.5 pt-1 border-t border-[#182845]">
          <div className="px-2.5 py-1 text-[9.5px] font-mono font-bold tracking-[0.12em] uppercase text-slate-400">
            DOCUMENTATION & SPECS
          </div>
          {infoItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => onCloseMobile && onCloseMobile()}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-2.5 h-[34px] text-[11.5px] font-mono rounded-[5px] transition-colors group cursor-pointer ${
                    isActive
                      ? 'bg-[#172A40] text-sky-200 font-semibold'
                      : 'text-slate-400 hover:text-white hover:bg-[#122035]'
                  }`
                }
              >
                <Icon className="w-3.5 h-3.5 shrink-0 text-slate-400 group-hover:text-slate-200" />
                <span className="truncate">{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </div>

      {/* Bottom Workstation Operational Status (Section 6 spec) */}
      <div className="p-3 border-t border-[#182845] bg-[#050C16] text-[10.5px] font-mono flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-slate-400">SYSTEM</span>
          <span className="flex items-center gap-1.5 text-emerald-400 font-bold">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            OPERATIONAL
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">CHECKPOINT</span>
          <span className="text-slate-200 font-semibold truncate max-w-[120px]">
            {user?.checkpoint_location?.split(' ')[0] || 'CP-07'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">OPERATOR</span>
          <span className="text-sky-300 font-semibold">
            {user?.badge_id || 'SSB-7741'}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-slate-400">ROLE</span>
          <span className="text-slate-200 font-bold">
            {user?.role || 'OFFICER'}
          </span>
        </div>
        <div className="flex items-center justify-between pt-1 border-t border-[#122035] text-[9.5px] text-slate-400">
          <span>VERSION</span>
          <span className="text-slate-400">v1.0.0 (SIH26188)</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* 1. Desktop Persistent Sidebar: exactly 224px width */}
      <aside className="hidden md:flex flex-col shrink-0 bg-[#07182D] text-slate-200 border-r border-[#182845] h-[calc(100dvh-56px)] select-none w-[224px] transition-all duration-150">
        {renderNavContent()}
      </aside>

      {/* 2. Mobile Slide-Over Navigation Drawer (<768px) */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex md:hidden bg-black/70 backdrop-blur-[1px]"
          onClick={(e) => {
            if (e.target === e.currentTarget && onCloseMobile) onCloseMobile();
          }}
        >
          <div className="w-[224px] bg-[#07182D] text-slate-200 border-r border-[#182845] h-full shadow-2xl flex flex-col pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            <div className="flex items-center justify-between px-3 h-[56px] border-b border-[#182845]">
              <div className="text-xs font-mono font-bold uppercase tracking-wider text-white">
                ECLIPSE SSB
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1 rounded-[5px] text-slate-400 hover:text-white hover:bg-[#122038]"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              {renderNavContent()}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
