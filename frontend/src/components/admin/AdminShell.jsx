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

export default function AdminShell({ user, setUser, children }) {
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
    { to: '/admin', end: true, label: 'Dashboard', icon: LayoutDashboard },
    { to: '/admin/officers', label: 'Officers', icon: Users },
    { to: '/admin/checkpoints', label: 'Checkpoints', icon: MapPin },
    { to: '/admin/roles', label: 'Roles & Permissions', icon: ShieldCheck },
    { to: '/admin/reference-data', label: 'Reference Data', icon: Database },
    { to: '/admin/watchlists', label: 'Watchlists', icon: ShieldAlert },
    { to: '/admin/configuration', label: 'Screening Configuration', icon: Sliders },
    { to: '/admin/audit', label: 'Audit & Security', icon: ScrollText },
    { to: '/admin/system-health', label: 'System Health', icon: Activity },
  ];

  const adminName = user?.full_name || 'System Administrator';
  const badgeId = user?.badge_id || 'ADMIN';

  const sidebarContent = (
    <div className="flex flex-col h-full justify-between bg-slate-900 border-r border-slate-800 text-slate-200">
      {/* Top: Header & Control Plane Brand */}
      <div>
        <div className="h-14 px-4 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-7 h-7 rounded bg-blue-600 flex items-center justify-center text-white font-bold text-xs shrink-0 shadow-inner">
              <Shield className="w-4 h-4" />
            </div>
            <div className="leading-tight min-w-0">
              <div className="text-xs font-bold uppercase tracking-wider text-white truncate">
                Admin Console
              </div>
              <div className="text-[10px] font-mono text-slate-400 truncate">
                ECLIPSE Control Plane
              </div>
            </div>
          </div>

          {/* Close button on mobile */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="md:hidden p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800"
            aria-label="Close navigation"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Navigation links */}
        <nav className="p-3 flex flex-col gap-0.5">
          <div className="px-3 py-1.5 text-[10px] font-mono uppercase tracking-wider text-slate-500 select-none">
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
                      ? 'bg-blue-600/20 text-blue-400 font-semibold border border-blue-500/30'
                      : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-transparent'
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
      <div className="p-3 border-t border-slate-800 bg-slate-950/60 flex flex-col gap-2.5">
        {/* Administrator info */}
        <div className="px-2 py-1.5 rounded bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-[11px] font-semibold text-white truncate">
            <span className="truncate">{adminName}</span>
            <span className="font-mono text-[9.5px] px-1.5 py-0.2 rounded bg-blue-950 text-blue-300 border border-blue-800 shrink-0 ml-1">
              ADMIN
            </span>
          </div>
          <div className="text-[10px] font-mono text-slate-400 mt-0.5">
            Badge: {badgeId}
          </div>
        </div>

        {/* Runtime Environment pill */}
        <div className="px-2 py-1 text-[10px] font-mono flex items-center justify-between text-slate-400 border border-slate-800/80 rounded bg-slate-900/50">
          <span className="text-slate-500">RUNTIME:</span>
          <span className="text-emerald-400 font-medium">ONLINE / AIR-GAP READY</span>
        </div>

        {/* Link to Operational Console */}
        <Link
          to="/screening"
          className="flex items-center justify-between px-2.5 py-1.5 rounded text-xs text-slate-300 hover:text-white hover:bg-slate-800 transition-colors border border-slate-800"
        >
          <span className="text-[11px]">Checkpoint Console</span>
          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
        </Link>

        {/* Sign Out */}
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center justify-center gap-2 w-full px-2.5 py-1.5 text-xs text-red-400 hover:text-red-300 hover:bg-red-950/40 rounded border border-red-900/40 transition-colors cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sign Out Administrator</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col md:flex-row bg-slate-950 text-slate-100 font-sans w-full max-w-full overflow-x-hidden">
      {/* Mobile Top Header */}
      <header className="md:hidden h-14 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between sticky top-0 z-30 w-full shrink-0">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="p-1.5 rounded text-slate-400 hover:text-white hover:bg-slate-800 border border-slate-700"
            aria-label="Open navigation menu"
          >
            <Menu className="w-4 h-4" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded bg-blue-600 flex items-center justify-center text-white font-bold text-xs">
              <Shield className="w-3.5 h-3.5" />
            </div>
            <span className="text-xs font-bold tracking-wider uppercase text-white">
              Admin Console
            </span>
          </div>
        </div>

        <div className="text-[10.5px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700">
          {badgeId}
        </div>
      </header>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/70 z-40 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Mobile Slide-in Drawer */}
      <aside
        className={`md:hidden fixed top-0 bottom-0 left-0 w-64 max-w-[80vw] z-50 transform transition-transform duration-200 ease-in-out shadow-2xl ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {sidebarContent}
      </aside>

      {/* Desktop Fixed Sidebar */}
      <aside className="hidden md:block w-64 shrink-0 h-screen sticky top-0 overflow-y-auto">
        {sidebarContent}
      </aside>

      {/* Main Admin Workspace */}
      <main className="flex-1 min-w-0 bg-slate-950 p-4 sm:p-6 lg:p-8 overflow-y-auto w-full max-w-full">
        <div className="max-w-[1500px] mx-auto min-w-0">
          {children}
        </div>
      </main>
    </div>
  );
}
