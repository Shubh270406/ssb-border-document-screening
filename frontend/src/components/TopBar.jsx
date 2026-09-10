import React, { useState, useRef, useEffect } from 'react';
import { LogOut, ChevronDown, Menu, Activity } from 'lucide-react';

export default function TopBar({
  user,
  checkpoints = [],
  selectedCheckpoint,
  onCheckpointChange,
  onOpenDiagnostics,
  onLogout,
  onToggleMobileNav,
}) {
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

  const isSupervisor = user?.role === 'SUPERVISOR' || user?.role === 'ADMIN';

  // Extract initials
  const initials = user?.full_name
    ? user.full_name
        .split(' ')
        .map((n) => n[0])
        .slice(0, 2)
        .join('')
        .toUpperCase()
    : 'RS';

  const cpLabel =
    selectedCheckpoint?.checkpoint_code ||
    selectedCheckpoint?.name ||
    user?.checkpoint_location ||
    'CHECKPOINT 04';

  return (
    <header className="w-full min-w-0 h-14 bg-surface border-b border-border px-3 sm:px-6 flex items-center justify-between sticky top-0 z-30 select-none max-w-full">
      {/* Left: Mobile Nav Toggle + Wordmark + Checkpoint */}
      <div className="flex items-center gap-2 sm:gap-4 min-w-0">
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
          <span className="font-semibold text-sm tracking-wider text-ink uppercase shrink-0">
            ECLIPSE
          </span>
          <span className="hidden sm:inline-block w-px h-3 bg-border-strong self-center shrink-0" />
          <span className="text-xs font-mono-code text-ink-secondary truncate max-w-[85px] sm:max-w-[280px]">
            {cpLabel}
          </span>
        </div>

        {/* Supervisor Checkpoint Switcher if multiple available */}
        {isSupervisor && checkpoints.length > 1 && (
          <div className="hidden lg:flex items-center ml-1">
            <select
              value={selectedCheckpoint?.id || ''}
              onChange={onCheckpointChange}
              className="h-7 text-xs bg-surface-alt border border-border rounded-sm px-2 text-ink font-medium cursor-pointer focus-visible:ring-1 focus-visible:ring-accent"
              title="Switch Checkpoint Location"
            >
              {checkpoints.map((cp) => (
                <option key={cp.id} value={cp.id}>
                  {cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Right: Subsystem Status + Officer Profile Dropdown */}
      <div className="flex items-center gap-1.5 sm:gap-4 shrink-0">
        {/* System Status Indicator Dot & Label */}
        <button
          type="button"
          onClick={onOpenDiagnostics}
          title="Inspect Subsystem Diagnostics"
          className="flex items-center gap-1.5 px-2 py-1 rounded-sm text-xs font-medium text-ink-secondary hover:text-ink hover:bg-surface-alt transition-colors cursor-pointer border border-transparent hover:border-border shrink-0"
        >
          <span className="w-2 h-2 rounded-full bg-success shrink-0 ring-2 ring-success/20" />
          <span className="hidden sm:inline">System Nominal</span>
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
                  {user.full_name || 'Inspector R. Sharma'}
                </div>
                <div className="text-[10.5px] font-mono-code text-ink-secondary">
                  {user.badge_id || 'SSB-7741'}
                </div>
              </div>

              <ChevronDown className="w-3.5 h-3.5 text-ink-secondary" />
            </button>

            {/* Dropdown Menu */}
            {dropdownOpen && (
              <div className="absolute right-0 mt-1 w-56 bg-surface border border-border rounded shadow-md py-1.5 z-50 animate-in fade-in duration-100">
                <div className="px-3 py-2 border-b border-border">
                  <div className="text-xs font-semibold text-ink">{user.full_name || 'Officer'}</div>
                  <div className="text-[11px] font-mono-code text-ink-secondary">Badge: {user.badge_id || 'SSB-7741'}</div>
                  <div className="text-[10.5px] text-ink-secondary uppercase tracking-[0.04em] mt-0.5 font-semibold text-accent">
                    Role: {user.role || 'OFFICER'}
                  </div>
                </div>

                <div className="py-1">
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenDiagnostics();
                    }}
                    className="w-full px-3 py-2 text-xs text-ink flex items-center gap-2 hover:bg-surface-alt transition-colors text-left"
                  >
                    <Activity className="w-3.5 h-3.5 text-ink-secondary" />
                    <span>System Diagnostics</span>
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
                    <span>Sign Out Session</span>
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
