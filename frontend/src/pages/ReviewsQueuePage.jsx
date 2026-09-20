import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  ArrowRight,
  ScanLine,
  RefreshCw,
} from 'lucide-react';
import { getAuditLogs, getCheckpoints } from '../services/api';
import WorkstationTable from '../components/ui/WorkstationTable';
import StatusBadge from '../components/ui/StatusBadge';
import Drawer from '../components/ui/Drawer';
import { useLanguage } from '../context/LanguageContext';

export default function ReviewsQueuePage() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search (Toolbar: SEARCH, STATUS, RISK, DOCUMENT, CHECKPOINT, DATE)
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState(''); // '' | 'HIGH' | 'MEDIUM' | 'LOW'
  const [statusFilter, setStatusFilter] = useState(''); // '' | 'PENDING' | 'APPROVED' | 'ESCALATED' | 'REJECTED'
  const [docTypeFilter, setDocTypeFilter] = useState('');
  const [checkpointFilter, setCheckpointFilter] = useState('');
  const [dateFilter, setDateFilter] = useState(''); // '' | 'today' | '7days'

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
    if (riskFilter && log.risk_level !== riskFilter) return false;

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

    if (dateFilter === 'today' && log.timestamp) {
      const logDate = new Date(log.timestamp).toDateString();
      const today = new Date().toDateString();
      if (logDate !== today) return false;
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

  // Section 34 Table Columns: CASE, TIME, CHECKPOINT, DOCUMENT, BEARER, RISK, PRIMARY FINDING, STATUS, ACTION
  const columns = [
    {
      key: 'id',
      label: 'CASE',
      render: (log) => (
        <span className="font-mono text-xs font-bold text-blue">
          {log.id.slice(0, 10).toUpperCase()}…
        </span>
      ),
    },
    {
      key: 'timestamp',
      label: 'TIME',
      render: (log) => (
        <span className="font-mono text-text-secondary text-[11px]">
          {log.timestamp ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }) : '—'}
        </span>
      ),
    },
    {
      key: 'checkpoint',
      label: 'CHECKPOINT',
      render: (log) => (
        <span className="font-mono text-text-secondary text-[11px] truncate max-w-[150px] block">
          {log.checkpoint_location ? log.checkpoint_location.split('·')[0].trim() : 'Agartala ICP'}
        </span>
      ),
    },
    {
      key: 'document',
      label: 'DOCUMENT',
      render: (log) => (
        <div className="flex items-center gap-1.5">
          <span className="text-[10px] font-mono font-bold tracking-wider uppercase px-1.5 py-0.5 bg-surface-secondary border border-border text-text-primary rounded-[4px]">
            {log.document_type || 'DOC'}
          </span>
          <span className="font-mono text-[11px] text-text-secondary">
            {maskDocNumber(log.document_number, log.document_type)}
          </span>
        </div>
      ),
    },
    {
      key: 'bearer',
      label: 'BEARER',
      render: (log) => (
        <span className="font-mono font-medium text-text-primary text-xs">
          {log.holder_name || log.extracted_data_json?.name?.value || 'NOT DETECTED'}
        </span>
      ),
    },
    {
      key: 'risk',
      label: 'RISK',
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
      label: 'PRIMARY FINDING',
      render: (log) => {
        const r = getPrimaryReason(log);
        const isHigh = log.risk_level === 'HIGH';
        return (
          <span className={`truncate max-w-[220px] block font-sans text-xs ${isHigh ? 'text-danger font-medium' : 'text-text-secondary'}`} title={r}>
            {r}
          </span>
        );
      },
    },
    {
      key: 'status',
      label: 'STATUS',
      render: (log) => {
        const dec = log.officer_decision || 'PENDING';
        return <StatusBadge status={dec} size="compact" />;
      },
    },
    {
      key: 'action',
      label: 'ACTION',
      align: 'right',
      render: (log) => (
        <Link
          to={`/review/${log.id}`}
          onClick={(e) => e.stopPropagation()}
          className="inline-flex items-center gap-1 px-2.5 py-1 bg-surface-secondary hover:bg-blue-subtle text-text-primary hover:text-blue border border-border rounded-[4px] text-[11px] font-mono font-bold transition-colors"
        >
          <span>Examine</span>
          <ArrowRight className="w-3 h-3" />
        </Link>
      ),
    },
  ];

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-7 py-5 sm:py-6 pb-8 flex flex-col gap-4 min-w-0">
      {/* Header (Section 34: SECONDARY ADJUDICATION) */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="page-title text-text-primary font-bold tracking-tight">
            SECONDARY ADJUDICATION
          </h1>
          <p className="text-xs text-text-secondary font-mono mt-0.5">
            Operational case registry for flagged identity credentials, biometric delta, and forensic anomaly investigations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            className="h-[36px] px-3 rounded-[6px] border border-border hover:bg-surface-secondary text-text-primary text-xs font-mono font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-text-secondary" />
            <span>Refresh</span>
          </button>
          <Link
            to="/screening"
            className="h-[36px] px-3.5 rounded-[6px] bg-blue text-white hover:bg-blue/90 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <ScanLine className="w-3.5 h-3.5" />
            <span>+ New Screening</span>
          </Link>
        </div>
      </div>

      {/* Toolbar: SEARCH, STATUS, RISK, DOCUMENT, CHECKPOINT, DATE per Section 34 */}
      <div className="cockpit-panel p-3 flex flex-col gap-3">
        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-2.5">
          {/* SEARCH */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
            <input
              type="text"
              placeholder="Search case ID, traveler name, document number, or badge…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-[36px] pl-8 pr-3 text-xs bg-surface-secondary border border-border rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-blue text-text-primary font-mono"
            />
          </div>

          {/* STATUS, RISK, DOCUMENT, CHECKPOINT, DATE */}
          <div className="flex items-center gap-2 flex-wrap text-xs font-mono">
            {/* STATUS */}
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-[36px] px-2.5 bg-surface border border-border rounded-[6px] text-xs text-text-primary cursor-pointer"
            >
              <option value="">STATUS: ALL</option>
              <option value="PENDING">STATUS: PENDING</option>
              <option value="APPROVED">STATUS: APPROVED</option>
              <option value="REJECTED">STATUS: HOLD</option>
              <option value="ESCALATED">STATUS: ESCALATED</option>
            </select>

            {/* RISK */}
            <select
              value={riskFilter}
              onChange={(e) => setRiskFilter(e.target.value)}
              className="h-[36px] px-2.5 bg-surface border border-border rounded-[6px] text-xs text-text-primary cursor-pointer"
            >
              <option value="">RISK: ALL</option>
              <option value="HIGH">RISK: HIGH</option>
              <option value="MEDIUM">RISK: MEDIUM</option>
              <option value="LOW">RISK: LOW</option>
            </select>

            {/* DOCUMENT */}
            <select
              value={docTypeFilter}
              onChange={(e) => setDocTypeFilter(e.target.value)}
              className="h-[36px] px-2.5 bg-surface border border-border rounded-[6px] text-xs text-text-primary cursor-pointer"
            >
              <option value="">DOCUMENT: ALL</option>
              <option value="PASSPORT">PASSPORT</option>
              <option value="AADHAAR">AADHAAR</option>
              <option value="DRIVING_LICENCE">DRIVING LICENCE</option>
            </select>

            {/* CHECKPOINT */}
            {checkpoints.length > 0 && (
              <select
                value={checkpointFilter}
                onChange={(e) => setCheckpointFilter(e.target.value)}
                className="h-[36px] px-2.5 bg-surface border border-border rounded-[6px] text-xs text-text-primary cursor-pointer max-w-[150px] truncate"
              >
                <option value="">CHECKPOINT: ALL</option>
                {checkpoints.map((cp) => (
                  <option key={cp.id} value={cp.name}>
                    {cp.name}
                  </option>
                ))}
              </select>
            )}

            {/* DATE */}
            <select
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="h-[36px] px-2.5 bg-surface border border-border rounded-[6px] text-xs text-text-primary cursor-pointer"
            >
              <option value="">DATE: ALL</option>
              <option value="today">DATE: TODAY</option>
            </select>

            <div className="text-[11px] font-mono text-text-muted ml-auto">
              Total: <strong className="text-text-primary">{filteredLogs.length}</strong>
            </div>
          </div>
        </div>
      </div>

      {/* Dense Registry Table (Row height 52px, Hover #F5F8FB, Selected #E8F0F8 per Section 34) */}
      <WorkstationTable
        columns={columns}
        data={filteredLogs}
        loading={loading}
        onRowClick={(row) => setSelectedLog(row)}
        selectedRowId={selectedLog?.id}
        emptyMessage="No secondary adjudication records match active criteria."
      />

      {/* Slide-over Investigation Drawer */}
      <Drawer
        isOpen={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        title={`Case Quick-View: ${selectedLog?.id?.slice(0, 12).toUpperCase()}…`}
        subtitle={`${selectedLog?.document_type || 'DOCUMENT'} · ${selectedLog?.checkpoint_location || 'Terminal'}`}
      >
        {selectedLog && (
          <div className="flex flex-col gap-4 text-xs font-mono">
            <div className="flex items-baseline justify-between p-3 bg-surface-secondary border border-border rounded-[6px]">
              <div>
                <span className="text-[10px] uppercase text-text-muted block font-semibold">
                  Traveler Identity
                </span>
                <strong className="text-sm font-bold text-text-primary block mt-0.5 font-mono">
                  {selectedLog.holder_name || selectedLog.extracted_data_json?.name?.value || 'NOT DETECTED'}
                </strong>
                <span className="text-[11px] text-text-secondary">
                  {maskDocNumber(selectedLog.document_number, selectedLog.document_type)}
                </span>
              </div>

              <StatusBadge
                status={selectedLog.risk_level || 'LOW'}
                score={selectedLog.overall_risk_score}
              />
            </div>

            <div className="divide-y divide-border border border-border rounded-[6px] bg-surface">
              <div className="p-2.5 flex justify-between">
                <span className="text-text-secondary">Forensic Score:</span>
                <span className="tabular-nums font-semibold text-text-primary">
                  {Math.round(selectedLog.tampering_score || 0)} / 100
                </span>
              </div>
              <div className="p-2.5 flex justify-between">
                <span className="text-text-secondary">Biometric Match:</span>
                <span className="tabular-nums font-semibold text-text-primary">
                  {selectedLog.face_match_score != null ? `${Math.round(selectedLog.face_match_score)}%` : 'NOT RUN'}
                </span>
              </div>
              <div className="p-2.5 flex justify-between">
                <span className="text-text-secondary">Primary Finding:</span>
                <span className="font-medium text-right max-w-[65%] text-text-primary">
                  {getPrimaryReason(selectedLog)}
                </span>
              </div>
              <div className="p-2.5 flex justify-between">
                <span className="text-text-secondary">Status:</span>
                <span className="font-bold text-blue">
                  {selectedLog.officer_decision || 'PENDING'}
                </span>
              </div>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[10.5px] uppercase font-bold text-text-muted">
                Immutable Record Hash (SHA-256)
              </span>
              <div className="text-[10px] text-text-primary bg-surface-secondary border border-border p-2 rounded-[4px] break-all">
                {selectedLog.record_hash || 'PENDING COMMIT'}
              </div>
            </div>

            <div className="pt-3 border-t border-border flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="h-[36px] px-3.5 rounded-[6px] border border-border text-xs text-text-secondary hover:bg-surface-secondary cursor-pointer"
              >
                Close
              </button>
              <Link
                to={`/review/${selectedLog.id}`}
                className="h-[36px] px-4 rounded-[6px] bg-blue text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <span>Open Workstation</span>
                <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
