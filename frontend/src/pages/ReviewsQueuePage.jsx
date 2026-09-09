import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { getAuditLogs } from '../services/api';
import RiskBadge from '../components/RiskBadge';
import PageHeader from '../components/PageHeader';

export default function ReviewsQueuePage() {
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTab, setFilterTab] = useState('flagged'); // 'flagged' | 'high' | 'escalated' | 'all'

  const loadLogs = async () => {
    setLoading(true);
    try {
      const data = await getAuditLogs({ limit: 100 });
      setLogs(data || []);
    } catch (err) {
      console.warn('Reviews queue logs load fallback:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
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
      return `Biometric mismatch (${Math.round(log.face_match_score)}% similarity)`;
    }
    if (log.risk_level === 'HIGH') {
      return 'Multi-factor risk threshold exceeded';
    }
    return 'Standard verification routine';
  };

  // Filter logs based on active tab and search
  const filteredLogs = logs.filter((log) => {
    // Tab filter
    if (filterTab === 'flagged') {
      const isFlagged = log.risk_level === 'HIGH' || log.risk_level === 'MEDIUM';
      if (!isFlagged) return false;
    } else if (filterTab === 'high') {
      if (log.risk_level !== 'HIGH') return false;
    } else if (filterTab === 'escalated') {
      const isEsc = log.officer_decision === 'ESCALATE' || log.officer_decision === 'ESCALATED';
      if (!isEsc) return false;
    }

    // Search query
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const docNum = (log.document_number || '').toLowerCase();
      const holder = (log.holder_name || log.extracted_data_json?.name?.value || '').toLowerCase();
      const logId = (log.id || '').toLowerCase();
      const officer = (log.officer_id || '').toLowerCase();
      if (!docNum.includes(q) && !holder.includes(q) && !logId.includes(q) && !officer.includes(q)) {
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

  return (
    <div
      style={{
        maxWidth: '1280px',
        margin: '0 auto',
        padding: '24px 24px 48px',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <PageHeader
        title="Secondary Review & Escalation Queue"
        subtitle="Analyst adjudication station for flagged documents and high-risk encounters"
        actions={
          <div style={{ display: 'flex', gap: '8px' }}>
            <Link
              to="/screening"
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '6px 14px',
                backgroundColor: 'var(--navy-accent)',
                color: '#ffffff',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: 600,
                textDecoration: 'none',
              }}
            >
              <span>+ New Screening</span>
            </Link>
          </div>
        }
      />

      {/* Operational Queue KPIs (Minimal dividers) */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '18px 24px',
          marginBottom: '20px',
          display: 'grid',
          gridTemplateColumns: '1fr 1px 1fr 1px 1fr',
          alignItems: 'center',
          gap: '20px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Flagged Cases In Queue
          </div>
          <div className="tabular-nums" style={{ fontSize: '26px', fontWeight: 700, color: 'var(--text-main)' }}>
            {flaggedCount}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Require analyst or supervisor sign-off
          </div>
        </div>

        <div style={{ width: '1px', height: '40px', backgroundColor: 'var(--border-hairline)' }} />

        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            High-Risk Priority Cases
          </div>
          <div className="tabular-nums" style={{ fontSize: '26px', fontWeight: 700, color: '#991b1b' }}>
            {highRiskCount}
          </div>
          <div style={{ fontSize: '11px', color: '#991b1b', fontWeight: 500 }}>
            Biometric mismatch / tamper signals
          </div>
        </div>

        <div style={{ width: '1px', height: '40px', backgroundColor: 'var(--border-hairline)' }} />

        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Escalated to Secondary Bay
          </div>
          <div className="tabular-nums" style={{ fontSize: '26px', fontWeight: 700, color: '#92400e' }}>
            {escalatedCount}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Physical inspection & interrogation pending
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          overflow: 'hidden',
        }}
      >
        <div
          style={{
            padding: '12px 18px',
            borderBottom: '1px solid var(--border-hairline)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px',
          }}
        >
          {/* Segmented Filter Pills */}
          <div style={{ display: 'flex', gap: '4px', backgroundColor: 'var(--surface-neutral)', padding: '2px', borderRadius: '5px' }}>
            {[
              { id: 'flagged', label: `Flagged (${flaggedCount})` },
              { id: 'high', label: `High Risk (${highRiskCount})` },
              { id: 'escalated', label: `Escalated (${escalatedCount})` },
              { id: 'all', label: `All Records (${logs.length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilterTab(tab.id)}
                style={{
                  padding: '4px 12px',
                  fontSize: '11.5px',
                  fontWeight: filterTab === tab.id ? 600 : 500,
                  color: filterTab === tab.id ? 'var(--text-main)' : 'var(--text-muted)',
                  backgroundColor: filterTab === tab.id ? 'var(--surface-white)' : 'transparent',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                  boxShadow: filterTab === tab.id ? '0 1px 2px rgba(16,24,40,0.06)' : 'none',
                  transition: 'all 120ms ease',
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search box */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              backgroundColor: '#fbfcfd',
              width: '260px',
            }}
          >
            <Search style={{ width: '12px', height: '12px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search case ID, name, document…"
              style={{
                border: 'none',
                background: 'none',
                outline: 'none',
                fontSize: '12px',
                color: 'var(--text-main)',
                width: '100%',
                fontFamily: 'var(--font-sans)',
              }}
            />
          </div>
        </div>

        {/* Flagged Cases Table */}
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
                <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>CASE ID</th>
                <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>TIME</th>
                <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>DOCUMENT & HOLDER</th>
                <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>FLAG REASON</th>
                <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>RISK EVALUATION</th>
                <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>STATUS</th>
                <th style={{ padding: '9px 16px', textAlign: 'right', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    Loading review queue…
                  </td>
                </tr>
              ) : filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={7} style={{ padding: '40px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No cases match the selected queue criteria.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const docNum = log.masked_document_number || maskDocNumber(log.document_number, log.document_type);
                  const reason = getPrimaryReason(log);
                  const isApproved = log.officer_decision === 'APPROVED' || log.officer_decision === 'APPROVE';
                  const isRejected = log.officer_decision === 'REJECTED' || log.officer_decision === 'REJECT';
                  const isEscalated = log.officer_decision === 'ESCALATED' || log.officer_decision === 'ESCALATE';

                  return (
                    <tr
                      key={log.id}
                      onClick={() => navigate(`/review/${log.id}`)}
                      style={{
                        borderBottom: '1px solid var(--border-hairline)',
                        cursor: 'pointer',
                        transition: 'background-color 120ms ease',
                      }}
                      onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = '#f8fafc')}
                      onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = 'transparent')}
                    >
                      {/* Case ID */}
                      <td style={{ padding: '10px 16px', whiteSpace: 'nowrap' }}>
                        <span className="font-mono-code" style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)' }}>
                          {log.id ? `${log.id.slice(0, 8)}…` : 'CASE-LOG'}
                        </span>
                      </td>

                      {/* Time */}
                      <td style={{ padding: '10px 16px', whiteSpace: 'nowrap', color: 'var(--text-muted)' }}>
                        <span className="font-mono-code">
                          {new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      {/* Document & Holder */}
                      <td style={{ padding: '10px 16px' }}>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                          {log.holder_name || log.extracted_data_json?.name?.value || 'TRAVELER'}
                        </div>
                        <div className="font-mono-code" style={{ fontSize: '11px', color: 'var(--navy-accent)' }}>
                          {log.document_type} · {docNum}
                        </div>
                      </td>

                      {/* Flag Reason */}
                      <td style={{ padding: '10px 16px', maxWidth: '300px' }}>
                        <div style={{ fontSize: '11.5px', color: 'var(--text-body)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {reason}
                        </div>
                      </td>

                      {/* Risk */}
                      <td style={{ padding: '10px 16px', whiteSpace: 'nowrap' }}>
                        <RiskBadge riskLevel={log.risk_level} score={log.overall_risk_score} size="small" />
                      </td>

                      {/* Decision Status */}
                      <td style={{ padding: '10px 16px', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            fontWeight: 600,
                            color: isApproved ? '#166534' : isRejected ? '#991b1b' : isEscalated ? '#92400e' : '#64748b',
                          }}
                        >
                          {log.officer_decision || 'PENDING DECISION'}
                        </span>
                      </td>

                      {/* Action */}
                      <td style={{ padding: '10px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/review/${log.id}`);
                          }}
                          style={{
                            padding: '4px 10px',
                            backgroundColor: 'var(--surface-white)',
                            border: '1px solid var(--border-hairline)',
                            borderRadius: '4px',
                            fontSize: '11.5px',
                            fontWeight: 600,
                            color: 'var(--navy-accent)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                        >
                          <span>Review</span>
                          <ArrowRight style={{ width: '11px', height: '11px' }} />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
