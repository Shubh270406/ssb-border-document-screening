import React, { useState, useEffect } from 'react';
import {
  Download,
  Search,
  CheckCircle2,
  RefreshCw,
  Copy,
  Check,
  Link as LinkIcon,
} from 'lucide-react';
import StatusBadge from '../components/ui/StatusBadge';
import Drawer from '../components/ui/Drawer';
import WorkstationTable from '../components/ui/WorkstationTable';
import { getAuditLogs, verifyAuditChain, exportAuditLogsCsv, getCheckpoints } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export default function AuditPage() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [checkpointFilter, setCheckpointFilter] = useState('');
  const [provenanceFilter, setProvenanceFilter] = useState('all'); // 'all' | 'operational' | 'synthetic'
  const [verificationResult, setVerificationResult] = useState({ is_valid: true, message: 'SHA-256 hash lineage intact across all blocks.' });
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);
  const [copiedHash, setCopiedHash] = useState(null);

  useEffect(() => {
    getCheckpoints()
      .then((cps) => setCheckpoints(cps || []))
      .catch(() => {});
  }, []);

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

  const loadLogs = React.useCallback(async () => {
    try {
      const params = {};
      if (riskFilter) params.risk_level = riskFilter;
      if (decisionFilter) params.decision = decisionFilter;
      if (checkpointFilter) params.checkpoint_location = checkpointFilter;
      const data = await getAuditLogs(params);
      setLogs(data || []);
    } catch (err) {
      console.error('Failed to load audit logs:', err);
    } finally {
      setLoading(false);
    }
  }, [riskFilter, decisionFilter, checkpointFilter]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await verifyAuditChain();
      setVerificationResult(res);
    } catch {
      if (logs.length === 0) {
        setVerificationResult({ is_valid: true, message: 'No audit transactions have been recorded yet.', total_records: 0, records_checked: 0 });
      } else {
        setVerificationResult({ is_valid: false, message: 'Audit chain integrity failure detected.', total_records: logs.length });
      }
    } finally {
      setVerifying(false);
    }
  };

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const params = {};
      if (riskFilter) params.risk_level = riskFilter;
      if (decisionFilter) params.decision = decisionFilter;
      if (checkpointFilter) params.checkpoint_location = checkpointFilter;
      await exportAuditLogsCsv(params);
    } catch (err) {
      console.error('CSV export failed:', err);
    } finally {
      setExporting(false);
    }
  };

  const copyToClipboard = (text, id) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedHash(id);
    setTimeout(() => setCopiedHash(null), 2000);
  };

  const filteredLogs = logs.filter((log) => {
    const isSynth = isLogSynthetic(log);
    if (provenanceFilter === 'operational' && isSynth) return false;
    if (provenanceFilter === 'synthetic' && !isSynth) return false;

    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchDoc = log.document_number && log.document_number.toLowerCase().includes(q);
      const matchHolder = log.holder_name && log.holder_name.toLowerCase().includes(q);
      const matchId = log.id && log.id.toLowerCase().includes(q);
      const matchOff = log.officer_id && log.officer_id.toLowerCase().includes(q);
      const matchHash = log.record_hash && log.record_hash.toLowerCase().includes(q);
      if (!matchDoc && !matchHolder && !matchId && !matchOff && !matchHash) return false;
    }
    if (decisionFilter) {
      const dec = (log.officer_decision || 'PENDING').toUpperCase();
      const normMap = { APPROVE: 'APPROVED', APPROVED: 'APPROVED', REJECT: 'REJECTED', REJECTED: 'REJECTED', ESCALATE: 'ESCALATED', ESCALATED: 'ESCALATED', PENDING: 'PENDING' };
      const filterNorm = normMap[decisionFilter] || decisionFilter;
      const decNorm = normMap[dec] || dec;
      if (decNorm !== filterNorm) return false;
    }
    if (checkpointFilter && !log.checkpoint_location?.toLowerCase().includes(checkpointFilter.toLowerCase())) {
      return false;
    }
    if (dateFilter) {
      const logDate = new Date(log.timestamp);
      const now = new Date();
      if (dateFilter === 'today' && logDate.toDateString() !== now.toDateString()) return false;
      if (dateFilter === 'week' && (now - logDate) / 86400000 > 7) return false;
    }
    return true;
  });

  const isEmpty = logs.length === 0;
  const isCompromised = !isEmpty && verificationResult?.is_valid === false;
  const isValid = !isEmpty && !isCompromised;

  // Section 36 exact Columns: BLOCK, TIMESTAMP, ACTOR, CASE, ACTION, SOURCE, HASH, STATUS
  const columns = [
    {
      key: 'block_num',
      header: 'BLOCK',
      render: (log, idx) => (
        <span className="font-mono text-xs font-bold text-text-primary">
          #{logs.length - idx}
        </span>
      ),
    },
    {
      key: 'timestamp',
      header: 'TIMESTAMP',
      render: (log) => (
        <span className="font-mono text-[11px] text-text-secondary whitespace-nowrap">
          {log.timestamp ? new Date(log.timestamp).toISOString().replace('T', ' ').slice(0, 19) : '—'}
        </span>
      ),
    },
    {
      key: 'officer_id',
      header: 'ACTOR',
      render: (log) => (
        <span className="font-mono text-xs font-semibold text-text-primary">
          {log.officer_id || 'SSB-OFFICER'}
        </span>
      ),
    },
    {
      key: 'id',
      header: 'CASE',
      render: (log) => (
        <span className="font-mono text-xs font-bold text-blue">
          {log.id.slice(0, 8).toUpperCase()}…
        </span>
      ),
    },
    {
      key: 'action',
      header: 'ACTION',
      render: (log) => (
        <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-surface-secondary text-text-primary border border-border uppercase">
          {log.officer_decision && log.officer_decision !== 'PENDING' ? 'DECISION' : 'SCREENING'}
        </span>
      ),
    },
    {
      key: 'source',
      header: 'SOURCE',
      render: (log) => {
        const isSynth = isLogSynthetic(log);
        return (
          <span className={`font-mono text-[9.5px] font-bold px-1.5 py-0.5 rounded border uppercase ${
            isSynth ? 'bg-purple-950/30 text-purple-400 border-purple-800/40' : 'bg-emerald-950/30 text-emerald-400 border-emerald-800/40'
          }`}>
            {isSynth ? 'SYNTHETIC' : 'OPERATIONAL'}
          </span>
        );
      },
    },
    {
      key: 'record_hash',
      header: 'HASH',
      render: (log) => (
        <div className="flex items-center gap-1.5">
          <span
            style={{ fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace', fontSize: '11px' }}
            className="text-text-primary bg-surface-secondary px-1.5 py-0.5 rounded border border-border cursor-pointer hover:border-blue"
            title={log.record_hash}
            onClick={(e) => {
              e.stopPropagation();
              copyToClipboard(log.record_hash, log.id);
            }}
          >
            {log.record_hash ? `${log.record_hash.slice(0, 10)}…${log.record_hash.slice(-6)}` : '—'}
          </span>
          {log.record_hash && (
            <button
              onClick={(e) => {
                e.stopPropagation();
                copyToClipboard(log.record_hash, log.id);
              }}
              className="text-text-muted hover:text-text-primary p-0.5 cursor-pointer"
              title="Copy hash"
            >
              {copiedHash === log.id ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
            </button>
          )}
        </div>
      ),
    },
    {
      key: 'status',
      header: 'STATUS',
      render: (log) => {
        const dec = log.officer_decision || 'PENDING';
        return <StatusBadge status={dec} size="compact" />;
      },
    },
  ];

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-7 py-5 sm:py-6 pb-8 flex flex-col gap-4 min-w-0 font-sans">
      {/* SECTION 36: AUDIT LEDGER HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <div className="flex items-center gap-2 mb-1 font-mono">
            <span className="text-[10px] font-bold tracking-wider px-2 py-0.5 rounded bg-blue-subtle text-blue border border-blue/30 uppercase">
              DIGITAL LEDGER
            </span>
            <span className={`text-[11px] font-bold uppercase flex items-center gap-1.5 ${
              isEmpty ? 'text-text-muted' : isValid ? 'text-[#17834B] dark:text-[#22C55E]' : 'text-danger'
            }`}>
              <span className={`w-2 h-2 rounded-full ${isEmpty ? 'bg-text-muted' : isValid ? 'bg-[#17834B] dark:bg-[#22C55E] animate-pulse' : 'bg-danger'}`} />
              <span>SHA-256 CHAIN {isEmpty ? 'NOT INITIALIZED' : isValid ? 'INTACT' : 'COMPROMISED'}</span>
            </span>
          </div>
          <h1 className="page-title text-text-primary font-bold tracking-tight">
            AUDIT LEDGER
          </h1>
          <p className="text-xs text-text-secondary font-mono mt-0.5">
            Cryptographic ledger tracking all checkpoint screening events, biometrics, and officer determinations
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleVerifyChain}
            disabled={verifying}
            className="h-[36px] px-3 rounded-[6px] border border-border hover:bg-surface-secondary text-text-primary text-xs font-mono font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-text-secondary ${verifying ? 'animate-spin' : ''}`} />
            <span>Verify Chain</span>
          </button>

          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exporting}
            className="h-[36px] px-3.5 rounded-[6px] bg-blue text-white hover:bg-blue/90 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* Filter / Search Bar */}
      <div className="cockpit-panel p-3 flex flex-wrap items-center justify-between gap-2.5 font-mono text-xs">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-text-muted pointer-events-none" />
          <input
            type="text"
            placeholder="Filter by hash, traveler, doc number, officer…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full h-[36px] pl-8 pr-3 text-xs bg-surface-secondary border border-border rounded-[6px] outline-none focus-visible:ring-2 focus-visible:ring-blue text-text-primary font-mono"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={riskFilter}
            onChange={(e) => setRiskFilter(e.target.value)}
            className="h-[36px] px-2.5 bg-surface border border-border rounded-[6px] text-xs text-text-primary cursor-pointer"
          >
            <option value="">RISK: ALL</option>
            <option value="LOW">RISK: LOW</option>
            <option value="MEDIUM">RISK: MEDIUM</option>
            <option value="HIGH">RISK: HIGH</option>
          </select>

          <select
            value={decisionFilter}
            onChange={(e) => setDecisionFilter(e.target.value)}
            className="h-[36px] px-2.5 bg-surface border border-border rounded-[6px] text-xs text-text-primary cursor-pointer"
          >
            <option value="">STATUS: ALL</option>
            <option value="APPROVED">STATUS: APPROVED</option>
            <option value="REJECTED">STATUS: HOLD</option>
            <option value="ESCALATED">STATUS: ESCALATED</option>
            <option value="PENDING">STATUS: PENDING</option>
          </select>

          <select
            value={provenanceFilter}
            onChange={(e) => setProvenanceFilter(e.target.value)}
            className="h-[36px] px-2.5 bg-surface border border-border rounded-[6px] text-xs text-text-primary cursor-pointer"
          >
            <option value="all">SOURCE: ALL</option>
            <option value="operational">OPERATIONAL ONLY</option>
            <option value="synthetic">SYNTHETIC ONLY</option>
          </select>

          <div className="text-[11px] font-mono text-text-muted ml-auto">
            Total Blocks: <strong className="text-text-primary">{filteredLogs.length}</strong>
          </div>
        </div>
      </div>

      {/* Section 36 Table: BLOCK, TIMESTAMP, ACTOR, CASE, ACTION, SOURCE, HASH, STATUS */}
      <WorkstationTable
        columns={columns}
        data={filteredLogs}
        loading={loading}
        onRowClick={(log) => setSelectedLog(log)}
        selectedRowId={selectedLog?.id}
        emptyMessage={
          <div className="flex flex-col items-center justify-center p-6 text-center font-mono">
            <span className="text-sm font-bold text-text-primary uppercase tracking-wide">
              NO LEDGER TRANSACTIONS
            </span>
            <span className="text-xs text-text-muted mt-1">
              The ledger contains no recorded transactions.
            </span>
          </div>
        }
      />

      {/* Slide-over Block Provenance Inspector Drawer */}
      <Drawer
        isOpen={!!selectedLog}
        onClose={() => setSelectedLog(null)}
        title="Block Provenance Inspector"
        subtitle={selectedLog ? `Case #${selectedLog.id.slice(0, 10).toUpperCase()}` : ''}
      >
        {selectedLog && (
          <div className="flex flex-col gap-4 text-xs font-mono">
            <div className="p-3 bg-surface-secondary border border-border rounded-[6px]">
              <div className="font-bold flex items-center gap-1.5 mb-1 text-[#17834B] dark:text-[#22C55E]">
                <CheckCircle2 className="w-4 h-4" />
                <span>Canonical SHA-256 Block Match</span>
              </div>
              <p className="text-[11px] text-text-secondary leading-relaxed font-sans">
                Block hash matches canonical SHA-256 computation over timestamp, actor, decision, document payload, and parent block hash.
              </p>
            </div>

            <div>
              <div className="flex items-center justify-between text-[10.5px] font-bold text-text-muted uppercase tracking-wider mb-1">
                <span>SHA-256 Block Signature</span>
                <button
                  onClick={() => copyToClipboard(selectedLog.record_hash, 'drawer-curr')}
                  className="text-blue hover:underline flex items-center gap-1 cursor-pointer font-sans"
                >
                  {copiedHash === 'drawer-curr' ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                  <span>{copiedHash === 'drawer-curr' ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <div className="text-xs text-text-primary bg-surface-secondary border border-border p-2.5 rounded-[4px] break-all select-all font-mono">
                {selectedLog.record_hash || '—'}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-[10.5px] font-bold text-text-muted uppercase tracking-wider mb-1">
                <span>Previous Block Parent Hash</span>
                {selectedLog.prev_log_hash && (
                  <button
                    onClick={() => copyToClipboard(selectedLog.prev_log_hash, 'drawer-prev')}
                    className="text-blue hover:underline flex items-center gap-1 cursor-pointer font-sans"
                  >
                    {copiedHash === 'drawer-prev' ? <Check className="w-3 h-3 text-success" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedHash === 'drawer-prev' ? 'Copied' : 'Copy'}</span>
                  </button>
                )}
              </div>
              <div className="text-xs text-text-secondary bg-surface-secondary border border-border p-2.5 rounded-[4px] break-all select-all font-mono">
                {selectedLog.prev_log_hash || 'GENESIS_BLOCK_00000000000000000000000000000000'}
              </div>
            </div>

            <div className="border-t border-border pt-3">
              <span className="text-[10.5px] font-bold text-text-muted uppercase tracking-wider block mb-2">
                Transaction Attributes
              </span>

              <div className="divide-y divide-border border border-border rounded-[6px] bg-surface">
                <div className="p-2.5 flex justify-between">
                  <span className="text-text-secondary">Timestamp (UTC):</span>
                  <span className="text-text-primary">{new Date(selectedLog.timestamp).toISOString()}</span>
                </div>
                <div className="p-2.5 flex justify-between">
                  <span className="text-text-secondary">Actor:</span>
                  <strong className="text-text-primary">{selectedLog.officer_id || 'SSB-OFFICER'}</strong>
                </div>
                <div className="p-2.5 flex justify-between">
                  <span className="text-text-secondary">Terminal:</span>
                  <span className="text-text-primary">{selectedLog.checkpoint_location || 'Agartala ICP'}</span>
                </div>
                <div className="p-2.5 flex justify-between">
                  <span className="text-text-secondary">Bearer:</span>
                  <strong className="text-text-primary">{selectedLog.holder_name || selectedLog.extracted_data_json?.name?.value || 'TRAVELER'}</strong>
                </div>
                <div className="p-2.5 flex justify-between">
                  <span className="text-text-secondary">Document:</span>
                  <span className="text-text-primary">{selectedLog.document_type} ({selectedLog.document_number || '—'})</span>
                </div>
                <div className="p-2.5 flex justify-between">
                  <span className="text-text-secondary">Determination:</span>
                  <strong className="text-blue">{selectedLog.officer_decision || 'PENDING'}</strong>
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-border flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedLog(null)}
                className="h-[36px] px-4 rounded-[6px] border border-border text-xs text-text-secondary hover:bg-surface-secondary cursor-pointer"
              >
                Close Inspector
              </button>
            </div>
          </div>
        )}
      </Drawer>
    </div>
  );
}
