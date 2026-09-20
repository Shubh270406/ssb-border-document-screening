import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, ChevronDown, Menu, Activity, ShieldCheck, MapPin } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import LanguageToggle from './LanguageToggle';
import ThemeToggle from './ThemeToggle';

export default function TopBar({
  user,
  checkpoints = [],
  selectedCheckpoint,
  onCheckpointChange,
  onOpenDiagnostics,
  onLogout,
  onToggleMobileNav,
}) {
  const { t } = useLanguage();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Determine authorized checkpoints for this personnel
  let authorizedCheckpoints = checkpoints;
  if (user?.role !== 'ADMIN' && Array.isArray(user?.assigned_checkpoints) && user.assigned_checkpoints.length > 0) {
    const assignedIdsOrCodes = new Set(
      user.assigned_checkpoints.map((cp) => (typeof cp === 'string' ? cp : cp.checkpoint_code || cp.id))
    );
    const filtered = checkpoints.filter(
      (cp) => assignedIdsOrCodes.has(cp.id) || assignedIdsOrCodes.has(cp.checkpoint_code)
    );
    if (filtered.length > 0) {
      authorizedCheckpoints = filtered;
    } else if (typeof user.assigned_checkpoints[0] === 'object') {
      authorizedCheckpoints = user.assigned_checkpoints;
    }
  }

  const activeCpCode = selectedCheckpoint?.checkpoint_code || user?.checkpoint_id || 'ICP-01';
  const activeCpName = selectedCheckpoint?.name || user?.checkpoint_location || 'Agartala Integrated Checkpost';

  return (
    <header className="w-full min-w-0 h-[56px] bg-[#07182D] text-slate-100 border-b border-[#182845] px-3 sm:px-6 flex items-center justify-between sticky top-0 z-30 select-none max-w-full">
      {/* Left: Mobile Nav Toggle + [SSB] ECLIPSE / SCREENING CONSOLE + Checkpoint Selector */}
      <div className="flex items-center gap-3 sm:gap-4 min-w-0">
        {/* Mobile menu button (<768px) */}
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="md:hidden p-1.5 rounded-[6px] text-slate-300 hover:text-white hover:bg-[#0E2038] border border-[#243548] shrink-0 cursor-pointer"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* [SSB] ECLIPSE / SCREENING CONSOLE */}
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="px-1.5 py-0.5 rounded-[4px] bg-[#1F5E9C] flex items-center justify-center text-white font-mono font-bold text-[11px] tracking-wider shrink-0 border border-blue-400/30">
            SSB
          </div>
          <div className="flex items-baseline gap-1.5 min-w-0">
            <span className="font-bold text-[14px] tracking-wide text-white uppercase shrink-0">
              ECLIPSE
            </span>
            <span className="text-slate-400 font-mono text-[12px] hidden sm:inline-block">/</span>
            <span className="text-[11px] font-mono text-slate-300 tracking-wider uppercase hidden sm:inline-block truncate">
              {t('common.screening_console', 'SCREENING CONSOLE')}
            </span>
          </div>
        </div>

        {/* Active Checkpoint Display & Multi-Terminal Switcher [Checkpoint ▼] */}
        <div className="flex items-center gap-2 min-w-0 sm:ml-2 sm:pl-3 sm:border-l sm:border-[#1E304E]">
          <MapPin className="w-3.5 h-3.5 text-[#4C8AC7] shrink-0 hidden sm:inline-block" />
          {authorizedCheckpoints.length > 1 ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <select
                value={selectedCheckpoint?.id || selectedCheckpoint?.checkpoint_code || ''}
                onChange={onCheckpointChange}
                className="h-[30px] text-xs bg-[#0E1A2B] hover:bg-[#14233A] border border-[#243548] rounded-[6px] px-2 text-slate-200 font-mono font-medium cursor-pointer focus-visible:ring-1 focus-visible:ring-[#4C8AC7] transition-colors max-w-[140px] xs:max-w-[180px] sm:max-w-[280px] truncate"
                title="Switch Checkpoint"
              >
                {authorizedCheckpoints.map((cp) => {
                  const val = cp.id || cp.checkpoint_code;
                  const label = cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name;
                  return (
                    <option key={val} value={val} className="bg-[#07182D] text-slate-100">
                      {label}
                    </option>
                  );
                })}
              </select>
            </div>
          ) : (
            <div className="text-xs font-mono text-slate-300 truncate max-w-[120px] xs:max-w-[160px] sm:max-w-[320px]">
              <span className="text-white font-semibold">{activeCpCode}</span>
              <span className="hidden sm:inline text-slate-400"> · {activeCpName}</span>
            </div>
          )}
        </div>
      </div>

      {/* Right: System Status + Officer Badge + Language (EN|HI) + Theme (☼/☾) */}
      <div className="flex items-center gap-2 sm:gap-3 shrink-0">
        {/* SYSTEM ● ONLINE */}
        <button
          type="button"
          onClick={onOpenDiagnostics}
          title={t('common.system_diagnostics', 'System Diagnostics')}
          className="flex items-center gap-1.5 px-2.5 py-1 rounded-[6px] text-xs font-mono text-slate-300 hover:text-white bg-[#0E1A2B] hover:bg-[#14233A] transition-colors cursor-pointer border border-[#243548] shrink-0"
        >
          <span className="text-slate-400 font-mono text-[10px] uppercase hidden xs:inline tracking-wider">SYSTEM</span>
          <span className="relative flex h-2 w-2 shrink-0">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#17834B] opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#17834B]"></span>
          </span>
          <span className="text-[11px] font-bold text-emerald-400 tracking-wider uppercase">ONLINE</span>
        </button>

        {/* Officer: SSB-7741 */}
        {user && (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2 px-2.5 py-1 rounded-[6px] bg-[#0E1A2B] hover:bg-[#14233A] transition-colors text-left cursor-pointer border border-[#243548]"
              aria-haspopup="true"
              aria-expanded={dropdownOpen}
            >
              <div className="text-xs font-mono text-slate-200">
                <span className="text-slate-400 hidden sm:inline">Officer: </span>
                <span className="font-semibold text-white">{user.badge_id || 'SSB-7741'}</span>
              </div>
              <ChevronDown className="w-3 h-3 text-slate-400" />
            </button>

            {/* Officer Session Dropdown */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-1.5 w-60 bg-surface border border-border rounded-[8px] shadow-lg py-1.5 z-50 animate-in fade-in duration-100">
                <div className="px-3.5 py-2.5 border-b border-border">
                  <div className="text-xs font-semibold text-text-primary">{user.full_name || 'Personnel'}</div>
                  <div className="text-[11px] font-mono-code text-text-secondary mt-0.5">
                    {t('common.badge_id', 'Badge ID')}: <span className="font-bold text-text-primary">{user.badge_id || ''}</span>
                  </div>
                  <div className="text-[10.5px] font-mono text-blue uppercase tracking-wider mt-0.5 font-bold">
                    {t('common.role', 'Role')}: {user.role || ''}
                  </div>
                </div>

                <div className="py-1">
                  {user.role === 'ADMIN' && (
                    <Link
                      to="/admin"
                      onClick={() => setDropdownOpen(false)}
                      className="w-full px-3.5 py-2 text-xs font-semibold text-blue flex items-center gap-2 hover:bg-blue-subtle transition-colors text-left"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" />
                      <span>{t('common.admin_control_plane', 'Admin Control Plane')}</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenDiagnostics();
                    }}
                    className="w-full px-3.5 py-2 text-xs text-text-primary flex items-center gap-2 hover:bg-surface-secondary transition-colors text-left"
                  >
                    <Activity className="w-3.5 h-3.5 text-text-secondary" />
                    <span>{t('common.system_diagnostics', 'System Diagnostics')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onLogout();
                    }}
                    className="w-full px-3.5 py-2 text-xs text-danger flex items-center gap-2 hover:bg-danger-subtle transition-colors text-left"
                  >
                    <LogOut className="w-3.5 h-3.5 text-danger" />
                    <span>{t('common.sign_out', 'Sign Out Session')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* EN | HI */}
        <LanguageToggle />

        {/* ☼ / ☾ */}
        <ThemeToggle />
      </div>
    </header>
  );
}
