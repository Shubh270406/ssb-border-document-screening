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

  const navItems = [
    { to: '/admin', end: true, label: t('nav.dashboard', 'Dashboard'), icon: LayoutDashboard },
    { to: '/admin/officers', label: t('nav.officers', 'Officers'), icon: Users },
    { to: '/admin/checkpoints', label: t('nav.checkpoints', 'Checkpoints'), icon: MapPin },
    { to: '/admin/roles', label: t('nav.roles_permissions', 'Roles & Permissions'), icon: ShieldCheck },
    { to: '/admin/reference-data', label: t('nav.reference_data', 'Reference Data'), icon: Database },
    { to: '/admin/watchlists', label: t('nav.watchlists', 'Watchlists'), icon: ShieldAlert },
    { to: '/admin/configuration', label: t('nav.configuration', 'Screening Configuration'), icon: Sliders },
    { to: '/admin/audit', label: t('nav.audit_security', 'Audit & Security'), icon: ScrollText },
    { to: '/admin/system-health', label: t('nav.system_health', 'System Health'), icon: Activity },
  ];

  const adminName = user?.full_name || 'System Administrator';
  const badgeId = user?.badge_id || 'ADMIN';

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between bg-surface border-r border-border text-ink">
      {/* Top: Header & Control Plane Brand */}
      <div>
        <div className="h-14 px-4 flex items-center justify-between border-b border-border bg-surface-alt">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded bg-accent flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-sm">
              <Shield className="w-4 h-4" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-ink truncate">
                Admin Console
              </div>
              <div className="text-[10px] font-mono text-ink-tertiary truncate">
                ECLIPSE Control Plane
              </div>
            </div>
          </div>

          {/* Close button on mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 rounded text-ink-secondary hover:text-ink hover:bg-surface-alt"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="p-3 flex flex-col gap-0.5">
          <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-ink-tertiary select-none">
            Control Modules
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 px-3 py-2 text-xs font-medium rounded-md transition-colors select-none ${
                    isActive
                      ? 'bg-accent-subtle text-accent font-semibold border border-accent/20'
                      : 'text-ink-secondary hover:text-ink hover:bg-surface-alt border border-transparent'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Bottom: Administrator Identity, Environment, Workstation link, Logout */}
      <div className="p-3 border-t border-border bg-surface-alt flex flex-col gap-2.5">
        {/* Administrator info */}
        <div className="px-2 py-1.5 rounded bg-surface border border-border">
          <div className="flex items-center justify-between text-[11px] font-semibold text-ink truncate">
            <span className="truncate">{adminName}</span>
            <span className="font-mono text-[9.5px] px-1.5 py-0.2 rounded bg-accent-subtle text-accent border border-accent/20 shrink-0 ml-1 font-bold">
              ADMIN
            </span>
          </div>
          <div className="text-[10px] font-mono text-ink-tertiary mt-0.5">
            Badge: {badgeId}
          </div>
        </div>

        {/* Runtime Environment pill */}
        <div className="px-2 py-1 text-[10px] font-mono flex items-center justify-between text-ink-secondary border border-border rounded bg-surface">
          <span className="text-ink-tertiary font-semibold">RUNTIME:</span>
          <span className="text-success font-semibold">ONLINE / AIR-GAP READY</span>
        </div>

        {/* Link to Operational Console */}
        <Link
          to="/screening"
          className="flex items-center justify-between px-2.5 py-1.5 rounded text-xs text-ink-secondary hover:text-ink hover:bg-surface transition-colors border border-border"
        >
          <span className="text-[11px] font-medium">Checkpoint Console</span>
          <ExternalLink className="w-3.5 h-3.5 text-ink-tertiary" />
        </Link>

        {/* Sign Out */}
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full px-2.5 py-1.5 text-xs text-danger hover:text-danger hover:bg-danger-subtle rounded border border-danger/20 transition-colors cursor-pointer font-medium"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out Administrator</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-bg text-ink font-sans w-full max-w-full overflow-x-hidden">
      {/* Mobile Top Header */}
      <header className="md:hidden h-14 bg-surface border-b border-border px-4 flex items-center justify-between sticky top-0 z-30 w-full shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded text-ink-secondary hover:text-ink hover:bg-surface-alt border border-border"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-accent flex items-center justify-center text-white font-bold text-xs">
              <Shield className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold tracking-wider uppercase text-ink">
              {t('common.admin_control_plane', 'Admin Console')}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <LanguageToggle />
          <ThemeToggle />
          <div className="text-[10.5px] font-mono px-2 py-0.5 rounded bg-surface-alt text-ink border border-border">
            {badgeId}
          </div>
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Slide-in Drawer */}
      <aside
        className={`md:hidden fixed top-0 bottom-0 left-0 w-64 max-w-[80vw] z-50 transform transition-transform duration-200 ease-in-out shadow-lg ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:block w-64 shrink-0 h-screen sticky top-0 overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Desktop Main Admin Workspace with Unified Top Utility Header */}
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden">
        {/* Desktop Admin Top Navigation Bar */}
        <header className="hidden md:flex h-14 bg-surface border-b border-border px-6 items-center justify-between shrink-0 select-none">
          <div className="flex items-center gap-2 text-xs font-mono text-ink-secondary">
            <span className="font-bold text-ink uppercase tracking-wider">{t('common.admin_control_plane', 'Admin Control Plane')}</span>
            <span className="text-ink-tertiary">/</span>
            <span className="text-accent font-semibold">{t('common.command_authority', 'COMMAND AUTHORITY')}</span>
          </div>
          <div className="flex items-center gap-3">
            <LanguageToggle />
            <ThemeToggle />
            <div className="text-xs font-mono px-2.5 py-1 rounded bg-surface-alt text-ink border border-border">
              {badgeId}
            </div>
          </div>
        </header>

        {/* Main Admin Content */}
        <main className="flex-1 min-w-0 bg-bg p-4 sm:p-6 lg:p-8 overflow-y-auto w-full max-w-full">
          <div className="max-w-[1500px] mx-auto min-w-0">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
