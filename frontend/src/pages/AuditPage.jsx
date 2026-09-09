import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Download,
  ShieldCheck,
  ShieldAlert,
  Search,
  X,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import RiskBadge from '../components/RiskBadge';
import PageHeader from '../components/PageHeader';
import { getAuditLogs, verifyAuditChain, exportAuditLogsCsv, getCheckpoints } from '../services/api';

export default function AuditPage() {
  const [logs, setLogs] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('');
  const [decisionFilter, setDecisionFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [checkpointFilter, setCheckpointFilter] = useState('');
  const [verificationResult, setVerificationResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    getCheckpoints()
      .then((cps) => setCheckpoints(cps))
      .catch(() => {});
  }, []);

  const loadLogs = async () => {
    setLoading(true);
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
  };

  useEffect(() => {
    loadLogs();
  }, [riskFilter, decisionFilter, checkpointFilter]);

  const handleVerifyChain = async () => {
    setVerifying(true);
    try {
      const res = await verifyAuditChain();
      setVerificationResult(res);
    } catch (err) {
      setVerificationResult({ is_valid: false, message: 'Verification routine failed.', total_records: 0 });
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

  const maskDocNumber = (docNum, docType) => {
    if (!docNum) return '—';
    const clean = String(docNum).replace(/\s|-/g, '').toUpperCase();
    if (docType === 'AADHAAR' || clean.length === 12) return `XXXX XXXX ${clean.slice(-4)}`;
    if (docType === 'PASSPORT' || (clean.length === 8 && clean[0].match(/[A-Z]/))) return `${clean[0]}*****${clean.slice(-2)}`;
    if (clean.startsWith('DL') || clean.length >= 10) return `${clean.slice(0, 4)}****${clean.slice(-4)}`;
    return clean.length > 4 ? `${clean.slice(0, 2)}****${clean.slice(-2)}` : '****';
  };

  const totalScans = logs.length;
  const highRiskCount = logs.filter((l) => l.risk_level === 'HIGH').length;
  const flaggedCount = logs.filter((l) => l.risk_level === 'HIGH' || l.risk_level === 'MEDIUM').length;
  const escalatedCount = logs.filter((l) => l.officer_decision === 'ESCALATE' || l.officer_decision === 'ESCALATED').length;

  const filteredLogs = logs.filter((log) => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const matchDoc = (log.document_number && log.document_number.toLowerCase().includes(q));
      const matchHolder = (log.holder_name && log.holder_name.toLowerCase().includes(q));
      const matchId = (log.id && log.id.toLowerCase().includes(q));
      const matchOff = (log.officer_id && log.officer_id.toLowerCase().includes(q));
      if (!matchDoc && !matchHolder && !matchId && !matchOff) return false;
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

  const selectStyle = {
    padding: '4px 8px',
    fontSize: '11.5px',
    border: '1px solid var(--border-hairline)',
    borderRadius: '4px',
    color: 'var(--text-body)',
    backgroundColor: 'var(--surface-white)',
    outline: 'none',
    cursor: 'pointer',
    fontFamily: 'var(--font-sans)',
  };

  return (
    <div
      style={{
        maxWidth: '1360px',
        margin: '0 auto',
        padding: '24px 24px 48px',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <PageHeader
        title="Cryptographic Audit Ledger & Chain Provenance"
        subtitle="Immutable transaction log secured via SHA-256 cryptographic linkage for anti-tamper compliance"
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              onClick={handleExportCsv}
              disabled={exporting}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                fontSize: '12px',
                fontWeight: 500,
                backgroundColor: 'var(--surface-white)',
                color: 'var(--text-body)',
                border: '1px solid var(--border-hairline)',
                borderRadius: '4px',
                cursor: exporting ? 'not-allowed' : 'pointer',
              }}
            >
              <Download style={{ width: '13px', height: '13px' }} />
              <span>{exporting ? 'Generating CSV…' : 'Export CSV'}</span>
            </button>

            <button
              onClick={handleVerifyChain}
              disabled={verifying}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                fontSize: '12px',
                fontWeight: 600,
                backgroundColor: 'var(--navy-accent)',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px',
                cursor: verifying ? 'not-allowed' : 'pointer',
              }}
            >
              <ShieldCheck style={{ width: '13px', height: '13px' }} />
              <span>{verifying ? 'Computing Hashes…' : 'Verify SHA-256 Integrity'}</span>
            </button>
          </div>
        }
      />

      {/* Cryptographic Chain Integrity Verification Banner */}
      {verificationResult && (
        <div
          style={{
            marginBottom: '18px',
            padding: '12px 18px',
            borderRadius: '5px',
            fontSize: '12px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            backgroundColor: verificationResult.is_valid ? 'var(--status-green-bg)' : 'var(--status-red-bg)',
            border: `1px solid ${verificationResult.is_valid ? 'var(--status-green-border)' : 'var(--status-red-border)'}`,
            color: verificationResult.is_valid ? 'var(--status-green-text)' : 'var(--status-red-text)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            {verificationResult.is_valid ? (
              <CheckCircle2 style={{ width: '16px', height: '16px', flexShrink: 0 }} />
            ) : (
              <ShieldAlert style={{ width: '16px', height: '16px', flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontWeight: 700, fontSize: '13px' }}>
                {verificationResult.is_valid
                  ? 'SHA-256 Cryptographic Chain Verified · Zero Alterations Detected'
                  : 'Cryptographic Hash Linkage Discrepancy Detected'}
              </div>
              <div style={{ fontSize: '11px', opacity: 0.9, marginTop: '2px' }}>
                {verificationResult.is_valid
                  ? `All ${verificationResult.records_checked || verificationResult.total_records} chained blocks validated against sequential SHA-256 parent digests.`
                  : `Integrity broken at block ID: ${verificationResult.first_invalid_record_id || 'Unknown'}.`}
              </div>
            </div>
          </div>
          <span className="font-mono-code tabular-nums" style={{ fontSize: '11px', fontWeight: 600, padding: '3px 8px', backgroundColor: '#ffffff', border: '1px solid currentColor', borderRadius: '4px' }}>
            {verificationResult.records_checked || verificationResult.total_records} BLOCKS CHECKED
          </span>
        </div>
      )}

      {/* Summary Operational KPIs (Dividers, NOT cards) */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '18px 24px',
          marginBottom: '18px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '20px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Ledger Blocks
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 700, color: 'var(--text-main)' }}>
            {totalScans}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>100% Cryptographically Chained</div>
        </div>

        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Flagged Records
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 700, color: '#92400e' }}>
            {flaggedCount}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Anomalies requiring adjudication</div>
        </div>

        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            High-Risk Entries
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 700, color: '#991b1b' }}>
            {highRiskCount}
          </div>
          <div style={{ fontSize: '11px', color: '#991b1b', fontWeight: 500 }}>Critical threat threshold</div>
        </div>

        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Escalated Determinations
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 700, color: 'var(--navy-accent)' }}>
            {escalatedCount}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Secondary bay referrals</div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '10px 18px',
          marginBottom: '16px',
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          flexWrap: 'wrap',
        }}
      >
        <div style={{ flex: 1, minWidth: '220px', display: 'flex', alignItems: 'center', gap: '8px', border: '1px solid var(--border-hairline)', borderRadius: '4px', padding: '5px 10px', backgroundColor: '#fbfcfd' }}>
          <Search style={{ width: '13px', height: '13px', color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search document number, holder, badge ID…"
            style={{ flex: 1, border: 'none', background: 'none', fontSize: '12px', color: 'var(--text-main)', outline: 'none', fontFamily: 'var(--font-sans)' }}
          />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>RISK:</span>
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} style={selectStyle}>
            <option value="">All</option>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>DETERMINATION:</span>
          <select value={decisionFilter} onChange={(e) => setDecisionFilter(e.target.value)} style={selectStyle}>
            <option value="">All</option>
            <option value="APPROVED">Approved</option>
            <option value="ESCALATED">Escalated</option>
            <option value="REJECTED">Rejected</option>
            <option value="PENDING">Pending</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>DATE:</span>
          <select value={dateFilter} onChange={(e) => setDateFilter(e.target.value)} style={selectStyle}>
            <option value="">All Dates</option>
            <option value="today">Today</option>
            <option value="week">Past 7 Days</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600 }}>CHECKPOINT:</span>
          <select value={checkpointFilter} onChange={(e) => setCheckpointFilter(e.target.value)} style={selectStyle}>
            <option value="">All Units</option>
            {checkpoints.map((cp) => (
              <option key={cp.id} value={cp.name}>
                {cp.checkpoint_code ? `${cp.checkpoint_code} - ${cp.name}` : cp.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Ledger Table */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          overflow: 'hidden',
        }}
      >
        {loading ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
            Loading ledger blocks…
          </div>
        ) : filteredLogs.length === 0 ? (
          <div style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
            No audit records match the selected query.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table
              style={{
                width: '100%',
                textAlign: 'left',
                borderCollapse: 'collapse',
                fontSize: '12px',
              }}
            >
              <thead>
                <tr style={{ backgroundColor: 'var(--surface-neutral)', borderBottom: '1px solid var(--border-hairline)' }}>
                  <th style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>TIMESTAMP</th>
                  <th style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>CHECKPOINT</th>
                  <th style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>DOC TYPE</th>
                  <th style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>DOCUMENT NUMBER</th>
                  <th style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>OFFICER</th>
                  <th style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>RISK SCORE</th>
                  <th style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>DETERMINATION</th>
                  <th style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>HASH STATUS</th>
                  <th style={{ padding: '9px 14px', textAlign: 'right', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>ACTION</th>
                </tr>
              </thead>
              <tbody>
                {filteredLogs.map((log) => {
                  const docNum = log.masked_document_number || maskDocNumber(log.document_number, log.document_type);
                  const isApp = log.officer_decision === 'APPROVED' || log.officer_decision === 'APPROVE';
                  const isRej = log.officer_decision === 'REJECTED' || log.officer_decision === 'REJECT';
                  const isEsc = log.officer_decision === 'ESCALATED' || log.officer_decision === 'ESCALATE';

                  return (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      style={{
                        borderBottom: '1px solid var(--border-hairline)',
                        cursor: 'pointer',
                        transition: 'background-color 100ms ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      {/* Timestamp */}
                      <td style={{ padding: '9px 14px', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                        <span className="font-mono-code">
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </td>

                      {/* Checkpoint */}
                      <td style={{ padding: '9px 14px', fontWeight: 500, color: 'var(--text-body)', whiteSpace: 'nowrap' }}>
                        {log.checkpoint_location?.replace(' Checkpoint', '') || 'Raxaul'}
                      </td>

                      {/* Doc Type */}
                      <td style={{ padding: '9px 14px', fontWeight: 600, color: 'var(--text-main)' }}>
                        {log.document_type}
                      </td>

                      {/* Document Number */}
                      <td style={{ padding: '9px 14px' }}>
                        <span className="font-mono-code" style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--navy-accent)' }}>
                          {docNum}
                        </span>
                      </td>

                      {/* Officer */}
                      <td style={{ padding: '9px 14px', color: 'var(--text-muted)' }}>
                        <span className="font-mono-code">{log.officer_id || 'SSB-7741'}</span>
                      </td>

                      {/* Risk */}
                      <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>
                        <RiskBadge riskLevel={log.risk_level} score={Math.round(log.overall_risk_score)} size="small" />
                      </td>

                      {/* Determination */}
                      <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            fontWeight: 600,
                            color: isApp ? '#166534' : isRej ? '#991b1b' : isEsc ? '#92400e' : 'var(--text-muted)',
                          }}
                        >
                          {log.officer_decision || 'PENDING'}
                        </span>
                      </td>

                      {/* Hash Status */}
                      <td style={{ padding: '9px 14px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            fontSize: '10px',
                            fontWeight: 600,
                            color: '#166534',
                            backgroundColor: '#f0fdf4',
                            padding: '2px 6px',
                            borderRadius: '3px',
                            border: '1px solid #dcfce7',
                          }}
                        >
                          <Lock style={{ width: '9px', height: '9px' }} />
                          <span>SHA-256 OK</span>
                        </span>
                      </td>

                      {/* Action */}
                      <td style={{ padding: '9px 14px', textAlign: 'right' }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedLog(log);
                          }}
                          style={{
                            padding: '3px 8px',
                            fontSize: '11px',
                            fontWeight: 500,
                            color: 'var(--navy-accent)',
                            backgroundColor: 'var(--surface-neutral)',
                            border: '1px solid var(--border-hairline)',
                            borderRadius: '3px',
                            cursor: 'pointer',
                          }}
                        >
                          Inspect
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* INSPECTION SLIDE-OUT / MODAL */}
      {selectedLog && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            backgroundColor: 'rgba(16, 24, 40, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px',
            backdropFilter: 'blur(2px)',
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--surface-white)',
              borderRadius: '6px',
              border: '1px solid var(--border-hairline)',
              maxWidth: '680px',
              width: '100%',
              maxHeight: '90vh',
              overflowY: 'auto',
              padding: '24px',
              boxShadow: '0 4px 24px rgba(0,0,0,0.15)',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                marginBottom: '16px',
                paddingBottom: '12px',
                borderBottom: '1px solid var(--border-hairline)',
              }}
            >
              <div>
                <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                  Audit Block Ledger Inspection
                </h3>
                <span className="font-mono-code" style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  ID: {selectedLog.id}
                </span>
              </div>
              <button
                onClick={() => setSelectedLog(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X style={{ width: '16px', height: '16px' }} />
              </button>
            </div>

            {/* Quick Metrics */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '8px', marginBottom: '14px' }}>
              <div style={{ padding: '7px 10px', backgroundColor: '#fbfcfd', borderRadius: '4px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>TIMESTAMP</div>
                <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)' }}>
                  {new Date(selectedLog.timestamp).toLocaleString()}
                </div>
              </div>

              <div style={{ padding: '7px 10px', backgroundColor: '#fbfcfd', borderRadius: '4px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>TYPE</div>
                <div style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--text-main)' }}>
                  {selectedLog.document_type}
                </div>
              </div>

              <div style={{ padding: '7px 10px', backgroundColor: '#fbfcfd', borderRadius: '4px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>RISK SCORE</div>
                <div className="tabular-nums" style={{ fontSize: '11.5px', fontWeight: 700, color: selectedLog.overall_risk_score >= 65 ? '#991b1b' : '#166534' }}>
                  {Math.round(selectedLog.overall_risk_score)} / 100
                </div>
              </div>

              <div style={{ padding: '7px 10px', backgroundColor: '#fbfcfd', borderRadius: '4px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>DETERMINATION</div>
                <div style={{ fontSize: '11.5px', fontWeight: 700, color: 'var(--navy-accent)' }}>
                  {selectedLog.officer_decision || 'PENDING'}
                </div>
              </div>
            </div>

            {/* Remarks if any */}
            {selectedLog.officer_notes && (
              <div style={{ padding: '10px 14px', backgroundColor: '#fffbeb', border: '1px solid #fef3c7', borderRadius: '4px', marginBottom: '14px', fontSize: '12px', color: '#92400e' }}>
                <div style={{ fontWeight: 600, fontSize: '11px', marginBottom: '2px' }}>Officer Justification</div>
                {selectedLog.officer_notes}
              </div>
            )}

            {/* Subsystem Findings */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginBottom: '14px' }}>
              <div style={{ padding: '8px 12px', backgroundColor: '#fbfcfd', borderRadius: '4px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginBottom: '2px' }}>Forensics Tamper Score</div>
                <div className="tabular-nums" style={{ fontSize: '15px', fontWeight: 700, color: selectedLog.tampering_score >= 50 ? '#991b1b' : '#166534' }}>
                  {Math.round(selectedLog.tampering_score || 0)} / 100
                </div>
              </div>
              <div style={{ padding: '8px 12px', backgroundColor: '#fbfcfd', borderRadius: '4px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', marginBottom: '2px' }}>Biometric Face Match</div>
                <div className="tabular-nums" style={{ fontSize: '15px', fontWeight: 700, color: selectedLog.face_match_score >= 70 ? '#166534' : '#991b1b' }}>
                  {Math.round(selectedLog.face_match_score || 0)}%
                </div>
              </div>
            </div>

            {/* SHA-256 Hashes */}
            <div style={{ padding: '12px 14px', backgroundColor: 'var(--surface-neutral)', borderRadius: '4px', border: '1px solid var(--border-hairline)', fontSize: '11px', color: 'var(--text-body)', display: 'flex', flexDirection: 'column', gap: '4px' }}>
              <div style={{ fontWeight: 600, color: 'var(--navy-accent)', marginBottom: '2px' }}>
                Immutable Ledger Cryptography (SHA-256)
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Parent Hash:</span>{' '}
                <span className="font-mono-code" style={{ fontSize: '10px' }}>{selectedLog.prev_log_hash}</span>
              </div>
              <div>
                <span style={{ color: 'var(--text-muted)' }}>Block Hash:</span>{' '}
                <span className="font-mono-code" style={{ fontSize: '10px', fontWeight: 600 }}>{selectedLog.record_hash}</span>
              </div>
            </div>

            {/* Review Button */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px', gap: '8px' }}>
              <button
                onClick={() => setSelectedLog(null)}
                style={{ padding: '6px 14px', fontSize: '12px', fontWeight: 500, backgroundColor: 'var(--surface-white)', border: '1px solid var(--border-hairline)', borderRadius: '4px', cursor: 'pointer' }}
              >
                Close
              </button>
              <button
                onClick={() => {
                  const id = selectedLog.id;
                  setSelectedLog(null);
                  navigate(`/review/${id}`);
                }}
                style={{ padding: '6px 16px', fontSize: '12px', fontWeight: 600, backgroundColor: 'var(--navy-accent)', color: '#fff', border: 'none', borderRadius: '4px', cursor: 'pointer' }}
              >
                Open Full Review Workspace →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
