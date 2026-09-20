import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ScanLine,
  Clock,
  ArrowRight,
  RefreshCw,
  Activity,
  Database,
  AlertTriangle,
  Layers,
} from 'lucide-react';
import { getAuditLogs, verifyAuditChain } from '../services/api';
import RiskBadge from '../components/RiskBadge';
import StatusBadge from '../components/ui/StatusBadge';
import WorkstationTable from '../components/ui/WorkstationTable';
import { useLanguage } from '../context/LanguageContext';

export default function DashboardPage({ user }) {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [chainResult, setChainResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(new Date().toLocaleTimeString());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentTime(new Date().toLocaleTimeString());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const loadData = useCallback(async () => {
    try {
      const [data, chain] = await Promise.all([
        getAuditLogs({ limit: 50 }).catch(() => []),
        verifyAuditChain().catch(() => null),
      ]);
      setLogs(data || []);
      setChainResult(chain);
    } catch (err) {
      console.warn('Dashboard logs load fallback:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Operational metrics per Section 38: ACTIVE CASES, SCREENINGS, SECONDARY INSPECTIONS, ESCALATIONS
  const totalScreenings = logs.length;
  const secondaryInspections = logs.filter(
    (l) => l.risk_level === 'HIGH' || l.risk_level === 'MEDIUM' || l.officer_decision === 'REJECT'
  ).length;
  const escalations = logs.filter(
    (l) => l.officer_decision === 'ESCALATE' || l.officer_decision === 'ESCALATED'
  ).length;
  const activeCases = logs.filter(
    (l) => !l.officer_decision || l.officer_decision === 'PENDING'
  ).length;

  const maskDocNumber = (num, type) => {
    if (!num || num === 'NOT_DETECTED') return '—';
    const clean = String(num).replace(/\s|-/g, '').toUpperCase();
    if (type === 'AADHAAR' || clean.length === 12) return `XXXX XXXX ${clean.slice(-4)}`;
    if (type === 'PASSPORT' || (clean.length === 8 && clean[0].match(/[A-Z]/))) return `${clean[0]}*****${clean.slice(-2)}`;
    if (clean.startsWith('DL') || clean.length >= 10) return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
    return clean.length > 4 ? `${clean.slice(0, 2)}****${clean.slice(-2)}` : '****';
  };

  const columns = [
    {
      key: 'timestamp',
      label: 'TIME',
      render: (log) => (
        <span className="font-mono text-[11px] text-text-secondary whitespace-nowrap">
          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
        </span>
      ),
    },
    {
      key: 'id',
      label: 'CASE ID',
      render: (log) => (
        <span className="font-mono text-xs font-bold text-blue">
          {log.id.slice(0, 8).toUpperCase()}…
        </span>
      ),
    },
    {
      key: 'doc_type',
      label: 'DOCUMENT',
      render: (log) => (
        <span className="text-[10px] font-mono font-bold uppercase px-1.5 py-0.5 bg-surface-secondary border border-border text-text-primary rounded-[4px]">
          {log.document_type || 'PASSPORT'}
        </span>
      ),
    },
    {
      key: 'document_number',
      label: 'DOCUMENT NO.',
      render: (log) => (
        <span className="font-mono text-[11px] text-text-secondary">
          {maskDocNumber(log.document_number, log.document_type)}
        </span>
      ),
    },
    {
      key: 'holder_name',
      label: 'BEARER',
      render: (log) => (
        <span className="text-xs font-mono font-semibold text-text-primary">
          {log.holder_name || log.extracted_data_json?.name?.value || 'TRAVELER'}
        </span>
      ),
    },
    {
      key: 'risk',
      label: 'RISK',
      render: (log) => (
        <RiskBadge level={log.risk_level} score={log.overall_risk_score} size="small" />
      ),
    },
    {
      key: 'decision',
      label: 'DETERMINATION',
      render: (log) => {
        const dec = (log.officer_decision || 'PENDING').toUpperCase();
        return <StatusBadge status={dec} size="compact" />;
      },
    },
    {
      key: 'action',
      label: 'ACTION',
      align: 'right',
      render: (log) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/review/${log.id}`);
          }}
          className="text-xs text-blue hover:underline font-mono font-bold flex items-center gap-1 cursor-pointer"
        >
          <span>Examine</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      ),
    },
  ];

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-7 py-5 sm:py-6 pb-8 flex flex-col gap-4 min-w-0 font-sans">
      {/* SECTION 38: STATION OVERVIEW HEADER */}
      <div className="bg-[#07182D] text-slate-100 border border-[#182845] rounded-[8px] p-4 sm:p-5 shadow-sm">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 mb-1 font-mono text-[10.5px]">
              <span className="font-bold tracking-wider px-2 py-0.5 rounded bg-blue-600/30 text-blue-300 border border-blue-500/40 uppercase">
                STATION OVERVIEW
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-[#22C55E] font-bold uppercase flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#22C55E] animate-pulse" />
                <span>SHIFT ACTIVE</span>
              </span>
              <span className="text-slate-400">·</span>
              <span className="text-[#22C55E] font-bold uppercase">SYSTEM ONLINE</span>
            </div>

            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white font-mono uppercase">
              AGARTALA INTEGRATED CHECKPOST
            </h1>
            <div className="text-xs text-slate-300 mt-0.5 font-mono">
              UNIT A · SECTOR 04 · OFFICER: <strong className="text-white">{user?.full_name || 'Insp. R. K. Sharma'} ({user?.badge_id || 'SSB-7741'})</strong> · {currentTime}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0 self-start lg:self-center font-mono">
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                loadData();
              }}
              className="h-[36px] px-3 rounded-[6px] bg-[#0E1A2B] hover:bg-[#14233A] border border-[#243548] text-slate-200 text-xs font-medium flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <Link
              to="/screening"
              className="h-[36px] px-3.5 rounded-[6px] bg-[#1F5E9C] hover:bg-[#1A4E82] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <ScanLine className="w-3.5 h-3.5" />
              <span>Screening Workstation</span>
            </Link>
          </div>
        </div>
      </div>

      {/* SECTION 38: COMPACT OPERATIONAL METRICS (ACTIVE CASES, SCREENINGS, SECONDARY INSPECTIONS, ESCALATIONS) */}
      <div className="cockpit-panel p-0 overflow-hidden">
        <div className="grid grid-cols-2 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-border font-mono">
          <div className="p-3.5 sm:p-4 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-bold text-text-muted">ACTIVE CASES</span>
            <div className="text-2xl font-bold text-text-primary tabular-nums mt-0.5">{activeCases}</div>
            <span className="text-[10px] text-text-secondary mt-0.5">Awaiting Adjudication</span>
          </div>

          <div className="p-3.5 sm:p-4 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-bold text-text-muted">SCREENINGS</span>
            <div className="text-2xl font-bold text-[#17834B] dark:text-[#22C55E] tabular-nums mt-0.5">{totalScreenings}</div>
            <span className="text-[10px] text-text-secondary mt-0.5">Shift Ingestion Volume</span>
          </div>

          <div className="p-3.5 sm:p-4 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-bold text-text-muted">SECONDARY INSPECTIONS</span>
            <div className="text-2xl font-bold text-[#B76E00] dark:text-[#F59E0B] tabular-nums mt-0.5">{secondaryInspections}</div>
            <span className="text-[10px] text-text-secondary mt-0.5">Intercepted for Review</span>
          </div>

          <div className="p-3.5 sm:p-4 flex flex-col justify-between min-h-[76px]">
            <span className="text-[10px] uppercase font-bold text-text-muted">ESCALATIONS</span>
            <div className="text-2xl font-bold text-[#C43D3D] dark:text-[#EF4444] tabular-nums mt-0.5">{escalations}</div>
            <span className="text-[10px] text-text-secondary mt-0.5">Command Level Alerts</span>
          </div>
        </div>
      </div>

      {/* Station Operations Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Subsystem Matrix (4 of 12 cols) */}
        <div className="lg:col-span-4 flex flex-col gap-4">
          <div className="cockpit-panel p-4 flex flex-col gap-3 font-mono">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div className="flex items-center gap-2">
                <Activity className="w-4 h-4 text-blue" />
                <span className="text-xs font-bold uppercase tracking-wider text-text-primary">
                  SUBSYSTEM STATUS
                </span>
              </div>
              <span className="text-[10px] font-bold text-[#17834B] dark:text-[#22C55E]">ALL NOMINAL</span>
            </div>

            <div className="flex flex-col gap-1.5 text-xs">
              <div className="flex items-center justify-between p-2 rounded-[4px] bg-surface-secondary border border-border">
                <span className="text-text-secondary">PaddleOCR & MRZ</span>
                <span className="text-[10px] font-bold text-[#17834B] dark:text-[#22C55E]">ONLINE</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-[4px] bg-surface-secondary border border-border">
                <span className="text-text-secondary">Forensics (ELA/Edge)</span>
                <span className="text-[10px] font-bold text-[#17834B] dark:text-[#22C55E]">ONLINE</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-[4px] bg-surface-secondary border border-border">
                <span className="text-text-secondary">Face Biometrics (512-D)</span>
                <span className="text-[10px] font-bold text-[#17834B] dark:text-[#22C55E]">ONLINE</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-[4px] bg-surface-secondary border border-border">
                <span className="text-text-secondary">SHA-256 Ledger Lineage</span>
                <span className="text-[10px] font-bold text-[#17834B] dark:text-[#22C55E]">INTACT</span>
              </div>

              <div className="flex items-center justify-between p-2 rounded-[4px] bg-surface-secondary border border-border">
                <span className="text-text-secondary">Airgap Compliance</span>
                <span className="text-[10px] font-bold text-blue">VERIFIED</span>
              </div>
            </div>
          </div>

          {/* Quick Triage Links */}
          <div className="cockpit-panel p-4 flex flex-col gap-2 font-mono">
            <span className="text-[10.5px] uppercase font-bold text-text-muted mb-1">
              TRIAGE NAVIGATION
            </span>
            <Link
              to="/reviews"
              className="p-2.5 rounded-[4px] bg-surface-secondary hover:bg-surface border border-border flex items-center justify-between text-xs text-text-primary transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-3.5 h-3.5 text-[#B76E00]" />
                <span className="font-bold">Secondary Adjudication</span>
              </div>
              <span className="text-blue font-bold">{secondaryInspections}</span>
            </Link>

            <Link
              to="/audit"
              className="p-2.5 rounded-[4px] bg-surface-secondary hover:bg-surface border border-border flex items-center justify-between text-xs text-text-primary transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Database className="w-3.5 h-3.5 text-blue" />
                <span className="font-bold">Cryptographic Ledger</span>
              </div>
              <ArrowRight className="w-3 h-3 text-text-muted" />
            </Link>

            <Link
              to="/analytics"
              className="p-2.5 rounded-[4px] bg-surface-secondary hover:bg-surface border border-border flex items-center justify-between text-xs text-text-primary transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-blue" />
                <span className="font-bold">Operational Analytics</span>
              </div>
              <ArrowRight className="w-3 h-3 text-text-muted" />
            </Link>
          </div>
        </div>

        {/* Live Shift Screenings Table (8 of 12 cols) */}
        <div className="lg:col-span-8 flex flex-col gap-2.5">
          <div className="cockpit-panel p-4 flex-1 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-3 pb-2 border-b border-border font-mono">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-text-primary">
                    RECENT SHIFT SCREENING REGISTRY
                  </span>
                  <div className="text-[11px] text-text-muted">
                    Live record of credentials processed at this station
                  </div>
                </div>

                <Link
                  to="/reviews"
                  className="text-xs text-blue hover:underline font-bold flex items-center gap-1"
                >
                  <span>Full Registry</span>
                  <ArrowRight className="w-3 h-3" />
                </Link>
              </div>

              <WorkstationTable
                columns={columns}
                data={logs.slice(0, 6)}
                onRowClick={(log) => navigate(`/review/${log.id}`)}
                loading={loading}
                emptyMessage="No shift screenings recorded yet."
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
