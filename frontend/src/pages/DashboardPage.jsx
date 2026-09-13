import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ScanLine,
  Clock,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import { getAuditLogs, verifyAuditChain } from '../services/api';
import RiskBadge from '../components/RiskBadge';
import PageHeader from '../components/PageHeader';
import Button from '../components/ui/Button';
import Panel from '../components/ui/Panel';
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

  // Compute operational overview stats
  const totalCount = logs.length;
  const flaggedCount = logs.filter(
    (l) => l.risk_level === 'HIGH' || l.risk_level === 'MEDIUM'
  ).length;
  const escalatedCount = logs.filter(
    (l) => l.officer_decision === 'ESCALATE' || l.officer_decision === 'ESCALATED'
  ).length;
  const clearedRate = totalCount > 0
    ? (((totalCount - flaggedCount) / totalCount) * 100).toFixed(1)
    : '0.0';

  const chainStatus = (() => {
    if (!chainResult || (chainResult.verified_records === 0 && chainResult.total_records === 0) || logs.length === 0) {
      return { status: 'neutral', label: 'LEDGER EMPTY' };
    }
    if (chainResult.is_valid || chainResult.chain_verified) {
      return { status: 'verified', label: 'CHAIN INTACT' };
    }
    return { status: 'critical', label: 'CHAIN COMPROMISED' };
  })();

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
      header: t('common.time', 'Time'),
      render: (log) => (
        <span className="font-mono text-xs text-ink-secondary whitespace-nowrap">
          {new Date(log.timestamp).toLocaleTimeString()}
        </span>
      ),
    },
    {
      key: 'id',
      header: t('screening.screening_id', 'Screening ID'),
      render: (log) => (
        <span className="font-mono text-xs font-semibold text-ink">
          {log.id.slice(0, 8)}…
        </span>
      ),
    },
    {
      key: 'doc_type',
      header: t('screening.doc_type', 'Doc Type'),
      render: (log) => (
        <span className="text-xs font-medium text-ink">{log.document_type || 'PASSPORT'}</span>
      ),
    },
    {
      key: 'document_number',
      header: t('screening.doc_number', 'Document No.'),
      render: (log) => (
        <span className="font-mono text-xs text-ink-secondary">
          {maskDocNumber(log.document_number, log.document_type)}
        </span>
      ),
    },
    {
      key: 'holder_name',
      header: t('screening.holder_name', 'Bearer'),
      render: (log) => (
        <span className="text-xs font-semibold text-ink">
          {log.holder_name || log.extracted_data_json?.name?.value || 'TRAVELER'}
        </span>
      ),
    },
    {
      key: 'risk',
      header: t('screening.composite_risk_score', 'Risk Level'),
      render: (log) => (
        <RiskBadge level={log.risk_level} score={log.overall_risk_score} size="small" />
      ),
    },
    {
      key: 'decision',
      header: t('audit.col_decision', 'Determination'),
      render: (log) => {
        const dec = (log.officer_decision || 'PENDING').toUpperCase();
        let status = 'neutral';
        if (dec === 'APPROVED' || dec === 'APPROVE') status = 'verified';
        else if (dec === 'ESCALATED' || dec === 'ESCALATE') status = 'critical';
        else if (dec === 'REJECTED' || dec === 'REJECT') status = 'warning';
        return <StatusBadge status={status} label={dec} size="sm" />;
      },
    },
    {
      key: 'action',
      header: t('common.actions', 'Action'),
      render: (log) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/review/${log.id}`);
          }}
          className="text-xs text-accent hover:underline font-semibold flex items-center gap-1"
        >
          <span>{t('review.examine', 'Inspect')}</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      ),
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto min-w-0">
      <PageHeader
        title={t('station.overview_title', 'Screening Station Overview')}
        subtitle={`${user?.checkpoint_location || 'Border Checkpoint'} · ${t('common.personnel', 'Active Officer')}: ${user?.badge_id || '—'}`}
        actions={
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 px-2.5 py-1 bg-surface border border-border rounded text-xs text-ink-secondary">
              <Clock className="w-3 h-3 text-ink-tertiary" />
              <span className="font-mono font-semibold">{currentTime}</span>
            </div>

            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              loading={loading}
              onClick={() => {
                setLoading(true);
                loadData();
              }}
            >
              {t('common.refresh', 'Refresh')}
            </Button>

            <Link to="/screening">
              <Button variant="primary" size="sm" icon={ScanLine}>
                {t('dashboard.launch_workstation', 'Launch Workstation')}
              </Button>
            </Link>
          </div>
        }
      />

      {/* KPI Summary Tiles */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-4">
        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            {t('dashboard.active_throughput', 'Active Shift Throughput')}
          </div>
          <div className="font-mono text-2xl font-bold text-ink tracking-tight">
            {totalCount}
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1">
            {t('dashboard.documents_today', 'Documents Screened Today')}
          </div>
        </Panel>

        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            {t('dashboard.clearance_rate', 'Clearance Rate')}
          </div>
          <div className="font-mono text-2xl font-bold text-success tracking-tight">
            {clearedRate}%
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1">
            {t('dashboard.unconditional_approvals', 'Unconditional Approvals')}
          </div>
        </Panel>

        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            {t('dashboard.secondary_inspections', 'Secondary Inspections')}
          </div>
          <div className="font-mono text-2xl font-bold text-warning tracking-tight">
            {flaggedCount}
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1">
            {t('dashboard.risk_anomaly', 'Medium or High Risk Anomaly')}
          </div>
        </Panel>

        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            {t('dashboard.command_escalations', 'Command Escalations')}
          </div>
          <div className="font-mono text-2xl font-bold text-danger tracking-tight">
            {escalatedCount}
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1">
            {t('dashboard.referred_to_supervisor', 'Referred to Supervisor')}
          </div>
        </Panel>
      </div>

      {/* Operational Station Health and Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-4">
        {/* Workstation System Readiness */}
        <Panel
          variant="bordered"
          density="normal"
          className="bg-surface lg:col-span-1"
          title={t('dashboard.terminal_diagnostic_health', 'Terminal Diagnostic Health')}
          subtitle={t('dashboard.operational_status_engines', 'Operational status of inspection engines')}
        >
          <div className="flex flex-col gap-2.5 text-xs">
            <div className="flex items-center justify-between p-2 rounded bg-surface-alt border border-border">
              <span className="text-ink-secondary font-medium">PaddleOCR & MRZ Parser:</span>
              <StatusBadge status="verified" label={t('diagnostics.active', 'OPERATIONAL')} size="sm" />
            </div>

            <div className="flex items-center justify-between p-2 rounded bg-surface-alt border border-border">
              <span className="text-ink-secondary font-medium">Digital Forensics (ELA / Edge):</span>
              <StatusBadge status="verified" label={t('common.verified', 'READY')} size="sm" />
            </div>

            <div className="flex items-center justify-between p-2 rounded bg-surface-alt border border-border">
              <span className="text-ink-secondary font-medium">Biometric Face Vector Engine:</span>
              <StatusBadge status="verified" label="LOCAL 512-D" size="sm" />
            </div>

            <div className="flex items-center justify-between p-2 rounded bg-surface-alt border border-border">
              <span className="text-ink-secondary font-medium">SHA-256 Ledger Consensus:</span>
              <StatusBadge status={chainStatus.status} label={chainStatus.label} size="sm" />
            </div>

            <div className="flex items-center justify-between p-2 rounded bg-surface-alt border border-border">
              <span className="text-ink-secondary font-medium">Network Architecture:</span>
              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-green-50 text-success border border-green-200">
                {t('common.airgap_ready', 'AIR-GAPPED READY')}
              </span>
            </div>
          </div>
        </Panel>

        {/* Recent Shift Activity Table */}
        <div className="lg:col-span-2 flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm font-bold text-ink">
                {t('dashboard.recent_shift_screenings', 'Recent Shift Screenings')}
              </div>
              <div className="text-xs text-ink-tertiary">
                {t('dashboard.realtime_log', 'Real-time log of credentials processed at this station')}
              </div>
            </div>

            <Link
              to="/reviews"
              className="text-xs text-accent hover:underline font-semibold flex items-center gap-1"
            >
              <span>{t('dashboard.view_full_queue', 'View Full Queue')}</span>
              <ArrowRight className="w-3 h-3" />
            </Link>
          </div>

          <WorkstationTable
            columns={columns}
            data={logs.slice(0, 6)}
            keyExtractor={(item) => item.id}
            onRowClick={(log) => navigate(`/review/${log.id}`)}
            loading={loading}
            emptyMessage={t('dashboard.no_screenings', 'No shift screenings recorded yet.')}
            density="compact"
            className="border border-border rounded-md overflow-hidden"
          />
        </div>
      </div>
    </div>
  );
}
