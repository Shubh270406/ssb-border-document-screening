import React, { useState, useEffect, useCallback } from 'react';
import {
  ScrollText,
  ShieldCheck,
  Download,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
  Search,
} from 'lucide-react';
import {
  getSecurityEvents,
  getAuditLogs,
  verifyAuditChain,
  exportAuditLogsCsv,
} from '../../services/api';
import Button from '../../components/ui/Button';

export default function AdminAuditPage() {
  const [activeSubTab, setActiveSubTab] = useState('security'); // 'security' | 'screening'
  const [securityEvents, setSecurityEvents] = useState([]);
  const [screeningLogs, setScreeningLogs] = useState([]);
  const [chainVerification, setChainVerification] = useState(null);
  const [verifyingChain, setVerifyingChain] = useState(false);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [exporting, setExporting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [seData, slData, cvData] = await Promise.all([
        getSecurityEvents({ limit: 100 }).catch(() => []),
        getAuditLogs({ limit: 100 }).catch(() => []),
        verifyAuditChain().catch(() => null),
      ]);
      setSecurityEvents(seData || []);
      setScreeningLogs(slData || []);
      setChainVerification(cvData);
    } catch (err) {
      console.warn('Failed loading audit data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleVerifyChain = async () => {
    setVerifyingChain(true);
    try {
      const result = await verifyAuditChain();
      setChainVerification(result);
    } catch {
      alert('Audit chain verification failed to complete.');
    } finally {
      setVerifyingChain(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      await exportAuditLogsCsv();
    } catch {
      alert('CSV Export failed. Verify network connectivity.');
    } finally {
      setExporting(false);
    }
  };

  const filteredSecurity = securityEvents.filter((e) => {
    const q = search.toLowerCase();
    return (
      !search ||
      (e.event_type || '').toLowerCase().includes(q) ||
      (e.officer_name || '').toLowerCase().includes(q) ||
      (e.officer_id || '').toLowerCase().includes(q) ||
      (e.details || '').toLowerCase().includes(q) ||
      (e.checkpoint_location || '').toLowerCase().includes(q)
    );
  });

  const filteredScreening = screeningLogs.filter((l) => {
    const q = search.toLowerCase();
    return (
      !search ||
      (l.id || '').toLowerCase().includes(q) ||
      (l.document_number || '').toLowerCase().includes(q) ||
      (l.officer_name || '').toLowerCase().includes(q) ||
      (l.checkpoint_location || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-blue-400 font-semibold mb-1">
            <ScrollText className="w-4 h-4" />
            <span>CRYPTOGRAPHIC AUDIT LEDGER // IMMUTABLE EVIDENCE</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Security & Screening Audit Trail
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Immutable administrative logs, terminal authentication events, and SHA-256 block hash chain verification
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={RefreshCw}
            loading={verifyingChain}
            onClick={handleVerifyChain}
            className="bg-slate-900 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800"
          >
            Verify Chain Hash
          </Button>

          <Button
            variant="primary"
            size="sm"
            icon={Download}
            loading={exporting}
            onClick={handleExportCsv}
            className="bg-blue-600 hover:bg-blue-500 text-white"
          >
            Export CSV
          </Button>
        </div>
      </div>

      {/* Audit Chain Cryptographic Consensus Banner */}
      <div className="p-4 rounded-lg bg-slate-900 border border-slate-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-md bg-purple-950/80 border border-purple-800/60 flex items-center justify-center text-purple-400 shrink-0">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <div className="text-xs font-bold text-white flex items-center gap-2">
              <span>SHA-256 Audit-Chain Integrity:</span>
              {chainVerification?.chain_verified ? (
                <span className="text-emerald-400 font-mono text-[11px] font-bold flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  VERIFIED INTACT
                </span>
              ) : chainVerification?.error_count > 0 ? (
                <span className="text-red-400 font-mono text-[11px] font-bold flex items-center gap-1">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  HASH MISMATCH DETECTED
                </span>
              ) : (
                <span className="text-slate-400 font-mono text-[11px]">VERIFYING CONSENSUS…</span>
              )}
            </div>
            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
              Verified Records: <span className="text-slate-200 font-bold">{chainVerification?.verified_records ?? '—'}</span> blocks · Tampering Errors: <span className="text-slate-200 font-bold">{chainVerification?.error_count ?? 0}</span>
            </div>
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-400 bg-slate-950 px-3 py-1.5 rounded border border-slate-800 self-stretch sm:self-auto flex items-center justify-between sm:justify-start gap-2">
          <span className="text-slate-500">ROOT GENESIS:</span>
          <span className="text-purple-400 font-bold">SHA-256 SEEDED</span>
        </div>
      </div>

      {/* Subtab Toggle & Search */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="flex border-b sm:border-b-0 border-slate-800 gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('security');
              setSearch('');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-t-md sm:rounded-md transition-colors ${
              activeSubTab === 'security'
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
            }`}
          >
            Authentication & Security Events ({securityEvents.length})
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveSubTab('screening');
              setSearch('');
            }}
            className={`px-3 py-1.5 text-xs font-semibold rounded-t-md sm:rounded-md transition-colors ${
              activeSubTab === 'screening'
                ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                : 'text-slate-400 hover:text-white bg-slate-900 border border-slate-800'
            }`}
          >
            Screening Adjudication Trail ({screeningLogs.length})
          </button>
        </div>

        <div className="flex items-center gap-2 bg-slate-900 border border-slate-800 rounded px-2.5 py-1.5 w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <input
            type="text"
            placeholder={`Filter ${activeSubTab} events…`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none outline-none text-xs w-full text-white placeholder:text-slate-500"
          />
        </div>
      </div>

      {/* Table: Security Events */}
      {activeSubTab === 'security' && (
        <div className="rounded-lg bg-slate-900 border border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-[10.5px] uppercase tracking-wider text-slate-500 font-mono">
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Event Code</th>
                  <th className="px-4 py-3 font-medium">Personnel</th>
                  <th className="px-4 py-3 font-medium">Checkpoint Facility</th>
                  <th className="px-4 py-3 font-medium">Event Details</th>
                  <th className="px-4 py-3 font-medium">Block Hash Link</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      Loading security audit events…
                    </td>
                  </tr>
                ) : filteredSecurity.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                      No security audit events recorded matching criteria.
                    </td>
                  </tr>
                ) : (
                  filteredSecurity.map((evt) => {
                    const isAlert = evt.event_type.includes('UNAUTHORIZED') || evt.event_type.includes('FAILED');
                    return (
                      <tr key={evt.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {evt.timestamp ? new Date(evt.timestamp).toLocaleString() : '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold border ${
                              isAlert
                                ? 'bg-red-950 text-red-300 border-red-800'
                                : 'bg-slate-800 text-slate-300 border-slate-700'
                            }`}
                          >
                            {evt.event_type}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-200 whitespace-nowrap">
                          <span className="font-semibold">{evt.officer_name || evt.officer_id}</span>
                          <span className="text-[10px] font-mono text-slate-500 ml-1.5">
                            ({evt.officer_id})
                          </span>
                        </td>
                        <td className="px-4 py-3 text-slate-300 whitespace-nowrap">
                          {evt.checkpoint_location || '—'}
                        </td>
                        <td className="px-4 py-3 text-slate-400 max-w-sm">
                          {evt.details || '—'}
                        </td>
                        <td className="px-4 py-3 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                          {evt.event_hash ? `${evt.event_hash.slice(0, 12)}…` : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Table: Screening Logs */}
      {activeSubTab === 'screening' && (
        <div className="rounded-lg bg-slate-900 border border-slate-800 overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/60 text-[10.5px] uppercase tracking-wider text-slate-500 font-mono">
                  <th className="px-4 py-3 font-medium">Screening ID</th>
                  <th className="px-4 py-3 font-medium">Timestamp</th>
                  <th className="px-4 py-3 font-medium">Document Type</th>
                  <th className="px-4 py-3 font-medium">Masked Identifier</th>
                  <th className="px-4 py-3 font-medium">Assessed Risk</th>
                  <th className="px-4 py-3 font-medium">Officer Adjudication</th>
                  <th className="px-4 py-3 font-medium">Block Hash</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {loading ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      Loading screening audit trail…
                    </td>
                  </tr>
                ) : filteredScreening.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-4 py-12 text-center text-slate-500">
                      No screening audit records found.
                    </td>
                  </tr>
                ) : (
                  filteredScreening.map((log) => {
                    const isHigh = log.risk_level === 'HIGH';
                    const isMed = log.risk_level === 'MEDIUM';
                    return (
                      <tr key={log.id} className="hover:bg-slate-800/40 transition-colors">
                        <td className="px-4 py-3 font-mono text-[11px] font-bold text-white whitespace-nowrap">
                          {log.id.slice(0, 8)}…
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-slate-300 font-medium whitespace-nowrap">
                          {log.document_type || 'PASSPORT'}
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-200 whitespace-nowrap">
                          {log.document_number}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span
                            className={`font-mono text-[10px] px-2 py-0.5 rounded font-bold border ${
                              isHigh
                                ? 'bg-red-950 text-red-300 border-red-800'
                                : isMed
                                ? 'bg-amber-950 text-amber-300 border-amber-800'
                                : 'bg-emerald-950 text-emerald-300 border-emerald-800'
                            }`}
                          >
                            {log.risk_level} ({log.composite_score ?? 0}/100)
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] font-semibold text-slate-200 whitespace-nowrap">
                          {log.officer_decision || 'PENDING'}
                        </td>
                        <td className="px-4 py-3 font-mono text-[10px] text-slate-500 whitespace-nowrap">
                          {log.record_hash ? `${log.record_hash.slice(0, 12)}…` : '—'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
