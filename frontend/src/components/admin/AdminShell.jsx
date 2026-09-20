import React, { useState, useEffect } from 'react';
import { NavLink, useNavigate, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  MapPin,
  ShieldCheck,
  Database,
  ShieldAlert,
  Sliders,
  ScrollText,
  Activity,
  LogOut,
  Menu,
  X,
  ExternalLink,
  Shield,
  Lock,
} from 'lucide-react';
import { logoutOfficer } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import LanguageToggle from '../LanguageToggle';
import ThemeToggle from '../ThemeToggle';

export default function AdminShell({ user, setUser, children }) {
  const { t } = useLanguage();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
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
  }, [mobileOpen]);

  const handleLogout = async () => {
    try {
      await logoutOfficer();
    } catch (e) {
      console.warn('Admin logout notice:', e);
    }
    setUser(null);
    localStorage.removeItem('ssb_token');
    localStorage.removeItem('ssb_officer');
    navigate('/admin/login');
  };

  // Section 39: Exact Navigation Groupings (COMMAND, SECURITY, SYSTEM)
  const navSections = [
    {
      title: 'COMMAND',
      items: [
        { to: '/admin', end: true, label: t('nav.dashboard', 'Overview'), icon: LayoutDashboard },
        { to: '/admin/officers', label: t('nav.officers', 'Personnel'), icon: Users },
        { to: '/admin/checkpoints', label: t('nav.checkpoints', 'Checkpoints'), icon: MapPin },
      ],
    },
    {
      title: 'SECURITY',
      items: [
        { to: '/admin/watchlists', label: t('nav.watchlists', 'Watchlists'), icon: ShieldAlert },
        { to: '/admin/audit', label: t('nav.audit_security', 'Security Events'), icon: ScrollText },
      ],
    },
    {
      title: 'SYSTEM',
      items: [
        { to: '/admin/system-health', label: t('nav.system_health', 'Health'), icon: Activity },
        { to: '/admin/configuration', label: t('nav.configuration', 'Configuration'), icon: Sliders },
        { to: '/admin/roles', label: t('nav.roles_permissions', 'Roles & RBAC'), icon: ShieldCheck },
        { to: '/admin/reference-data', label: t('nav.reference_data', 'Reference Data'), icon: Database },
      ],
    },
  ];

  const adminName = user?.full_name || 'System Administrator';
  const badgeId = user?.badge_id || 'ADMIN';

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between bg-[#071321] text-slate-200 border-r border-[#1A2942] w-[224px]">
      {/* Top: Header & Control Plane Brand (56px) */}
      <div>
        <div className="h-[56px] px-3.5 flex items-center justify-between border-b border-[#1A2942] bg-[#050A11]">
          <div className="flex items-center gap-2 min-w-0">
            <div className="w-7 h-7 rounded-[4px] bg-[#A66A16]/20 border border-[#A66A16]/50 flex items-center justify-center text-amber-300 font-bold text-xs shrink-0 font-mono-code">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-slate-100 truncate font-mono-code">
                CONTROL PLANE
              </div>
              <div className="text-[10px] font-mono-code text-slate-400 truncate">
                SSB ADMIN CONSOLE
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation links per Section 16 & Section 39 */}
        <nav className="p-2 space-y-3 font-sans">
          {navSections.map((section, sIdx) => (
            <div key={sIdx} className="space-y-0.5">
              <div className="px-2.5 py-1 text-[10px] uppercase font-bold tracking-[0.10em] text-slate-400 select-none">
                {section.title}
              </div>

              {section.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onClick={() => setMobileOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-2.5 h-[38px] px-3 text-[13px] rounded-[5px] transition-colors select-none ${
                        isActive
                          ? 'bg-[#172A40] text-amber-300 font-semibold border-l-[3px] border-[#A66A16]'
                          : 'text-slate-300 hover:text-white hover:bg-[#0E1A30]'
                      }`
                    }
                  >
                    <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                    <span className="truncate">{item.label}</span>
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>
      </div>

      {/* Bottom: Administrator Identity & Quick Exit */}
      <div className="p-2.5 border-t border-[#1A2942] bg-[#050A11] flex flex-col gap-1.5 font-mono-code">
        <div className="px-2 py-1.5 rounded-[4px] bg-[#071321] border border-[#1A2942]">
          <div className="flex items-center justify-between text-[11px] font-semibold text-slate-200 truncate">
            <span className="truncate">{adminName}</span>
            <span className="text-[9px] px-1 py-0.2 rounded bg-[#A66A16]/20 text-amber-300 border border-[#A66A16]/40 shrink-0 ml-1 font-bold">
              ADMIN
            </span>
          </div>
          <div className="text-[10px] text-slate-400 mt-0.5">
            Badge: {badgeId}
          </div>
        </div>

        <Link
          to="/screening"
          className="flex items-center justify-between px-2 py-1.5 rounded-[4px] text-xs text-slate-300 hover:text-white hover:bg-[#0E1A30] transition-colors border border-[#1A2942]"
        >
          <span className="text-[11px]">Workstation Console</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </Link>

        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-1.5 w-full px-2 py-1.5 text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-950/30 rounded-[4px] border border-rose-900/40 transition-colors cursor-pointer font-medium"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Exit Control Plane</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-bg text-ink font-sans w-full max-w-full overflow-x-hidden">
      {/* Mobile Top Header (56px) */}
      <header className="md:hidden h-[56px] bg-[#071321] text-slate-100 border-b border-[#1A2942] px-4 flex items-center justify-between sticky top-0 z-30 w-full shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-[#0E1A30] border border-[#1A2942]"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-[#A66A16]/20 border border-[#A66A16]/40 flex items-center justify-center text-amber-300 font-bold text-xs">
              <Shield className="w-3.5 h-3.5 text-amber-400" />
            </div>
            <span className="text-xs font-bold tracking-wider uppercase text-slate-100 font-mono-code">
              CONTROL PLANE
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>

      {/* Desktop Sidebar Rail (Exact 224px width per Section 6) */}
      <aside className="hidden md:flex flex-col w-[224px] shrink-0 h-screen sticky top-0 z-20">
        {sidebarContent}
      </aside>

      {/* Mobile Slide-over Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 transition-opacity"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative flex flex-col w-[224px] max-w-[85vw] h-full z-50 shadow-2xl">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Admin Workstation Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-y-auto">
        {/* Top Control Plane Status Ribbon (Desktop 56px) */}
        <div className="hidden md:flex h-[56px] bg-[#071321] text-slate-100 border-b border-[#1A2942] px-7 items-center justify-between shrink-0">
          <div className="flex items-center gap-3 text-xs font-mono-code">
            <span className="text-amber-400 font-bold flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-400" />
              <span>CENTRAL CONTROL AUTHORITY</span>
            </span>
            <span className="text-slate-600">|</span>
            <span className="text-slate-400">TIER-1 PRIVILEGE LEVEL ENFORCED</span>
          </div>

          <div className="flex items-center gap-3">
            <LanguageToggle />
            <ThemeToggle />
          </div>
        </div>

        <main className="flex-1 px-4 sm:px-7 py-5 sm:py-6 pb-8 max-w-[1600px] w-full mx-auto min-w-0">
          {children}
        </main>
      </div>
    </div>
  );
}
