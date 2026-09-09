import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  Search,
  ArrowRight,
  ScanLine,
  X,
} from 'lucide-react';
import { getAuditLogs, getCheckpoints, resolveAssetUrl } from '../services/api';
import RiskBadge from '../components/RiskBadge';
import PageHeader from '../components/PageHeader';

export default function ReviewsQueuePage() {
  const [logs, setLogs] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [riskFilter, setRiskFilter] = useState('flagged'); // 'flagged' | 'high' | 'medium' | 'low' | 'all'
  const [statusFilter, setStatusFilter] = useState(''); // '' | 'PENDING' | 'APPROVED' | 'ESCALATED' | 'REJECTED'
  const [docTypeFilter, setDocTypeFilter] = useState('');
  const [checkpointFilter, setCheckpointFilter] = useState('');

  // Selected screening for rapid slide-over inspection drawer
  const [selectedLog, setSelectedLog] = useState(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [logsData, cpData] = await Promise.all([
        getAuditLogs({ limit: 120 }).catch(() => []),
        getCheckpoints().catch(() => []),
      ]);
      setLogs(logsData || []);
      setCheckpoints(cpData || []);
    } catch (err) {
      console.warn('Reviews queue logs load fallback:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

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
    if (flags.length > 0 && flags[0]?.human_explanation) {
      return flags[0].human_explanation;
    }
    if (flags.length > 0 && flags[0]?.message) {
      return flags[0].message;
    }
    if (log.tampering_score >= 50) {
      return `Forensic tamper anomaly (${Math.round(log.tampering_score)}/100)`;
    }
    if (log.face_match_score < 70) {
      return `Biometric delta (${Math.round(log.face_match_score)}% similarity)`;
    }
    if (log.risk_level === 'HIGH') {
      return 'Multi-signal threshold exceeded';
    }
    return 'Standard verification routine';
  };

  // Filter application
  const filteredLogs = logs.filter((log) => {
    // Risk Filter
    if (riskFilter === 'flagged') {
      if (log.risk_level !== 'HIGH' && log.risk_level !== 'MEDIUM') return false;
    } else if (riskFilter === 'high') {
      if (log.risk_level !== 'HIGH') return false;
    } else if (riskFilter === 'medium') {
      if (log.risk_level !== 'MEDIUM') return false;
    } else if (riskFilter === 'low') {
      if (log.risk_level !== 'LOW') return false;
    }

    // Status Filter
    if (statusFilter) {
      const dec = (log.officer_decision || 'PENDING').toUpperCase();
      if (statusFilter === 'PENDING' && dec !== 'PENDING') return false;
      if (statusFilter === 'APPROVED' && dec !== 'APPROVED' && dec !== 'APPROVE') return false;
      if (statusFilter === 'ESCALATED' && dec !== 'ESCALATED' && dec !== 'ESCALATE') return false;
      if (statusFilter === 'REJECTED' && dec !== 'REJECTED' && dec !== 'REJECT') return false;
    }

    // Document Type Filter
    if (docTypeFilter && log.document_type !== docTypeFilter) {
      return false;
    }

    // Checkpoint Filter
    if (checkpointFilter && !log.checkpoint_location?.toLowerCase().includes(checkpointFilter.toLowerCase())) {
      return false;
    }

    // Search Query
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

  const selectStyle = {
    padding: '4px 8px',
    fontSize: '11.5px',
    border: '1px solid var(--border-hairline)',
    borderRadius: '4px',
    backgroundColor: '#ffffff',
    color: 'var(--text-body)',
    outline: 'none',
    cursor: 'pointer',
    fontFamily: 'var(--font-sans)',
  };

  return (
    <div
      style={{
        padding: '18px 24px 48px',
        fontFamily: 'var(--font-sans)',
        maxWidth: '1600px',
        margin: '0 auto',
      }}
    >
      <PageHeader
        title="Secondary Review & Escalation Queue"
        subtitle="Operational adjudication station for flagged identity credentials and anomaly investigations"
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Link
              to="/screening"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <ScanLine style={{ width: '13px', height: '13px' }} />
              <span>+ New Screening</span>
            </Link>
          </div>
        }
      />

      {/* Operational Queue KPIs Strip */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '14px 20px',
          marginBottom: '16px',
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: '20px',
        }}
      >
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Flagged Cases In Queue
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a', lineHeight: 1.1 }}>
            {flaggedCount}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Require officer verification or secondary inspection
          </div>
        </div>

        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            High-Risk Violations
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 800, color: '#b91c1c', lineHeight: 1.1 }}>
            {highRiskCount}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Tampering, face mismatch, or blacklist hits
          </div>
        </div>

        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Supervisor Escalations
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 800, color: '#b45309', lineHeight: 1.1 }}>
            {escalatedCount}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginTop: '2px' }}>
            Pending command center authorization
          </div>
        </div>
      </div>

      {/* Filter & Search Toolbar */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '10px 14px',
          marginBottom: '14px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        {/* Left: Search input */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            backgroundColor: 'var(--surface-neutral)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '4px',
            padding: '4px 10px',
            width: '320px',
          }}
        >
          <Search style={{ width: '13px', height: '13px', color: 'var(--text-muted)', flexShrink: 0 }} />
          <input
            type="text"
            placeholder="Search traveler, document number, ID, or officer…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            style={{
              background: 'none',
              border: 'none',
              outline: 'none',
              fontSize: '11.5px',
              width: '100%',
              color: 'var(--text-main)',
            }}
          />
        </div>

        {/* Right: Operational Filter Selectors */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
          <select value={riskFilter} onChange={(e) => setRiskFilter(e.target.value)} style={selectStyle}>
            <option value="flagged">Risk: Flagged (Med/High)</option>
            <option value="high">Risk: High Risk Only</option>
            <option value="medium">Risk: Medium Risk</option>
            <option value="low">Risk: Low Risk</option>
            <option value="all">Risk: All Records</option>
          </select>

          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} style={selectStyle}>
            <option value="">Status: All Determinations</option>
            <option value="PENDING">Status: Pending Review</option>
            <option value="APPROVED">Status: Cleared / Approved</option>
            <option value="ESCALATED">Status: Escalated</option>
            <option value="REJECTED">Status: Held / Rejected</option>
          </select>

          <select value={docTypeFilter} onChange={(e) => setDocTypeFilter(e.target.value)} style={selectStyle}>
            <option value="">Document: All Types</option>
            <option value="PASSPORT">Passport</option>
            <option value="AADHAAR">Aadhaar Card</option>
            <option value="DRIVING_LICENCE">Driving Licence</option>
          </select>

          {checkpoints.length > 0 && (
            <select value={checkpointFilter} onChange={(e) => setCheckpointFilter(e.target.value)} style={selectStyle}>
              <option value="">Checkpoint: All Units</option>
              {checkpoints.map((cp) => (
                <option key={cp.id} value={cp.name}>
                  {cp.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Dense Operational Queue Table */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          overflow: 'hidden',
        }}
      >
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', textAlign: 'left' }}>
            <thead>
              <tr
                style={{
                  backgroundColor: 'var(--surface-neutral)',
                  borderBottom: '1px solid var(--border-hairline)',
                  color: 'var(--text-muted)',
                  fontSize: '10.5px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.4px',
                }}
              >
                <th style={{ padding: '8px 12px', width: '36px' }}>Pri</th>
                <th style={{ padding: '8px 12px' }}>Screening ID</th>
                <th style={{ padding: '8px 12px' }}>Traveler Bearer</th>
                <th style={{ padding: '8px 12px' }}>Document</th>
                <th style={{ padding: '8px 12px' }}>Risk</th>
                <th style={{ padding: '8px 12px' }}>Primary Flag / Reason</th>
                <th style={{ padding: '8px 12px' }}>Checkpoint</th>
                <th style={{ padding: '8px 12px' }}>Officer</th>
                <th style={{ padding: '8px 12px' }}>Timestamp</th>
                <th style={{ padding: '8px 12px' }}>Status</th>
                <th style={{ padding: '8px 12px', textAlign: 'right' }}>Action</th>
              </tr>
            </thead>

            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={11} style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading screening review queue records…
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={11} style={{ padding: '36px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No screening records match the active queue filter criteria.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log, idx) => {
                  const isHigh = log.risk_level === 'HIGH';
                  const isMed = log.risk_level === 'MEDIUM';
                  const isEsc = log.officer_decision === 'ESCALATE' || log.officer_decision === 'ESCALATED';
                  const isApp = log.officer_decision === 'APPROVE' || log.officer_decision === 'APPROVED';

                  const holder = log.holder_name || log.extracted_data_json?.name?.value || 'TRAVELER';
                  const docNum = maskDocNumber(log.document_number, log.document_type);
                  const reason = getPrimaryReason(log);
                  const isSelected = selectedLog?.id === log.id;

                  return (
                    <tr
                      key={log.id}
                      onClick={() => setSelectedLog(log)}
                      style={{
                        borderBottom: '1px solid var(--border-hairline)',
                        backgroundColor: isSelected
                          ? 'var(--navy-accent-light)'
                          : idx % 2 === 0
                          ? '#ffffff'
                          : '#fcfdfe',
                        cursor: 'pointer',
                        transition: 'background-color 100ms ease',
                      }}
                      onMouseEnter={(e) => {
                        if (!isSelected) e.currentTarget.style.backgroundColor = 'var(--surface-neutral)';
                      }}
                      onMouseLeave={(e) => {
                        if (!isSelected) {
                          e.currentTarget.style.backgroundColor = idx % 2 === 0 ? '#ffffff' : '#fcfdfe';
                        }
                      }}
                    >
                      {/* Priority indicator */}
                      <td style={{ padding: '9px 12px' }}>
                        <span
                          style={{
                            width: '7px',
                            height: '7px',
                            borderRadius: '50%',
                            backgroundColor: isHigh ? '#b91c1c' : isMed ? '#b45309' : '#15803d',
                            display: 'inline-block',
                          }}
                        />
                      </td>

                      {/* Screening ID */}
                      <td style={{ padding: '9px 12px' }}>
                        <span className="font-mono-code" style={{ fontWeight: 600, color: '#0f172a' }}>
                          {log.id.slice(0, 8)}…
                        </span>
                      </td>

                      {/* Traveler Bearer */}
                      <td style={{ padding: '9px 12px', fontWeight: 600, color: '#0f172a' }}>
                        {holder}
                      </td>

                      {/* Document */}
                      <td style={{ padding: '9px 12px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                          <span
                            style={{
                              fontSize: '9.5px',
                              fontWeight: 700,
                              padding: '1px 5px',
                              borderRadius: '3px',
                              backgroundColor: 'var(--surface-neutral)',
                              border: '1px solid var(--border-hairline)',
                              color: 'var(--text-body)',
                            }}
                          >
                            {log.document_type || 'DOC'}
                          </span>
                          <span className="font-mono-code">{docNum}</span>
                        </div>
                      </td>

                      {/* Risk */}
                      <td style={{ padding: '9px 12px' }}>
                        <RiskBadge level={log.risk_level} score={log.overall_risk_score} size="small" />
                      </td>

                      {/* Primary Flag */}
                      <td style={{ padding: '9px 12px', maxWidth: '240px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        <span title={reason} style={{ color: isHigh ? '#b91c1c' : 'var(--text-body)' }}>
                          {reason}
                        </span>
                      </td>

                      {/* Checkpoint */}
                      <td style={{ padding: '9px 12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {log.checkpoint_location || 'Raxaul'}
                      </td>

                      {/* Officer */}
                      <td style={{ padding: '9px 12px' }}>
                        <span className="font-mono-code" style={{ color: 'var(--text-muted)' }}>
                          {log.officer_id || 'SSB-7741'}
                        </span>
                      </td>

                      {/* Timestamp */}
                      <td style={{ padding: '9px 12px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </td>

                      {/* Status */}
                      <td style={{ padding: '9px 12px' }}>
                        <span
                          style={{
                            fontSize: '10px',
                            fontWeight: 700,
                            padding: '1px 6px',
                            borderRadius: '3px',
                            backgroundColor: isEsc ? '#fef2f2' : isApp ? '#f0fdf4' : '#fffbeb',
                            color: isEsc ? '#b91c1c' : isApp ? '#15803d' : '#b45309',
                            border: `1px solid ${isEsc ? '#fecaca' : isApp ? '#bbf7d0' : '#fde68a'}`,
                          }}
                        >
                          {log.officer_decision || 'PENDING'}
                        </span>
                      </td>

                      {/* Action */}
                      <td style={{ padding: '9px 12px', textAlign: 'right' }}>
                        <Link
                          to={`/review/${log.id}`}
                          onClick={(e) => e.stopPropagation()}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '3px 8px',
                            backgroundColor: '#0f172a',
                            color: '#ffffff',
                            borderRadius: '3px',
                            fontSize: '11px',
                            fontWeight: 600,
                            textDecoration: 'none',
                          }}
                        >
                          <span>Examine</span>
                          <ArrowRight style={{ width: '10px', height: '10px' }} />
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Slide-out Rapid Operational Preview Drawer */}
      {selectedLog && (
        <div
          style={{
            position: 'fixed',
            top: '48px',
            right: 0,
            bottom: 0,
            width: '380px',
            backgroundColor: '#ffffff',
            borderLeft: '1px solid var(--border-hairline)',
            boxShadow: '-4px 0 20px rgba(0,0,0,0.08)',
            zIndex: 40,
            display: 'flex',
            flexDirection: 'column',
            overflowY: 'auto',
            padding: '18px',
          }}
        >
          {/* Drawer Header */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', borderBottom: '1px solid var(--border-hairline)', paddingBottom: '10px', marginBottom: '14px' }}>
            <div>
              <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
                Operational Case Preview
              </div>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', marginTop: '2px' }}>
                {selectedLog.holder_name || selectedLog.extracted_data_json?.name?.value || 'TRAVELER'}
              </div>
            </div>

            <button
              onClick={() => setSelectedLog(null)}
              style={{ background: 'none', border: 'none', cursor: 'pointer', padding: '4px', color: 'var(--text-muted)' }}
            >
              <X style={{ width: '16px', height: '16px' }} />
            </button>
          </div>

          {/* Document Thumbnail Preview */}
          <div style={{ height: '180px', backgroundColor: '#0f172a', borderRadius: '4px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: '14px' }}>
            <img
              src={resolveAssetUrl(selectedLog.raw_document_image_path || '/static/sample_documents/sample_passport_genuine.jpg')}
              alt="Document Scan"
              style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
            />
          </div>

          {/* Key Metrics */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11.5px', marginBottom: '14px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
              <span style={{ color: 'var(--text-muted)' }}>Document ID:</span>
              <strong className="font-mono-code">{selectedLog.document_number || '—'}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
              <span style={{ color: 'var(--text-muted)' }}>Document Type:</span>
              <strong>{selectedLog.document_type}</strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
              <span style={{ color: 'var(--text-muted)' }}>Risk Level:</span>
              <RiskBadge level={selectedLog.risk_level} score={selectedLog.overall_risk_score} size="small" />
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
              <span style={{ color: 'var(--text-muted)' }}>Tampering Score:</span>
              <strong style={{ color: selectedLog.tampering_score >= 50 ? '#b91c1c' : '#15803d' }}>
                {Math.round(selectedLog.tampering_score || 0)} / 100
              </strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
              <span style={{ color: 'var(--text-muted)' }}>Biometric Match:</span>
              <strong style={{ color: selectedLog.face_match_score >= 70 ? '#15803d' : '#b91c1c' }}>
                {Math.round(selectedLog.face_match_score || 0)}%
              </strong>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', borderBottom: '1px solid #f1f5f9', paddingBottom: '4px' }}>
              <span style={{ color: 'var(--text-muted)' }}>Screening ID:</span>
              <span className="font-mono-code" style={{ fontSize: '10.5px' }}>{selectedLog.id}</span>
            </div>
          </div>

          {/* Trigger Explanation */}
          <div style={{ padding: '8px 10px', backgroundColor: 'var(--surface-neutral)', border: '1px solid var(--border-hairline)', borderRadius: '4px', fontSize: '11px', marginBottom: '16px' }}>
            <div style={{ fontWeight: 700, color: '#0f172a', marginBottom: '2px' }}>Flagged Reason:</div>
            <div style={{ color: 'var(--text-body)' }}>{getPrimaryReason(selectedLog)}</div>
          </div>

          {/* Direct Adjudication CTA */}
          <Link
            to={`/review/${selectedLog.id}`}
            style={{
              width: '100%',
              padding: '9px 12px',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              borderRadius: '4px',
              textAlign: 'center',
              fontWeight: 700,
              fontSize: '12px',
              textDecoration: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
            }}
          >
            <span>Launch Full Adjudication Workstation</span>
            <ArrowRight style={{ width: '12px', height: '12px' }} />
          </Link>
        </div>
      )}
    </div>
  );
}
