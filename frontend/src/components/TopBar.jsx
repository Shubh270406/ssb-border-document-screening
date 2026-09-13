import React, { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, ChevronDown, Menu, Activity, ShieldCheck } from 'lucide-react';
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

  // Extract initials dynamically from authenticated user
  const initials = user?.full_name
    ? user.full_name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'SSB';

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

  const activeCpCode = selectedCheckpoint?.checkpoint_code || user?.checkpoint_id || '';
  const activeCpName = selectedCheckpoint?.name || user?.checkpoint_location || 'Assigned Terminal';

  return (
    <header className="w-full min-w-0 h-14 bg-surface border-b border-border px-3 sm:px-6 flex items-center justify-between sticky top-0 z-30 select-none max-w-full">
      {/* Left: Mobile Nav Toggle + Wordmark + Checkpoint */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0">
        {/* Mobile menu button (<768px) */}
        <button
          type="button"
          onClick={onToggleMobileNav}
          className="md:hidden p-1.5 rounded-sm text-ink-secondary hover:text-ink hover:bg-surface-alt border border-border shrink-0"
          aria-label="Toggle navigation menu"
        >
          <Menu className="w-4 h-4" />
        </button>

        {/* Wordmark (small, medium-weight, operational) */}
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-bold text-sm tracking-wider text-ink uppercase shrink-0">
            ECLIPSE
          </span>
          <span className="text-[10px] bg-accent/10 text-accent font-mono px-1.5 py-0.5 rounded border border-accent/20 hidden sm:inline-block shrink-0">
            SSB
          </span>
        </div>

        {/* Active Checkpoint Display & Multi-Terminal Switcher */}
        <div className="flex items-center gap-1.5 min-w-0 sm:ml-2 sm:pl-3 sm:border-l sm:border-border">
          {authorizedCheckpoints.length > 1 ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="hidden xl:inline-block text-[10px] font-bold tracking-wider text-ink-tertiary uppercase shrink-0">
                ACTIVE CHECKPOINT:
              </span>
              <select
                value={selectedCheckpoint?.id || selectedCheckpoint?.checkpoint_code || ''}
                onChange={onCheckpointChange}
                className="h-7 text-xs bg-surface-alt hover:bg-surface border border-border rounded px-2 py-0.5 text-ink font-mono font-medium cursor-pointer focus-visible:ring-1 focus-visible:ring-accent transition-colors max-w-[110px] xs:max-w-[150px] sm:max-w-[280px] truncate"
                title="Switch Operational Checkpoint Terminal"
              >
                {authorizedCheckpoints.map((cp) => {
                  const val = cp.id || cp.checkpoint_code;
                  const label = cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name;
                  return (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  );
                })}
              </select>
            </div>
          ) : (
            <div className="text-xs font-mono text-ink-secondary truncate max-w-[110px] xs:max-w-[150px] sm:max-w-[340px]">
              <span className="hidden xl:inline-block text-[10px] font-bold text-ink-tertiary uppercase mr-1">
                ACTIVE CHECKPOINT:
              </span>
              <strong className="text-ink">{activeCpCode}</strong>
              <span className="hidden sm:inline"> — {activeCpName}</span>
            </div>
          )}
        </div>
      </div>

      {/* Right: Language + Theme + Subsystem Status + Officer Profile Dropdown */}
      <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
        {/* Language Switcher (EN | हिंदी) */}
        <LanguageToggle />

        {/* Theme Toggle (Light | Dark) */}
        <ThemeToggle />

        {/* System Status Indicator Dot & Label */}
        <button
          type="button"
          onClick={onOpenDiagnostics}
          title={t('common.system_diagnostics', 'System Diagnostics')}
          className="flex items-center gap-1.5 px-2 py-1 rounded-sm text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-alt transition-colors cursor-pointer border border-transparent hover:border-border shrink-0"
        >
          <span className="w-2 h-2 rounded-full bg-success shrink-0 ring-2 ring-success/20" />
          <span className="hidden sm:inline">{t('common.system_nominal', 'System Nominal')}</span>
        </button>

        {/* Officer Identity Avatar & Session Dropdown */}
        {user && (
          <div className="relative" ref={dropdownRef}>
            <button
              type="button"
              onClick={() => setDropdownOpen(!dropdownOpen)}
              className="flex items-center gap-2 p-1 rounded-sm hover:bg-surface-alt transition-colors text-left cursor-pointer border border-transparent hover:border-border"
              aria-haspopup="true"
              aria-expanded={dropdownOpen}
            >
              {/* Initials avatar */}
              <div className="w-7 h-7 rounded-sm bg-accent text-white flex items-center justify-center font-semibold text-xs tracking-tight shrink-0">
                {initials}
              </div>

              <div className="hidden sm:block leading-tight text-left">
                <div className="text-xs font-medium text-ink truncate max-w-[130px]">
                  {user.full_name || t('common.personnel', 'Personnel')}
                </div>
                <div className="text-[10.5px] font-mono-code text-ink-secondary">
                  {user.badge_id || ''}
                </div>
              </div>

              <ChevronDown className="w-3.5 h-3.5 text-ink-secondary" />
            </button>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-1 w-56 bg-surface border border-border rounded shadow-md py-1.5 z-50 animate-in fade-in duration-100">
                <div className="px-3 py-2 border-b border-border">
                  <div className="text-xs font-semibold text-ink">{user.full_name || t('common.personnel', 'Personnel')}</div>
                  <div className="text-[11px] font-mono-code text-ink-secondary">{t('common.badge_id', 'Badge ID')}: {user.badge_id || ''}</div>
                  <div className="text-[10.5px] text-ink-secondary uppercase tracking-[0.04em] mt-0.5 font-semibold text-accent">
                    {t('common.role', 'Role')}: {user.role || ''}
                  </div>
                </div>

                <div className="py-1">
                  {user.role === 'ADMIN' && (
                    <Link
                      to="/admin"
                      onClick={() => setDropdownOpen(false)}
                      className="w-full px-3 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 flex items-center gap-2 hover:bg-blue-500/10 transition-colors text-left"
                    >
                      <ShieldCheck className="w-3.5 h-3.5 text-blue-500" />
                      <span>{t('common.admin_control_plane', 'Admin Control Plane')}</span>
                    </Link>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenDiagnostics();
                    }}
                    className="w-full px-3 py-2 text-xs text-ink flex items-center gap-2 hover:bg-surface-alt transition-colors text-left"
                  >
                    <Activity className="w-3.5 h-3.5 text-ink-secondary" />
                    <span>{t('common.system_diagnostics', 'System Diagnostics')}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onLogout();
                    }}
                    className="w-full px-3 py-2 text-xs text-danger flex items-center gap-2 hover:bg-danger-subtle transition-colors text-left"
                  >
                    <LogOut className="w-3.5 h-3.5 text-danger" />
                    <span>{t('common.sign_out', 'Sign Out Session')}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </header>
  );
}
