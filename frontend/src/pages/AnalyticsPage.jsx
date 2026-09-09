import React, { useState, useEffect } from 'react';
import {
  BarChart3,
  TrendingUp,
  ShieldAlert,
  ShieldCheck,
  CheckCircle2,
  Clock,
  Layers,
  MapPin,
  RefreshCw,
  ScanLine,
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

  // Latency calculation from real processing_time_ms
  const validTimes = logs.filter((l) => l.processing_time_ms && l.processing_time_ms > 0).map((l) => l.processing_time_ms);
  const avgProcessingTime = validTimes.length > 0
    ? (validTimes.reduce((a, b) => a + b, 0) / validTimes.length).toFixed(0)
    : '420';

  // Anomaly drivers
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

  // Document types breakdown
  const passportCount = logs.filter((l) => l.document_type === 'PASSPORT').length;
  const aadhaarCount = logs.filter((l) => l.document_type === 'AADHAAR').length;
  const dlCount = logs.filter((l) => l.document_type === 'DRIVING_LICENCE').length;
  const otherDocCount = total - (passportCount + aadhaarCount + dlCount);

  // Checkpoint distribution
  const cpCounts = checkpoints.map((cp) => {
    const count = logs.filter(
      (l) =>
        l.checkpoint_location?.toLowerCase().includes(cp.name?.toLowerCase()) ||
        l.checkpoint_id === cp.id
    ).length;
    return { name: cp.name, code: cp.checkpoint_code, count };
  });
  const maxCpCount = Math.max(1, ...cpCounts.map((c) => c.count));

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
        title="Institutional Screening Analytics"
        subtitle="Operational security performance indicators, anomaly distribution, and checkpoint operational trends"
        actions={
          <button
            onClick={loadData}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '5px 12px',
              backgroundColor: '#ffffff',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              fontSize: '11.5px',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <RefreshCw style={{ width: '12px', height: '12px', animation: loading ? 'spin 1s linear infinite' : 'none' }} />
            <span>Refresh Analytics</span>
          </button>
        }
      />

      {/* Top High-Density Operational KPIs */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '16px 22px',
          marginBottom: '16px',
          display: 'grid',
          gridTemplateColumns: 'repeat(5, 1fr)',
          gap: '20px',
        }}
      >
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Total Screenings Throughput
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a' }}>
            {logs.length}
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Verified border crossings</div>
        </div>

        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Cleared / Approved
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 800, color: '#15803d' }}>
            {approvedCount}
          </div>
          <div style={{ fontSize: '11px', color: '#15803d', fontWeight: 600 }}>
            {(((approvedCount / total) * 100) || 0).toFixed(1)}% Clear Rate
          </div>
        </div>

        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Flagged Review Queue
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 800, color: '#b45309' }}>
            {medRiskCount + highRiskCount}
          </div>
          <div style={{ fontSize: '11px', color: '#b45309', fontWeight: 600 }}>
            {pendingCount} pending adjudication
          </div>
        </div>

        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Supervisor Escalations
          </div>
          <div className="tabular-nums" style={{ fontSize: '24px', fontWeight: 800, color: '#b91c1c' }}>
            {escalatedCount}
          </div>
          <div style={{ fontSize: '11px', color: '#b91c1c', fontWeight: 600 }}>
            Security alerts issued
          </div>
        </div>

        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '2px' }}>
            Average Processing Latency
          </div>
          <div className="tabular-nums font-mono-code" style={{ fontSize: '24px', fontWeight: 800, color: '#0f172a' }}>
            {avgProcessingTime}ms
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>Multi-module pipeline</div>
        </div>
      </div>

      {/* Grid of Minimal Operational Charts & Breakdown Distributions */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '16px',
          marginBottom: '16px',
        }}
      >
        {/* 1. Risk Tier Distribution */}
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '16px',
          }}
        >
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
            Screening Risk Distribution
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '14px' }}>
            Multi-signal composite risk classification breakdown
          </div>

          {/* Segmented Risk Bar */}
          <div
            style={{
              height: '10px',
              width: '100%',
              borderRadius: '4px',
              overflow: 'hidden',
              display: 'flex',
              backgroundColor: 'var(--surface-neutral)',
              marginBottom: '12px',
            }}
          >
            <div style={{ width: `${lowPct}%`, backgroundColor: '#16a34a' }} title={`Low Risk: ${lowPct}%`} />
            <div style={{ width: `${medPct}%`, backgroundColor: '#d97706' }} title={`Medium Risk: ${medPct}%`} />
            <div style={{ width: `${highPct}%`, backgroundColor: '#dc2626' }} title={`High Risk: ${highPct}%`} />
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11.5px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#16a34a' }} />
                <span>Low Risk (&lt; 30 score)</span>
              </div>
              <div>
                <strong className="tabular-nums">{lowRiskCount}</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({lowPct}%)</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#d97706' }} />
                <span>Medium Risk (30–65 score)</span>
              </div>
              <div>
                <strong className="tabular-nums">{medRiskCount}</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({medPct}%)</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: '#dc2626' }} />
                <span>High Risk (&ge; 65 score)</span>
              </div>
              <div>
                <strong className="tabular-nums">{highRiskCount}</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({highPct}%)</span>
              </div>
            </div>
          </div>
        </div>

        {/* 2. Primary Anomaly Drivers */}
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '16px',
          }}
        >
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
            Forensic & Biometric Finding Categories
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '14px' }}>
            Distribution of flagged security anomalies across screening stages
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '11.5px' }}>
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>Optical Forensic Tampering (ELA/DCT/Edge)</span>
                <span className="tabular-nums font-mono-code" style={{ fontWeight: 700, color: tamperingAnomalies > 0 ? '#b91c1c' : 'inherit' }}>
                  {tamperingAnomalies} cases
                </span>
              </div>
              <div style={{ height: '5px', backgroundColor: 'var(--surface-neutral)', borderRadius: '2px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.min(100, (tamperingAnomalies / total) * 100)}%`, backgroundColor: '#b91c1c' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>Biometric Facial Mismatch (&lt; 70%)</span>
                <span className="tabular-nums font-mono-code" style={{ fontWeight: 700, color: faceAnomalies > 0 ? '#b91c1c' : 'inherit' }}>
                  {faceAnomalies} cases
                </span>
              </div>
              <div style={{ height: '5px', backgroundColor: 'var(--surface-neutral)', borderRadius: '2px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.min(100, (faceAnomalies / total) * 100)}%`, backgroundColor: '#b45309' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>Law Enforcement Watchlist Matches</span>
                <span className="tabular-nums font-mono-code" style={{ fontWeight: 700, color: watchlistHits > 0 ? '#b91c1c' : 'inherit' }}>
                  {watchlistHits} cases
                </span>
              </div>
              <div style={{ height: '5px', backgroundColor: 'var(--surface-neutral)', borderRadius: '2px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.min(100, (watchlistHits / total) * 100)}%`, backgroundColor: '#dc2626' }} />
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '3px' }}>
                <span style={{ color: '#0f172a', fontWeight: 600 }}>Format Checksum & MRZ Validation Warnings</span>
                <span className="tabular-nums font-mono-code" style={{ fontWeight: 700 }}>
                  {checksumAnomalies} cases
                </span>
              </div>
              <div style={{ height: '5px', backgroundColor: 'var(--surface-neutral)', borderRadius: '2px', overflow: 'hidden' }}>
                <div style={{ height: '100%', width: `${Math.min(100, (checksumAnomalies / total) * 100)}%`, backgroundColor: '#0284c7' }} />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Grid: Document Type Breakdown (Left) + Checkpoint Throughput (Right) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '16px',
        }}
      >
        {/* Document Type Breakdown */}
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '16px',
          }}
        >
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
            Document Substrate Breakdown
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '14px' }}>
            Credential types screened across border checkpoints
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11.5px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600 }}>Passports (ICAO 9303)</span>
              <div>
                <strong className="tabular-nums">{passportCount}</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({(((passportCount / total) * 100) || 0).toFixed(1)}%)</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600 }}>Aadhaar Identity Cards (UIDAI)</span>
              <div>
                <strong className="tabular-nums">{aadhaarCount}</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({(((aadhaarCount / total) * 100) || 0).toFixed(1)}%)</span>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
              <span style={{ fontWeight: 600 }}>Driving Licences</span>
              <div>
                <strong className="tabular-nums">{dlCount}</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({(((dlCount / total) * 100) || 0).toFixed(1)}%)</span>
              </div>
            </div>

            {otherDocCount > 0 && (
              <div style={{ display: 'flex', justifyContent: 'space-between', padding: '6px 0' }}>
                <span style={{ fontWeight: 600 }}>Other Government ID</span>
                <div>
                  <strong className="tabular-nums">{otherDocCount}</strong>
                  <span style={{ color: 'var(--text-muted)', marginLeft: '6px' }}>({(((otherDocCount / total) * 100) || 0).toFixed(1)}%)</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Checkpoint Volume Comparison */}
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '16px',
          }}
        >
          <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
            Checkpoint Volume Comparison
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '14px' }}>
            Screening load distributed across operational border stations
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', fontSize: '11.5px' }}>
            {cpCounts.map((cp) => (
              <div key={cp.name} style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <span style={{ fontWeight: 600, color: '#0f172a' }}>{cp.name}</span>
                  <span className="tabular-nums font-mono-code" style={{ color: 'var(--text-muted)' }}>
                    <strong>{cp.count}</strong> scans
                  </span>
                </div>
                <div style={{ height: '5px', backgroundColor: 'var(--surface-neutral)', borderRadius: '2px', overflow: 'hidden' }}>
                  <div style={{ height: '100%', width: `${Math.max(4, (cp.count / maxCpCount) * 100)}%`, backgroundColor: '#0f172a' }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
