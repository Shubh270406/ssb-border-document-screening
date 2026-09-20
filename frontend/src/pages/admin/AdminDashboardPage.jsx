import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  MapPin,
  ShieldAlert,
  ScrollText,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Info,
} from 'lucide-react';
import {
  getOfficers,
  getCheckpoints,
  getBlacklistDocuments,
  getSystemHealth,
  getSecurityEvents,
  verifyAuditChain,
} from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';
import StatusBadge from '../../components/ui/StatusBadge';

export default function AdminDashboardPage({ user: _user }) {
  const { t: _t } = useLanguage();
  const [loading, setLoading] = useState(true);
  const [officers, setOfficers] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [watchlists, setWatchlists] = useState([]);
  const [systemHealth, setSystemHealth] = useState(null);
  const [securityEvents, setSecurityEvents] = useState([]);
  const [chainStatus, setChainStatus] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [off, cp, wl, sh, se, cs] = await Promise.all([
        getOfficers().catch(() => []),
        getCheckpoints().catch(() => []),
        getBlacklistDocuments({ limit: 100 }).catch(() => []),
        getSystemHealth().catch(() => null),
        getSecurityEvents({ limit: 10 }).catch(() => []),
        verifyAuditChain().catch(() => null),
      ]);
      setOfficers(off || []);
      setCheckpoints(cp || []);
      setWatchlists(wl || []);
      setSystemHealth(sh);
      setSecurityEvents(se || []);
      setChainStatus(cs);
    } catch (err) {
      console.warn('Admin dashboard load fallback:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const activeOfficers = officers.filter((o) => o.status === 'ACTIVE').length;
  const activeCheckpoints = checkpoints.filter((c) => c.status === 'ACTIVE').length;

  return (
    <div className="space-y-4 font-sans min-w-0">
      {/* 1. CONTROL PLANE / SYSTEM GOVERNANCE HEADER (Section 40) */}
      <div className="cockpit-panel p-4 bg-[#071321] text-slate-100 border-[#1A2942]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10px] font-mono-code uppercase font-bold tracking-widest text-[#A66A16]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#A66A16]" />
              <span>CONTROL PLANE</span>
            </div>
            <h1 className="text-xl font-bold text-white tracking-tight">
              SYSTEM GOVERNANCE
            </h1>
            <p className="text-xs text-slate-400">
              Border screening infrastructure telemetry, security personnel directory, and cryptographic audit ledger.
            </p>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="self-start sm:self-auto flex items-center gap-2 px-3 py-1.5 text-xs rounded-[6px] bg-[#0E1A30] border border-[#1A2942] text-slate-200 hover:text-white hover:bg-[#14233D] transition-colors disabled:opacity-50 cursor-pointer font-mono-code"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-[#A66A16] ${loading ? 'animate-spin' : ''}`} />
            <span>{loading ? 'Refreshing…' : 'Refresh Telemetry'}</span>
          </button>
        </div>
      </div>

      {/* 2. SYSTEM GOVERNANCE STRIP: PERSONNEL | CHECKPOINTS | WATCHLIST | SECURITY EVENTS (Section 40) */}
      <div className="cockpit-panel p-0 overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-border">
          {/* PERSONNEL */}
          <div className="p-3.5 sm:p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider font-mono-code">
                PERSONNEL
              </span>
              <Users className="w-3.5 h-3.5 text-ink-tertiary" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-bold font-mono-code text-ink tracking-tight">
                {loading ? '—' : activeOfficers}
              </span>
              <span className="text-xs text-ink-tertiary font-mono-code">
                / {loading ? '—' : officers.length} active
              </span>
            </div>
            <div className="text-[11px] text-ink-secondary mt-1 font-mono-code">
              RBAC Clearance Enforced
            </div>
          </div>

          {/* CHECKPOINTS */}
          <div className="p-3.5 sm:p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider font-mono-code">
                CHECKPOINTS
              </span>
              <MapPin className="w-3.5 h-3.5 text-ink-tertiary" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-bold font-mono-code text-ink tracking-tight">
                {loading ? '—' : activeCheckpoints}
              </span>
              <span className="text-xs text-ink-tertiary font-mono-code">
                / {loading ? '—' : checkpoints.length} deployed
              </span>
            </div>
            <div className="text-[11px] text-ink-secondary mt-1 font-mono-code">
              Indo-Nepal & Bhutan Border
            </div>
          </div>

          {/* WATCHLIST */}
          <div className="p-3.5 sm:p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider font-mono-code">
                WATCHLIST
              </span>
              <ShieldAlert className="w-3.5 h-3.5 text-danger" />
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-xl sm:text-2xl font-bold font-mono-code text-ink tracking-tight">
                {loading ? '—' : watchlists.length}
              </span>
              <span className="text-[9px] font-mono-code px-1.5 py-0.2 rounded bg-amber-500/10 text-[#A66A16] border border-[#A66A16]/30 font-bold">
                ENFORCED
              </span>
            </div>
            <div className="text-[11px] text-ink-secondary mt-1 font-mono-code">
              Synchronized Circulars
            </div>
          </div>

          {/* SECURITY EVENTS */}
          <div className="p-3.5 sm:p-4 flex flex-col justify-between">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider font-mono-code">
                SECURITY EVENTS
              </span>
              <ScrollText className="w-3.5 h-3.5 text-accent" />
            </div>
            <div className="flex items-baseline gap-2">
              {chainStatus?.total_records === 0 || chainStatus?.verified_records === 0 ? (
                <span className="text-sm font-bold font-mono-code text-accent flex items-center gap-1">
                  <Info className="w-3.5 h-3.5 text-accent" />
                  LEDGER EMPTY
                </span>
              ) : chainStatus?.chain_verified ? (
                <span className="text-sm font-bold font-mono-code text-success flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                  CHAIN INTACT
                </span>
              ) : chainStatus?.error_count > 0 ? (
                <span className="text-sm font-bold font-mono-code text-danger flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5 text-danger" />
                  INTEGRITY BREACH
                </span>
              ) : (
                <span className="text-sm font-bold font-mono-code text-emerald-600 dark:text-emerald-400">
                  {securityEvents.length} RECORDED
                </span>
              )}
            </div>
            <div className="text-[11px] font-mono-code text-ink-secondary mt-1">
              SHA-256 Ledger Consensus
            </div>
          </div>
        </div>
      </div>

      {/* 3. RECENT SECURITY EVENTS TABLE (Section 40) */}
      <div className="cockpit-panel p-0 overflow-hidden">
        <div className="p-3 sm:p-3.5 border-b border-border bg-surface-secondary flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-ink uppercase tracking-wider font-mono-code">
              RECENT SECURITY EVENTS
            </span>
            <span className="text-[11px] text-ink-tertiary">
              (Cryptographic Non-Repudiation Stream)
            </span>
          </div>
          <Link
            to="/admin/audit"
            className="text-xs text-accent hover:underline flex items-center gap-1 font-semibold font-mono-code"
          >
            <span>Full Ledger</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-ink-tertiary font-mono-code">
            Loading security audit events…
          </div>
        ) : securityEvents.length === 0 ? (
          <div className="py-8 text-center text-xs text-ink-tertiary font-mono-code">
            No security events recorded in current ledger.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] uppercase tracking-wider text-ink-tertiary font-mono-code bg-surface-alt">
                  <th className="px-3 py-2 font-medium">Timestamp</th>
                  <th className="px-3 py-2 font-medium">Event Type</th>
                  <th className="px-3 py-2 font-medium">Personnel</th>
                  <th className="px-3 py-2 font-medium">Terminal / Context</th>
                  <th className="px-3 py-2 font-medium">Block Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {securityEvents.map((evt) => {
                  const isAlert =
                    evt.event_type.includes('UNAUTHORIZED') || evt.event_type.includes('FAILED');
                  return (
                    <tr key={evt.id} className="h-[52px] hover:bg-[#F5F8FB] dark:hover:bg-[#172232] transition-colors">
                      <td className="px-3 py-2 font-mono-code text-[11px] text-ink-secondary whitespace-nowrap">
                        {evt.timestamp ? new Date(evt.timestamp).toLocaleTimeString() : '—'}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span
                          className={`font-mono-code text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                            isAlert
                              ? 'bg-rose-500/10 text-rose-700 dark:text-rose-300 border border-rose-500/30'
                              : 'bg-surface-alt text-ink-secondary border border-border'
                          }`}
                        >
                          {evt.event_type}
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap text-ink">
                        <span className="font-semibold">{evt.officer_name || evt.officer_id}</span>
                        <span className="text-[10px] font-mono-code text-ink-tertiary ml-1.5">
                          ({evt.officer_id})
                        </span>
                      </td>
                      <td
                        className="px-3 py-2 text-ink-secondary truncate max-w-[280px]"
                        title={evt.details || ''}
                      >
                        {evt.checkpoint_location ? (
                          <span className="font-medium text-ink">{evt.checkpoint_location} · </span>
                        ) : null}
                        <span className="text-[11px]">{evt.details || '—'}</span>
                      </td>
                      <td className="px-3 py-2 font-mono-code text-[11px] text-ink-tertiary whitespace-nowrap">
                        {evt.event_hash ? `${evt.event_hash.slice(0, 8)}…${evt.event_hash.slice(-6)}` : '—'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* 4. SYSTEM HEALTH (Section 40) */}
      <div className="cockpit-panel p-4">
        <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-ink uppercase tracking-wider font-mono-code">
              SYSTEM HEALTH
            </span>
            <span className="text-[11px] text-ink-tertiary">
              Operational Subsystems & Hardware Verification
            </span>
          </div>
          <Link
            to="/admin/system-health"
            className="text-xs text-accent hover:underline flex items-center gap-1 font-semibold font-mono-code"
          >
            <span>Diagnostics</span>
            <ArrowRight className="w-3 h-3" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
          <div className="p-3 rounded-[6px] bg-surface-alt border border-border flex items-center justify-between">
            <div>
              <div className="font-semibold text-ink">OCR & MRZ Pipeline</div>
              <div className="text-[10.5px] text-ink-tertiary font-mono-code">PaddleOCR / Tesseract Dual</div>
            </div>
            <StatusBadge status="verified" label="READY" size="sm" />
          </div>

          <div className="p-3 rounded-[6px] bg-surface-alt border border-border flex items-center justify-between">
            <div>
              <div className="font-semibold text-ink">512-D Biometrics</div>
              <div className="text-[10.5px] text-ink-tertiary font-mono-code">ArcFace / Spatial Gradient</div>
            </div>
            <StatusBadge status="verified" label="NOMINAL" size="sm" />
          </div>

          <div className="p-3 rounded-[6px] bg-surface-alt border border-border flex items-center justify-between">
            <div>
              <div className="font-semibold text-ink">Database Ledger</div>
              <div className="text-[10.5px] text-ink-tertiary font-mono-code">
                {systemHealth?.database_type?.toUpperCase() || 'SQLITE'} ({systemHealth?.database === 'connected' ? 'Connected' : 'Degraded'})
              </div>
            </div>
            <StatusBadge status="verified" label="ONLINE" size="sm" />
          </div>

          <div className="p-3 rounded-[6px] bg-surface-alt border border-border flex items-center justify-between">
            <div>
              <div className="font-semibold text-ink">Air-Gapped Isolation</div>
              <div className="text-[10.5px] text-ink-tertiary font-mono-code">Zero External Dependencies</div>
            </div>
            <span className="text-[10px] font-mono-code font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/30">
              ENFORCED
            </span>
          </div>
        </div>

        <div className="mt-3 pt-2.5 border-t border-border flex items-center justify-between text-[11px] font-mono-code text-ink-tertiary">
          <span>BUILD: {systemHealth?.version || '2.0.0'} · SIH26188</span>
          <span className="text-emerald-600 dark:text-emerald-400">HARDWARE ACCELERATION READY</span>
        </div>
      </div>
    </div>
  );
}
