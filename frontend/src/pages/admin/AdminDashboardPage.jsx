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
} from 'lucide-react';
import {
  getOfficers,
  getCheckpoints,
  getBlacklistDocuments,
  getSystemHealth,
  getSecurityEvents,
  verifyAuditChain,
} from '../../services/api';

export default function AdminDashboardPage({ user: _user }) {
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
        getSecurityEvents({ limit: 6 }).catch(() => []),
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
  const suspendedOfficers = officers.filter((o) => o.status === 'SUSPENDED').length;
  const activeCheckpoints = checkpoints.filter((c) => c.status === 'ACTIVE').length;

  return (
    <div className="space-y-6">
      {/* Top Banner / Title */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-blue-400 font-semibold mb-1">
            <ShieldCheck className="w-4 h-4" />
            <span>CENTRAL ADMINISTRATIVE CONTROL PLANE</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            System Administration & Operational Overview
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Border screening infrastructure telemetry, security personnel directory, and cryptographic audit ledger
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-2 px-3 py-1.5 text-xs rounded-md bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {/* Primary KPI Metric Cards (Real backend counts only) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {/* Active Officers */}
        <div className="p-4 rounded-lg bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider text-[10.5px]">Active Personnel</span>
            <Users className="w-4 h-4 text-blue-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {loading ? '—' : activeOfficers}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              / {loading ? '—' : officers.length} total
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {suspendedOfficers > 0 ? (
              <span className="text-amber-400 font-medium">{suspendedOfficers} suspended</span>
            ) : (
              <span>All registered active</span>
            )}
          </div>
        </div>

        {/* Active Checkpoints */}
        <div className="p-4 rounded-lg bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider text-[10.5px]">Border Checkpoints</span>
            <MapPin className="w-4 h-4 text-emerald-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {loading ? '—' : activeCheckpoints}
            </span>
            <span className="text-xs text-slate-400 font-mono">
              / {loading ? '—' : checkpoints.length} deployed
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Indo-Nepal & Indo-Bangladesh frontiers
          </div>
        </div>

        {/* Watchlist Records */}
        <div className="p-4 rounded-lg bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider text-[10.5px]">Lookout Watchlist</span>
            <ShieldAlert className="w-4 h-4 text-red-400" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-bold font-mono text-white">
              {loading ? '—' : watchlists.length}
            </span>
            <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-amber-950/80 text-amber-300 border border-amber-800/60">
              SYNTHETIC
            </span>
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Active lookout circulars in registry
          </div>
        </div>

        {/* Audit Chain Integrity */}
        <div className="p-4 rounded-lg bg-slate-900 border border-slate-800">
          <div className="flex items-center justify-between text-slate-400 text-xs mb-2">
            <span className="font-semibold uppercase tracking-wider text-[10.5px]">Audit-Chain Integrity</span>
            <ScrollText className="w-4 h-4 text-purple-400" />
          </div>
          <div className="flex items-center gap-2">
            {chainStatus?.chain_verified ? (
              <span className="text-sm font-bold font-mono text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                VERIFIED INTACT
              </span>
            ) : chainStatus?.error_count > 0 ? (
              <span className="text-sm font-bold font-mono text-red-400 flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                INTEGRITY BREACH
              </span>
            ) : (
              <span className="text-sm font-bold font-mono text-slate-300">
                {loading ? 'Verifying…' : 'NOMINAL'}
              </span>
            )}
          </div>
          <div className="text-[11px] font-mono text-slate-500 mt-1 truncate">
            {chainStatus?.verified_records != null ? `${chainStatus.verified_records} blocks chained (SHA-256)` : 'SHA-256 block hash chaining'}
          </div>
        </div>
      </div>

      {/* Two Columns: Recent Security Events & Subsystem Telemetry */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left (2 cols): Recent Security & Authentication Events */}
        <div className="lg:col-span-2 rounded-lg bg-slate-900 border border-slate-800 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-bold text-white tracking-tight">
                Recent Security & Authentication Events
              </h2>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Cryptographically hashed audit log of personnel authentications and terminal events
              </p>
            </div>
            <Link
              to="/admin/audit"
              className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
            >
              <span>View Full Ledger</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {loading ? (
            <div className="py-8 text-center text-xs text-slate-500">
              Loading security audit events…
            </div>
          ) : securityEvents.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              No security events recorded in current ledger.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10.5px] uppercase tracking-wider text-slate-500 font-mono">
                    <th className="pb-2 font-medium">Timestamp</th>
                    <th className="pb-2 font-medium">Event Type</th>
                    <th className="pb-2 font-medium">Personnel</th>
                    <th className="pb-2 font-medium">Terminal / Details</th>
                    <th className="pb-2 font-medium">Hash Linkage</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {securityEvents.map((evt) => {
                    const isAlert = evt.event_type.includes('UNAUTHORIZED') || evt.event_type.includes('FAILED');
                    return (
                      <tr key={evt.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="py-2.5 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {evt.timestamp ? new Date(evt.timestamp).toLocaleTimeString() : '—'}
                        </td>
                        <td className="py-2.5 whitespace-nowrap">
                          <span
                            className={`font-mono text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                              isAlert
                                ? 'bg-red-950 text-red-300 border border-red-800'
                                : 'bg-slate-800 text-slate-300 border border-slate-700'
                            }`}
                          >
                            {evt.event_type}
                          </span>
                        </td>
                        <td className="py-2.5 whitespace-nowrap text-slate-200">
                          <span className="font-semibold">{evt.officer_name || evt.officer_id}</span>
                          <span className="text-[10px] font-mono text-slate-500 ml-1.5">
                            ({evt.officer_id})
                          </span>
                        </td>
                        <td className="py-2.5 text-slate-300 truncate max-w-[200px]" title={evt.details || ''}>
                          {evt.checkpoint_location ? (
                            <span className="font-medium text-slate-200">{evt.checkpoint_location} · </span>
                          ) : null}
                          <span className="text-slate-400 text-[11px]">{evt.details || '—'}</span>
                        </td>
                        <td className="py-2.5 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                          {evt.event_hash ? `${evt.event_hash.slice(0, 10)}…` : '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right (1 col): System Architecture & Subsystem Health */}
        <div className="rounded-lg bg-slate-900 border border-slate-800 p-4 sm:p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-bold text-white tracking-tight">
                Screening Subsystems
              </h2>
              <Link
                to="/admin/system-health"
                className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 font-medium"
              >
                <span>Diagnostics</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2 text-xs">
              <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-200">OCR & MRZ Parser</div>
                  <div className="text-[10.5px] text-slate-500">ICAO 9303 TD1/TD2/TD3 + Verhoeff</div>
                </div>
                <span className="font-mono text-[10.5px] font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/60">
                  {systemHealth?.ocr_engine === 'available' ? 'OPERATIONAL' : 'ACTIVE'}
                </span>
              </div>

              <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-200">Biometric Verification</div>
                  <div className="text-[10.5px] text-slate-500">
                    {systemHealth?.face_engine_name || 'ArcFace ONNX / Spatial Gradient 512-D'}
                  </div>
                </div>
                <span className="font-mono text-[10.5px] font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/60">
                  LOCAL 512-D
                </span>
              </div>

              <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-200">Database Ledger</div>
                  <div className="text-[10.5px] text-slate-500 font-mono">
                    {systemHealth?.database_type?.toUpperCase() || 'SQLITE'} ({systemHealth?.database === 'connected' ? 'Connected' : 'Degraded'})
                  </div>
                </div>
                <span className="font-mono text-[10.5px] font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/60">
                  READY
                </span>
              </div>

              <div className="p-2.5 rounded bg-slate-950/70 border border-slate-800/80 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-slate-200">Air-Gapped Operation</div>
                  <div className="text-[10.5px] text-slate-500">Zero Cloud / Outpost Capable</div>
                </div>
                <span className="font-mono text-[10.5px] font-semibold text-emerald-400 bg-emerald-950/60 px-2 py-0.5 rounded border border-emerald-800/60">
                  SUPPORTED
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span>VERSION: {systemHealth?.version || '2.0.0'}</span>
            <span className="text-slate-400">SIH26188 ECLIPSE</span>
          </div>
        </div>
      </div>
    </div>
  );
}
