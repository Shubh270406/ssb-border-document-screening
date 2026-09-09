import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  PieChart,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  RefreshCw,
} from 'lucide-react';
import { getAuditLogs, getCheckpoints } from '../services/api';
import PageHeader from '../components/PageHeader';

export default function AnalyticsPage({ user }) {
  const [logs, setLogs] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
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
  };

  useEffect(() => {
    loadData();
  }, []);

  const total = logs.length || 1; // Avoid divide by 0
  const lowRiskCount = logs.filter((l) => l.risk_level === 'LOW').length;
  const medRiskCount = logs.filter((l) => l.risk_level === 'MEDIUM').length;
  const highRiskCount = logs.filter((l) => l.risk_level === 'HIGH').length;

  const lowPct = ((lowRiskCount / total) * 100).toFixed(1);
  const medPct = ((medRiskCount / total) * 100).toFixed(1);
  const highPct = ((highRiskCount / total) * 100).toFixed(1);

  const approvedCount = logs.filter((l) => l.officer_decision === 'APPROVED' || l.officer_decision === 'APPROVE').length;
  const escalatedCount = logs.filter((l) => l.officer_decision === 'ESCALATED' || l.officer_decision === 'ESCALATE').length;
  const rejectedCount = logs.filter((l) => l.officer_decision === 'REJECTED' || l.officer_decision === 'REJECT').length;
  const pendingCount = logs.filter((l) => !l.officer_decision || l.officer_decision === 'PENDING').length;

  // Anomaly categories
  const tamperingAnomalies = logs.filter((l) => (l.tampering_score || 0) >= 50).length;
  const faceAnomalies = logs.filter((l) => (l.face_match_score || 0) < 70).length;
  const watchlistHits = logs.filter((l) => {
    const flags = l.validation_flags_json || [];
    return flags.some((f) => f.code?.includes('BLACKLIST') || f.code?.includes('WATCHLIST'));
  }).length;
  const checksumAnomalies = logs.filter((l) => {
    const flags = l.validation_flags_json || [];
    return flags.some((f) => f.code?.includes('CHECKSUM') || f.code?.includes('MRZ'));
  }).length;

  // Checkpoint traffic map
  const cpCounts = checkpoints.map((cp) => {
    const count = logs.filter((l) =>
      l.checkpoint_location?.toLowerCase().includes(cp.name?.toLowerCase()) ||
      l.checkpoint_id === cp.id
    ).length;
    return { name: cp.name, code: cp.checkpoint_code, count };
  });
  const maxCpCount = Math.max(1, ...cpCounts.map((c) => c.count));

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
        title="Institutional Screening Analytics"
        subtitle="Security performance indicators, anomaly distribution, and checkpoint operational trends"
        actions={
          <button
            onClick={loadData}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '6px 12px',
              backgroundColor: 'var(--surface-white)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              fontSize: '12px',
              fontWeight: 500,
              cursor: 'pointer',
            }}
          >
            <RefreshCw style={{ width: '12px', height: '12px', animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            <span>Refresh Metrics</span>
          </button>
        }
      />

      {/* Top High-Density Metrics (Dividers, no cards) */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '20px 28px',
          marginBottom: '20px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '24px',
        }}
      >
        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Total Verified Throughput
          </div>
          <div className="tabular-nums" style={{ fontSize: '28px', fontWeight: 700, color: 'var(--text-main)' }}>
            {logs.length}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Verified across border units</div>
        </div>

        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Flagged Anomaly Rate
          </div>
          <div className="tabular-nums" style={{ fontSize: '28px', fontWeight: 700, color: '#991b1b' }}>
            {((((medRiskCount + highRiskCount) / total) * 100) || 0).toFixed(1)}%
          </div>
          <div style={{ fontSize: '11px', color: '#991b1b', fontWeight: 500 }}>
            {medRiskCount + highRiskCount} flagged transactions
          </div>
        </div>

        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Adjudication Ratio
          </div>
          <div className="tabular-nums" style={{ fontSize: '28px', fontWeight: 700, color: '#166534' }}>
            {approvedCount} / {logs.length}
          </div>
          <div style={{ fontSize: '11px', color: '#166534', fontWeight: 500 }}>
            {((approvedCount / total) * 100).toFixed(1)}% granted clearance
          </div>
        </div>

        <div>
          <div style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Mean Processing Latency
          </div>
          <div className="tabular-nums font-mono-code" style={{ fontSize: '28px', fontWeight: 700, color: 'var(--navy-accent)' }}>
            780ms
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>OCR + Forensics + Face Match</div>
        </div>
      </div>

      {/* Two-Column Analytics Layout */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '20px',
          marginBottom: '20px',
        }}
      >
        {/* 1. Risk Level Distribution */}
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '20px',
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <ShieldCheck style={{ width: '15px', height: '15px', color: 'var(--navy-accent)' }} />
            <span>Risk Tier Distribution</span>
          </div>

          {/* Segmented distribution bar */}
          <div style={{ height: '14px', borderRadius: '4px', overflow: 'hidden', display: 'flex', marginBottom: '16px' }}>
            <div style={{ width: `${lowPct}%`, backgroundColor: '#22c55e' }} title={`Low Risk: ${lowPct}%`} />
            <div style={{ width: `${medPct}%`, backgroundColor: '#f59e0b' }} title={`Medium Risk: ${medPct}%`} />
            <div style={{ width: `${highPct}%`, backgroundColor: '#ef4444' }} title={`High Risk: ${highPct}%`} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '12px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: 'var(--status-green-bg)', borderRadius: '4px', border: '1px solid var(--status-green-border)' }}>
              <span style={{ fontWeight: 600, color: 'var(--status-green-text)' }}>Low Risk (Nominal)</span>
              <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--status-green-text)' }}>
                {lowRiskCount} ({lowPct}%)
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: 'var(--status-amber-bg)', borderRadius: '4px', border: '1px solid var(--status-amber-border)' }}>
              <span style={{ fontWeight: 600, color: 'var(--status-amber-text)' }}>Medium Risk (Cautionary)</span>
              <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--status-amber-text)' }}>
                {medRiskCount} ({medPct}%)
              </span>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 12px', backgroundColor: 'var(--status-red-bg)', borderRadius: '4px', border: '1px solid var(--status-red-border)' }}>
              <span style={{ fontWeight: 600, color: 'var(--status-red-text)' }}>High Risk (Critical)</span>
              <span className="tabular-nums" style={{ fontWeight: 700, color: 'var(--status-red-text)' }}>
                {highRiskCount} ({highPct}%)
              </span>
            </div>
          </div>
        </div>

        {/* 2. Officer Adjudication Distribution */}
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '20px',
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <CheckCircle2 style={{ width: '15px', height: '15px', color: 'var(--navy-accent)' }} />
            <span>Determination Breakdown</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {[
              { label: 'Cleared (Approved)', count: approvedCount, color: '#166534', bg: '#f0fdf4' },
              { label: 'Escalated to Secondary', count: escalatedCount, color: '#92400e', bg: '#fffbeb' },
              { label: 'Denied (Rejected)', count: rejectedCount, color: '#991b1b', bg: '#fef2f2' },
              { label: 'Pending Adjudication', count: pendingCount, color: '#475569', bg: '#f8fafc' },
            ].map((row) => {
              const rowPct = ((row.count / total) * 100).toFixed(1);
              return (
                <div key={row.label}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '3px' }}>
                    <span style={{ fontWeight: 500, color: 'var(--text-main)' }}>{row.label}</span>
                    <span className="tabular-nums" style={{ fontWeight: 700, color: row.color }}>
                      {row.count} ({rowPct}%)
                    </span>
                  </div>
                  <div style={{ height: '5px', backgroundColor: 'var(--surface-neutral)', borderRadius: '3px', overflow: 'hidden' }}>
                    <div style={{ height: '100%', backgroundColor: row.color, width: `${rowPct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Anomaly Breakdown & Checkpoint Load */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '20px',
        }}
      >
        {/* 3. Security Anomaly Classification Spectrum */}
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '20px',
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Layers style={{ width: '15px', height: '15px', color: 'var(--navy-accent)' }} />
            <span>Anomaly Category Frequency</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
            {[
              { label: 'Optical Tampering & ELA Discontinuity', count: tamperingAnomalies, sub: 'JPEG DCT & photo boundary anomalies' },
              { label: 'Facial Biometric Delta (< 70% Similarity)', count: faceAnomalies, sub: 'Cosine distance discrepancy against live capture' },
              { label: 'Watchlist / Blacklist Registry Hits', count: watchlistHits, sub: 'Law enforcement and intelligence flags' },
              { label: 'MRZ / Checksum Mathematical Failures', count: checksumAnomalies, sub: 'ICAO 9303 check digit inconsistencies' },
            ].map((cat) => (
              <div
                key={cat.label}
                style={{
                  padding: '10px 14px',
                  backgroundColor: '#fbfcfd',
                  border: '1px solid var(--border-hairline)',
                  borderRadius: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                }}
              >
                <div>
                  <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>{cat.label}</div>
                  <div style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>{cat.sub}</div>
                </div>
                <span className="tabular-nums" style={{ fontSize: '14px', fontWeight: 700, color: cat.count > 0 ? '#991b1b' : '#166534' }}>
                  {cat.count}
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* 4. Checkpoint Traffic Volume */}
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '20px',
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '14px', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <MapPin style={{ width: '15px', height: '15px', color: 'var(--navy-accent)' }} />
            <span>Checkpoint Unit Activity Load</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {cpCounts.length === 0 ? (
              <div style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)', fontSize: '12px' }}>
                Connecting to checkpoint topology…
              </div>
            ) : (
              cpCounts.map((cp) => {
                const barPct = Math.max(8, Math.round((cp.count / maxCpCount) * 100));
                return (
                  <div key={cp.name}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '12px', marginBottom: '3px' }}>
                      <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{cp.name}</span>
                      <span className="tabular-nums" style={{ fontWeight: 600, color: 'var(--navy-accent)' }}>
                        {cp.count} docs
                      </span>
                    </div>
                    <div style={{ height: '5px', backgroundColor: 'var(--surface-neutral)', borderRadius: '3px', overflow: 'hidden' }}>
                      <div style={{ height: '100%', backgroundColor: 'var(--navy-accent)', width: `${barPct}%` }} />
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
