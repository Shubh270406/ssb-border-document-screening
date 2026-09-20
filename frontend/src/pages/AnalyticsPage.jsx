import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  RefreshCw,
  ScanLine,
} from 'lucide-react';
import { getAuditLogs, getCheckpoints } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export default function AnalyticsPage() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = React.useCallback(async () => {
    try {
      const [logsData, cpsData] = await Promise.all([
        getAuditLogs({ limit: 150 }).catch(() => []),
        getCheckpoints().catch(() => []),
      ]);
      setLogs(logsData || []);
      setCheckpoints(cpsData || []);
    } catch (err) {
      console.warn('Analytics data load fallback:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const [provenanceFilter, setProvenanceFilter] = useState('ALL'); // 'ALL' | 'OPERATIONAL' | 'SYNTHETIC'

  const filteredLogs = React.useMemo(() => {
    return logs.filter((l) => {
      const isSynthetic = l.is_synthetic === true || l.source_type === 'SYNTHETIC';
      if (provenanceFilter === 'OPERATIONAL') return !isSynthetic;
      if (provenanceFilter === 'SYNTHETIC') return isSynthetic;
      return true;
    });
  }, [logs, provenanceFilter]);

  const total = filteredLogs.length;
  const lowRiskCount = filteredLogs.filter((l) => l.risk_level === 'LOW').length;
  const medRiskCount = filteredLogs.filter((l) => l.risk_level === 'MEDIUM').length;
  const highRiskCount = filteredLogs.filter((l) => l.risk_level === 'HIGH').length;

  const lowPct = total > 0 ? ((lowRiskCount / total) * 100).toFixed(1) : '0.0';
  const medPct = total > 0 ? ((medRiskCount / total) * 100).toFixed(1) : '0.0';
  const highPct = total > 0 ? ((highRiskCount / total) * 100).toFixed(1) : '0.0';

  const approvedCount = filteredLogs.filter((l) => l.officer_decision === 'APPROVED' || l.officer_decision === 'APPROVE').length;
  const escalatedCount = filteredLogs.filter((l) => l.officer_decision === 'ESCALATED' || l.officer_decision === 'ESCALATE').length;
  const rejectedCount = filteredLogs.filter((l) => l.officer_decision === 'REJECTED' || l.officer_decision === 'REJECT').length;
  const pendingCount = filteredLogs.filter((l) => !l.officer_decision || l.officer_decision === 'PENDING').length;

  const appPct = total > 0 ? ((approvedCount / total) * 100).toFixed(1) : '0.0';
  const escPct = total > 0 ? ((escalatedCount / total) * 100).toFixed(1) : '0.0';
  const rejPct = total > 0 ? ((rejectedCount / total) * 100).toFixed(1) : '0.0';
  const pendPct = total > 0 ? ((pendingCount / total) * 100).toFixed(1) : '0.0';

  // Processing Latency
  const validTimes = filteredLogs.filter((l) => l.processing_time_ms && l.processing_time_ms > 0).map((l) => l.processing_time_ms);
  const avgProcessingTime = validTimes.length > 0
    ? (validTimes.reduce((a, b) => a + b, 0) / validTimes.length).toFixed(0)
    : '450';

  // Checkpoint distribution
  const cpCounts = checkpoints.map((cp) => {
    const count = filteredLogs.filter(
      (l) =>
        l.checkpoint_location?.toLowerCase().includes(cp.name?.toLowerCase()) ||
        l.checkpoint_id === cp.id
    ).length;
    return { name: cp.name, code: cp.checkpoint_code, count };
  });
  const maxCpCount = Math.max(1, ...cpCounts.map((c) => c.count));

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-7 py-5 sm:py-6 pb-8 flex flex-col gap-4 min-w-0 font-sans">
      {/* SECTION 37 HEADER: OPERATIONS ANALYTICS */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="page-title text-text-primary font-bold tracking-tight">
            OPERATIONS ANALYTICS
          </h1>
          <p className="text-xs text-text-secondary font-mono mt-0.5">
            Real-time checkpoint throughput, risk stratification, and outcome intelligence
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono">
          <div className="inline-flex rounded-[6px] border border-border bg-surface-secondary p-0.5 text-xs">
            <button
              type="button"
              onClick={() => setProvenanceFilter('ALL')}
              className={`px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer ${
                provenanceFilter === 'ALL' ? 'bg-blue text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              ALL
            </button>
            <button
              type="button"
              onClick={() => setProvenanceFilter('OPERATIONAL')}
              className={`px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer ${
                provenanceFilter === 'OPERATIONAL' ? 'bg-blue text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              OPERATIONAL
            </button>
            <button
              type="button"
              onClick={() => setProvenanceFilter('SYNTHETIC')}
              className={`px-2.5 py-1 rounded-[4px] text-[11px] font-bold cursor-pointer ${
                provenanceFilter === 'SYNTHETIC' ? 'bg-blue text-white' : 'text-text-secondary hover:text-text-primary'
              }`}
            >
              TRAINING
            </button>
          </div>

          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="h-[36px] px-3 rounded-[6px] border border-border hover:bg-surface-secondary text-text-primary text-xs font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-text-secondary ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* 1. LIVE THROUGHPUT STRIP (Section 37: Single connected telemetry strip, not 4 cards) */}
      <div className="cockpit-panel p-0 overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border font-mono">
          <div className="p-4 flex flex-col justify-between min-h-[80px]">
            <span className="text-[10.5px] uppercase font-bold text-text-muted">TOTAL SCREENINGS</span>
            <div className="text-2xl sm:text-3xl font-bold text-text-primary tabular-nums mt-1">{total}</div>
            <span className="text-[10px] text-text-secondary mt-1">N = {total} AUDITED TRANSACTIONS</span>
          </div>

          <div className="p-4 flex flex-col justify-between min-h-[80px]">
            <span className="text-[10.5px] uppercase font-bold text-text-muted">CLEARANCE RATE</span>
            <div className="text-2xl sm:text-3xl font-bold text-[#17834B] dark:text-[#22C55E] tabular-nums mt-1">{appPct}%</div>
            <span className="text-[10px] text-text-secondary mt-1">{approvedCount} UNCONDITIONAL CLEARS</span>
          </div>

          <div className="p-4 flex flex-col justify-between min-h-[80px]">
            <span className="text-[10.5px] uppercase font-bold text-text-muted">SECONDARY INTERCEPTIONS</span>
            <div className="text-2xl sm:text-3xl font-bold text-[#B76E00] dark:text-[#F59E0B] tabular-nums mt-1">{rejectedCount + escalatedCount}</div>
            <span className="text-[10px] text-text-secondary mt-1">{rejPct}% HOLDS · {escPct}% ESCALATIONS</span>
          </div>

          <div className="p-4 flex flex-col justify-between min-h-[80px]">
            <span className="text-[10.5px] uppercase font-bold text-text-muted">AVG PROCESSING LATENCY</span>
            <div className="text-2xl sm:text-3xl font-bold text-text-primary tabular-nums mt-1">{avgProcessingTime}<span className="text-xs font-normal text-text-muted ml-0.5">ms</span></div>
            <span className="text-[10px] text-text-secondary mt-1">OFFLINE EDGE INFERENCE</span>
          </div>
        </div>
      </div>

      {total === 0 ? (
        <div className="cockpit-panel p-10 text-center space-y-3 font-mono">
          <div className="text-sm font-bold text-text-primary uppercase tracking-wider">
            NO TELEMETRY RECORDED IN ACTIVE FILTER
          </div>
          <p className="text-xs text-text-secondary max-w-md mx-auto font-sans">
            No audit records match the current filter selection ({provenanceFilter}). Switch the provenance filter to ALL or initiate document screenings to populate operational statistics.
          </p>
          <div className="pt-2">
            <Link
              to="/screening"
              className="inline-flex items-center gap-1.5 h-[36px] px-4 rounded-[6px] bg-blue text-white text-xs font-bold font-mono"
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>Open Screening Console</span>
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* 2. MIDDLE SPLIT: RISK DISTRIBUTION | CASE OUTCOMES (Section 37) */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* RISK DISTRIBUTION */}
            <div className="cockpit-panel p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-text-primary">
                  RISK DISTRIBUTION
                </span>
                <span className="text-[10px] font-mono text-text-muted">TRI-TIER STRATIFICATION</span>
              </div>

              <div className="flex flex-col gap-3 font-mono text-xs pt-1">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[#17834B] dark:text-[#22C55E] font-bold">LOW RISK (&lt; 30)</span>
                    <strong className="text-text-primary tabular-nums">{lowRiskCount} ({lowPct}%)</strong>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary border border-border rounded-[4px] overflow-hidden">
                    <div className="h-full bg-[#17834B] dark:bg-[#22C55E]" style={{ width: `${lowPct}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[#B76E00] dark:text-[#F59E0B] font-bold">MEDIUM RISK (30 - 64)</span>
                    <strong className="text-text-primary tabular-nums">{medRiskCount} ({medPct}%)</strong>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary border border-border rounded-[4px] overflow-hidden">
                    <div className="h-full bg-[#B76E00] dark:bg-[#F59E0B]" style={{ width: `${medPct}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-[#C43D3D] dark:text-[#EF4444] font-bold">HIGH RISK (&ge; 65)</span>
                    <strong className="text-text-primary tabular-nums">{highRiskCount} ({highPct}%)</strong>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary border border-border rounded-[4px] overflow-hidden">
                    <div className="h-full bg-[#C43D3D] dark:bg-[#EF4444]" style={{ width: `${highPct}%` }} />
                  </div>
                </div>
              </div>
            </div>

            {/* CASE OUTCOMES */}
            <div className="cockpit-panel p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between border-b border-border pb-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-text-primary">
                  CASE OUTCOMES
                </span>
                <span className="text-[10px] font-mono text-text-muted">ADJUDICATION STATUS</span>
              </div>

              <div className="flex flex-col gap-3 font-mono text-xs pt-1">
                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-text-primary font-bold">CLEAR (APPROVED)</span>
                    <strong className="text-text-primary tabular-nums">{approvedCount} ({appPct}%)</strong>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary border border-border rounded-[4px] overflow-hidden">
                    <div className="h-full bg-[#17834B] dark:bg-[#22C55E]" style={{ width: `${appPct}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-text-primary font-bold">HOLD (SECONDARY INSPECTION)</span>
                    <strong className="text-text-primary tabular-nums">{rejectedCount} ({rejPct}%)</strong>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary border border-border rounded-[4px] overflow-hidden">
                    <div className="h-full bg-[#B76E00] dark:bg-[#F59E0B]" style={{ width: `${rejPct}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-text-primary font-bold">ESCALATE (SUPERVISOR QUEUE)</span>
                    <strong className="text-text-primary tabular-nums">{escalatedCount} ({escPct}%)</strong>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary border border-border rounded-[4px] overflow-hidden">
                    <div className="h-full bg-[#C43D3D] dark:bg-[#EF4444]" style={{ width: `${escPct}%` }} />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between mb-1">
                    <span className="text-text-muted font-bold">PENDING ADJUDICATION</span>
                    <strong className="text-text-secondary tabular-nums">{pendingCount} ({pendPct}%)</strong>
                  </div>
                  <div className="w-full h-2.5 bg-surface-secondary border border-border rounded-[4px] overflow-hidden">
                    <div className="h-full bg-border-strong" style={{ width: `${pendPct}%` }} />
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* 3. BOTTOM: CHECKPOINT ACTIVITY (Section 37) */}
          <div className="cockpit-panel p-4 flex flex-col gap-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-text-primary">
                CHECKPOINT ACTIVITY
              </span>
              <span className="text-[10px] font-mono text-text-muted">{checkpoints.length} TERMINAL OUTPOSTS</span>
            </div>

            <div className="flex flex-col gap-2.5 font-mono text-xs">
              {cpCounts.length === 0 ? (
                <div className="text-text-muted py-4 text-center">Loading terminal distribution…</div>
              ) : (
                cpCounts.map((cp, idx) => (
                  <div key={idx}>
                    <div className="flex justify-between mb-1 text-[11.5px]">
                      <div>
                        <span className="font-bold text-text-primary">{cp.name}</span>
                        {cp.code && <span className="text-text-muted ml-1.5">({cp.code})</span>}
                      </div>
                      <span className="font-bold text-text-primary tabular-nums">{cp.count} scans</span>
                    </div>
                    <div className="w-full h-2 bg-surface-secondary border border-border rounded-[4px] overflow-hidden">
                      <div
                        className="h-full bg-blue transition-all"
                        style={{ width: `${Math.min(100, (cp.count / maxCpCount) * 100)}%` }}
                      />
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
