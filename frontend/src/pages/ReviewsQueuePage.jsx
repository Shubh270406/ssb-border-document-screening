import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  ArrowRight,
  ScanLine,
  RefreshCw,
} from 'lucide-react';
import { getAuditLogs, getCheckpoints } from '../services/api';
import PageHeader from '../components/PageHeader';
import WorkstationTable from '../components/ui/WorkstationTable';
import StatusBadge from '../components/ui/StatusBadge';
import Drawer from '../components/ui/Drawer';
import Button from '../components/ui/Button';
import { useLanguage } from '../context/LanguageContext';

export default function ReviewsQueuePage() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('flagged'); // 'flagged' | 'high' | 'medium' | 'low' | 'all'
  const [statusFilter, setStatusFilter] = useState(''); // '' | 'PENDING' | 'APPROVED' | 'ESCALATED' | 'REJECTED'
  const [docTypeFilter, setDocTypeFilter] = useState('');
  const [checkpointFilter, setCheckpointFilter] = useState('');
  const [provenanceFilter, setProvenanceFilter] = useState('all'); // 'all' | 'operational' | 'synthetic'

  // Selected screening for slide-over drawer
  const [selectedLog, setSelectedLog] = useState(null);

  const loadData = React.useCallback(async () => {
    try {
      const [logsData, cpData] = await Promise.all([
        getAuditLogs({ limit: 150 }).catch(() => []),
        getCheckpoints().catch(() => []),
      ]);
      setLogs(logsData || []);
      setCheckpoints(cpData || []);
    } catch (err) {
      console.warn('Reviews queue logs load fallback:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const maskDocNumber = (num, type) => {
    if (!num || num === 'NOT_DETECTED') return '—';
    const clean = String(num).replace(/\s|-/g, '').toUpperCase();
    if (type === 'AADHAAR' || clean.length === 12) return `XXXX XXXX ${clean.slice(-4)}`;
    if (type === 'PASSPORT' || (clean.length === 8 && clean[0].match(/[A-Z]/))) return `${clean[0]}*****${clean.slice(-2)}`;
    if (clean.startsWith('DL') || clean.length >= 10) return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
    return clean.length > 4 ? `${clean.slice(0, 2)}****${clean.slice(-2)}` : '****';
  };

  const isLogSynthetic = (log) => {
    if (log.is_synthetic === true) return true;
    if (log.source_type === 'SYNTHETIC') return true;
    if (log.source_type === 'OPERATIONAL') return false;
    return (
      log.pipeline_version?.includes('SYNTHETIC') ||
      log.raw_document_image_path?.includes('sample_') ||
      (log.validation_flags_json || []).some(
        (f) =>
          f.code?.includes('SYNTHETIC') ||
          f.code?.includes('BENCHMARK')
      )
    );
  };

  const getPrimaryReason = (log) => {
    const flags = log.validation_flags_json || [];
    if (flags.length > 0 && flags[0]?.human_explanation) return flags[0].human_explanation;
    if (flags.length > 0 && flags[0]?.message) return flags[0].message;
    if (log.tampering_score >= 50) return `Forensic tamper anomaly (${Math.round(log.tampering_score)}/100)`;
    if (log.screening_mode !== 'DOCUMENT_ONLY' && log.face_match_score !== null && log.face_match_score !== undefined && log.face_match_score < 70) {
      return `Biometric delta (${Math.round(log.face_match_score)}% similarity)`;
    }
    if (log.risk_level === 'HIGH') return 'Multi-signal risk threshold exceeded';
    return 'Standard verification routine';
  };

  // Filter application
  const filteredLogs = logs.filter((log) => {
    const isSynth = isLogSynthetic(log);
    if (provenanceFilter === 'operational' && isSynth) return false;
    if (provenanceFilter === 'synthetic' && !isSynth) return false;

    if (riskFilter === 'flagged') {
      if (log.risk_level !== 'HIGH' && log.risk_level !== 'MEDIUM') return false;
    } else if (riskFilter === 'high') {
      if (log.risk_level !== 'HIGH') return false;
    } else if (riskFilter === 'medium') {
      if (log.risk_level !== 'MEDIUM') return false;
    } else if (riskFilter === 'low') {
      if (log.risk_level !== 'LOW') return false;
    }

    if (statusFilter) {
      const dec = (log.officer_decision || 'PENDING').toUpperCase();
      if (statusFilter === 'PENDING' && dec !== 'PENDING') return false;
      if (statusFilter === 'APPROVED' && dec !== 'APPROVED' && dec !== 'APPROVE') return false;
      if (statusFilter === 'ESCALATED' && dec !== 'ESCALATED' && dec !== 'ESCALATE') return false;
      if (statusFilter === 'REJECTED' && dec !== 'REJECTED' && dec !== 'REJECT') return false;
    }

    if (docTypeFilter && log.document_type !== docTypeFilter) return false;

    if (checkpointFilter && !log.checkpoint_location?.toLowerCase().includes(checkpointFilter.toLowerCase())) {
      return false;
    }

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const docNum = (log.document_number || '').toLowerCase();
      const holder = (log.holder_name || log.extracted_data_json?.name?.value || '').toLowerCase();
      const id = (log.id || '').toLowerCase();
      const officer = (log.officer_id || '').toLowerCase();
      if (!docNum.includes(q) && !holder.includes(q) && !id.includes(q) && !officer.includes(q)) {
        return false;
      }
    }

    return true;
  });

  const highRiskCount = logs.filter((l) => l.risk_level === 'HIGH').length;
  const flaggedCount = logs.filter((l) => l.risk_level === 'HIGH' || l.risk_level === 'MEDIUM').length;
  const escalatedCount = logs.filter(
    (l) => l.officer_decision === 'ESCALATE' || l.officer_decision === 'ESCALATED'
  ).length;

  // Table column definition per §11
  const columns = [
    {
      key: 'id',
      label: t('review.col_case_id', 'CASE ID'),
      render: (log) => (
        <span className="font-mono-code font-semibold text-accent">
          {log.id.slice(0, 10)}…
        </span>
      ),
    },
    {
      key: 'provenance',
      label: t('audit.col_provenance', 'SOURCE'),
      render: (log) => {
        const isSynth = isLogSynthetic(log);
        return (
          <span
            className={`text-[9px] font-bold px-1.5 py-0.5 rounded border uppercase tracking-wider ${
              isSynth
                ? 'bg-purple-900/20 text-purple-400 border-purple-500/30'
                : 'bg-emerald-900/20 text-emerald-400 border-emerald-500/30'
            }`}
          >
            {isSynth ? 'SYNTHETIC' : 'OPERATIONAL'}
          </span>
        );
      },
    },
    {
      key: 'timestamp',
      label: t('common.time', 'TIME'),
      render: (log) => (
        <span className="font-mono-code text-ink-secondary text-[11px]">
          {log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}
        </span>
      ),
    },
    {
      key: 'document',
      label: t('screening.doc_number', 'DOCUMENT'),
      render: (log) => (
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-semibold tracking-wider uppercase px-1.5 py-0.2 bg-surface-alt border border-border text-ink rounded-sm">
            {log.document_type || 'DOC'}
          </span>
          <span className="font-mono-code text-[11px] text-ink-secondary">
            {maskDocNumber(log.document_number, log.document_type)}
          </span>
        </div>
      ),
    },
    {
      key: 'traveler',
      label: t('screening.holder_name', 'TRAVELER'),
      render: (log) => (
        <span className="font-medium text-ink">
          {log.holder_name || log.extracted_data_json?.name?.value || 'TRAVELER'}
        </span>
      ),
    },
    {
      key: 'risk',
      label: t('audit.col_risk_level', 'RISK'),
      render: (log) => (
        <StatusBadge
          status={log.risk_level || 'LOW'}
          score={log.overall_risk_score}
          size="compact"
        />
      ),
    },
    {
      key: 'reason',
      label: t('review.col_flags', 'PRIMARY FLAG'),
      render: (log) => {
        const r = getPrimaryReason(log);
        const isHigh = log.risk_level === 'HIGH';
        return (
          <span className={`truncate max-w-[220px] block ${isHigh ? 'text-danger font-medium' : 'text-ink-secondary'}`} title={r}>
            {r}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: t('common.status', 'STATUS'),
      render: (log) => {
        const dec = log.officer_decision || 'PENDING';
        return <StatusBadge status={dec} size="compact" />;
      },
    },
    {
      key: 'officer_id',
      label: t('review.col_officer', 'OFFICER'),
      render: (log) => (
        <span className="font-mono-code text-ink-secondary text-[11px]">
          {log.officer_id || '—'}
        </span>
      ),
    },
    {
      key: 'action',
      label: t('common.actions', 'ACTION'),
      align: 'right',
      render: (log) => (
        <Link
          to={`/review/${log.id}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 px-2 py-1 bg-surface-alt hover:bg-accent-subtle text-ink hover:text-accent border border-border rounded-sm text-[11px] font-semibold transition-colors"
        >
          <span>{t('review.examine', 'Examine')}</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      ),
    },
  ];

  return (
    <div className="max-w-[1600px] mx-auto p-4 sm:p-6 pb-16 flex flex-col gap-5">
      <PageHeader
        title={t('review.queue_title', 'Review Queue')}
        subtitle={t('review.queue_subtitle', 'Secondary adjudication queue for flagged identity credentials and anomaly investigations')}
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="compact"
              icon={RefreshCw}
              onClick={loadData}
            >
              {t('common.refresh', 'Refresh')}
            </Button>
            <Link to="/screening">
              <Button variant="primary" size="compact" icon={ScanLine}>
                {t('review.new_screening', '+ New Screening')}
              </Button>
            </Link>
          </div>
        }
      />

      {/* KPI Tiles Row (§11 & §13) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-surface border border-border rounded p-4">
        <div>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
            {t('review.flagged_cases', 'Flagged Cases In Queue')}
          </span>
          <div className="font-mono-code text-2xl font-bold text-ink mt-0.5 tabular-nums">
            {flaggedCount}
          </div>
          <span className="text-[11px] text-ink-secondary block mt-0.5">
            {t('review.require_secondary', 'Require secondary examination')}
          </span>
        </div>

        <div>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
            {t('review.high_risk_violations', 'High-Risk Violations')}
          </span>
          <div className="font-mono-code text-2xl font-bold text-danger mt-0.5 tabular-nums">
            {highRiskCount}
          </div>
          <span className="text-[11px] text-ink-secondary block mt-0.5">
            {t('review.high_risk_desc', 'Tampering, face delta, or blacklist hits')}
          </span>
        </div>

        <div>
          <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
            {t('review.supervisor_escalations', 'Supervisor Escalations')}
          </span>
          <div className="font-mono-code text-2xl font-bold text-warning mt-0.5 tabular-nums">
            {escalatedCount}
          </div>
          <span className="text-[11px] text-ink-secondary block mt-0.5">
            {t('review.pending_supervisor', 'Pending supervisor determination')}
          </span>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="bg-surface border border-border rounded p-3 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Search */}
        <div className="relative w-full md:w-80">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-ink-secondary pointer-events-none" />
          <input
            type="text"
            placeholder={t('review.search_placeholder', 'Search traveler, document, ID, or officer…')}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-8 pl-8 pr-3 text-xs bg-surface-alt border border-border rounded-sm outline-none focus-visible:ring-1 focus-visible:ring-accent text-ink"
          />
        </div>

        {/* Filter Chips / Selects */}
        <div className="flex items-center gap-2 flex-wrap text-xs">
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="h-8 px-2 bg-surface border border-border rounded-sm text-xs text-ink cursor-pointer focus-visible:ring-1 focus-visible:ring-accent"
          >
            <option value="flagged">Risk: Flagged (Med/High)</option>
            <option value="high">Risk: High Risk Only</option>
            <option value="medium">Risk: Medium Risk</option>
            <option value="low">Risk: Low Risk</option>
            <option value="all">{t('audit.risk_all', 'Risk: All Records')}</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-8 px-2 bg-surface border border-border rounded-sm text-xs text-ink cursor-pointer focus-visible:ring-1 focus-visible:ring-accent"
          >
            <option value="">{t('audit.result_all', 'Status: All Determinations')}</option>
            <option value="PENDING">{t('audit.pending_decision', 'Status: Pending Review')}</option>
            <option value="APPROVED">{t('audit.cleared_approved', 'Status: Cleared / Approved')}</option>
            <option value="ESCALATED">{t('audit.escalated', 'Status: Escalated')}</option>
            <option value="REJECTED">{t('audit.held_rejected', 'Status: Held / Rejected')}</option>
          </select>

          <select
            value={docTypeFilter}
            onChange={(e) => setDocTypeFilter(e.target.value)}
            className="h-8 px-2 bg-surface border border-border rounded-sm text-xs text-ink cursor-pointer focus-visible:ring-1 focus-visible:ring-accent"
          >
            <option value="">Document: All Types</option>
            <option value="PASSPORT">{t('screening.doc_type_passport', 'Passport')}</option>
            <option value="AADHAAR">Aadhaar</option>
            <option value="DRIVING_LICENCE">Driving Licence</option>
          </select>

          <select
            value={provenanceFilter}
            onChange={(e) => setProvenanceFilter(e.target.value)}
            className="h-8 px-2 bg-surface border border-border rounded-sm text-xs text-ink cursor-pointer focus-visible:ring-1 focus-visible:ring-accent"
          >
            <option value="all">Source: All Records</option>
            <option value="operational">Source: Operational Only</option>
            <option value="synthetic">Source: Synthetic Fixtures</option>
          </select>

          {checkpoints.length > 0 && (
            <select
              value={checkpointFilter}
              onChange={(e) => setCheckpointFilter(e.target.value)}
              className="h-8 px-2 bg-surface border border-border rounded-sm text-xs text-ink cursor-pointer focus-visible:ring-1 focus-visible:ring-accent"
            >
              <option value="">{t('audit.checkpoint_all', 'Checkpoint: All Units')}</option>
              {checkpoints.map((cp) => (
                <option key={cp.id} value={cp.name}>
                  {cp.name}
                </option>
              ))}
            </select>
          )}

          <span className="text-[11px] font-mono-code text-ink-secondary ml-auto md:ml-2">
            Showing <strong>{filteredLogs.length}</strong> of {logs.length}
          </span>
        </div>
      </div>

      {/* Dense Enterprise Table */}
      <WorkstationTable
        columns={columns}
        data={filteredLogs}
        loading={loading}
        onRowClick={(row) => setSelectedLog(row)}
        selectedRowId={selectedLog?.id}
        emptyMessage={t('review.empty_queue', 'No screening records match the active queue filter criteria.')}
      />

      {/* Quick Inspection Drawer on Row Click */}
      <Drawer
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={`${t('review.quick_view', 'Case Quick-View')}: ${selectedLog?.id?.slice(0, 14)}…`}
        subtitle={`${selectedLog?.document_type || 'DOCUMENT'} · ${selectedLog?.checkpoint_location || 'Raxaul'}`}
      >
        {selectedLog && (
          <div className="flex flex-col gap-4 text-xs">
            {/* Header summary */}
            <div className="flex items-baseline justify-between p-3 bg-surface-alt border border-border rounded-sm">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.04em] text-ink-secondary block">
                  {t('review.col_traveler', 'Traveler Identity')}
                </span>
                <strong className="text-sm font-semibold text-ink block mt-0.5">
                  {selectedLog.holder_name || selectedLog.extracted_data_json?.name?.value || 'TRAVELER'}
                </strong>
                <span className="font-mono-code text-[11px] text-ink-secondary">
                  {maskDocNumber(selectedLog.document_number, selectedLog.document_type)}
                </span>
              </div>

              <StatusBadge
                status={selectedLog.risk_level || 'LOW'}
                score={selectedLog.overall_risk_score}
              />
            </div>

            {/* Findings breakdown */}
            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em]">
                {t('review.diagnostic_findings', 'Diagnostic Findings')}
              </span>
              <div className="divide-y divide-border border border-border rounded-sm bg-surface">
                <div className="p-2.5 flex justify-between">
                  <span className="text-ink-secondary">{t('review.forensic_score', 'Forensic Score:')}</span>
                  <span className="font-mono-code tabular-nums font-semibold text-ink">
                    {Math.round(selectedLog.tampering_score || 0)} / 100
                  </span>
                </div>
                <div className="p-2.5 flex justify-between">
                  <span className="text-ink-secondary">{t('screening.biometric_similarity', 'Biometric Similarity')}:</span>
                  <span className="font-mono-code tabular-nums font-semibold text-ink">
                    {Math.round(selectedLog.face_match_score || 0)}%
                  </span>
                </div>
                <div className="p-2.5 flex justify-between">
                  <span className="text-ink-secondary">{t('review.primary_finding', 'Primary Finding:')}</span>
                  <span className="text-ink font-medium text-right max-w-[65%]">
                    {getPrimaryReason(selectedLog)}
                  </span>
                </div>
                <div className="p-2.5 flex justify-between">
                  <span className="text-ink-secondary">{t('audit.col_decision', 'Decision:')}</span>
                  <span className="font-semibold text-accent">
                    {selectedLog.officer_decision || 'PENDING'}
                  </span>
                </div>
              </div>
            </div>

            {/* SHA-256 Record Hash */}
            <div className="flex flex-col gap-1">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.03em] text-ink-secondary">
                {t('review.immutable_record_hash', 'Immutable Record Hash')}
              </span>
              <div className="font-mono-code text-[10px] text-ink bg-surface-alt border border-border p-2 rounded-sm break-all">
                {selectedLog.record_hash || 'PENDING COMMIT'}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 border-t border-border flex justify-end gap-2">
              <Button
                variant="secondary"
                size="default"
                onClick={() => setSelectedLog(null)}
              >
                {t('common.close', 'Close')}
              </Button>
              <Link to={`/review/${selectedLog.id}`}>
                <Button variant="primary" size="default" icon={ArrowRight}>
                  {t('review.open_full_case', 'Open Full Case')}
                </Button>
              </Link>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
