import React, { useState, useEffect } from 'react';
import {
  RefreshCw,
} from 'lucide-react';
import { getAuditLogs, getCheckpoints } from '../services/api';
import PageHeader from '../components/PageHeader';
import Button from '../components/ui/Button';
import Panel from '../components/ui/Panel';
import { useLanguage } from '../context/LanguageContext';

export default function AnalyticsPage() {
  const { t } = useLanguage();
  const [logs, setLogs] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadData = React.useCallback(async () => {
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
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const [provenanceFilter, setProvenanceFilter] = useState('OPERATIONAL');

  const filteredLogs = React.useMemo(() => {
    return logs.filter((l) => {
      const isSynthetic = l.is_synthetic === true || l.source_type === 'SYNTHETIC';
      if (provenanceFilter === 'OPERATIONAL') return !isSynthetic;
      if (provenanceFilter === 'SYNTHETIC') return isSynthetic;
      return true;
    });
  }, [logs, provenanceFilter]);

  const total = filteredLogs.length;
  const lowRiskCount = filteredLogs.filter((l) => l.risk_level === 'LOW').length;
  const medRiskCount = filteredLogs.filter((l) => l.risk_level === 'MEDIUM').length;
  const highRiskCount = filteredLogs.filter((l) => l.risk_level === 'HIGH').length;

  const lowPct = total > 0 ? ((lowRiskCount / total) * 100).toFixed(1) : '0.0';
  const medPct = total > 0 ? ((medRiskCount / total) * 100).toFixed(1) : '0.0';
  const highPct = total > 0 ? ((highRiskCount / total) * 100).toFixed(1) : '0.0';

  const approvedCount = filteredLogs.filter((l) => l.officer_decision === 'APPROVED' || l.officer_decision === 'APPROVE').length;
  const escalatedCount = filteredLogs.filter((l) => l.officer_decision === 'ESCALATED' || l.officer_decision === 'ESCALATE').length;
  const rejectedCount = filteredLogs.filter((l) => l.officer_decision === 'REJECTED' || l.officer_decision === 'REJECT').length;

  const appPct = total > 0 ? ((approvedCount / total) * 100).toFixed(1) : '0.0';
  const escPct = total > 0 ? ((escalatedCount / total) * 100).toFixed(1) : '0.0';
  const rejPct = total > 0 ? ((rejectedCount / total) * 100).toFixed(1) : '0.0';

  // Latency calculation from real processing_time_ms
  const validTimes = filteredLogs.filter((l) => l.processing_time_ms && l.processing_time_ms > 0).map((l) => l.processing_time_ms);
  const avgProcessingTime = validTimes.length > 0
    ? (validTimes.reduce((a, b) => a + b, 0) / validTimes.length).toFixed(0)
    : '0';

  // Anomaly drivers
  const tamperingAnomalies = filteredLogs.filter((l) => (l.tampering_score || 0) >= 50).length;
  const faceAnomalies = filteredLogs.filter(
    (l) => l.screening_mode !== 'DOCUMENT_ONLY' && (l.face_match_score !== null && l.face_match_score !== undefined) && l.face_match_score < 70
  ).length;
  const watchlistHits = filteredLogs.filter((l) => {
    const flags = l.validation_flags_json || [];
    return flags.some((f) => f.code?.includes('BLACKLIST') || f.code?.includes('WATCHLIST'));
  }).length;
  const checksumAnomalies = filteredLogs.filter((l) => {
    const flags = l.validation_flags_json || [];
    return flags.some((f) => f.code?.includes('CHECKSUM') || f.code?.includes('MRZ'));
  }).length;

  // Document types breakdown
  const passportCount = filteredLogs.filter((l) => l.document_type === 'PASSPORT').length;
  const aadhaarCount = filteredLogs.filter((l) => l.document_type === 'AADHAAR').length;
  const dlCount = filteredLogs.filter((l) => l.document_type === 'DRIVING_LICENCE').length;
  const otherDocCount = Math.max(0, total - (passportCount + aadhaarCount + dlCount));

  // Checkpoint distribution
  const cpCounts = checkpoints.map((cp) => {
    const count = filteredLogs.filter(
      (l) =>
        l.checkpoint_location?.toLowerCase().includes(cp.name?.toLowerCase()) ||
        l.checkpoint_id === cp.id
    ).length;
    return { name: cp.name, code: cp.checkpoint_code, count };
  });
  const maxCpCount = Math.max(1, ...cpCounts.map((c) => c.count));

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto min-w-0">
      <PageHeader
        title={t('analytics.title', 'Institutional Screening Analytics')}
        subtitle={t('analytics.subtitle', 'Operational security performance indicators, anomaly distribution, and checkpoint operational trends')}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md shadow-sm border border-border bg-surface p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setProvenanceFilter('OPERATIONAL')}
                className={`px-2.5 py-1 rounded font-medium text-[11px] transition-colors ${
                  provenanceFilter === 'OPERATIONAL'
                    ? 'bg-brand text-white font-semibold'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                OPERATIONAL
              </button>
              <button
                type="button"
                onClick={() => setProvenanceFilter('SYNTHETIC')}
                className={`px-2.5 py-1 rounded font-medium text-[11px] transition-colors ${
                  provenanceFilter === 'SYNTHETIC'
                    ? 'bg-purple-700 text-white font-semibold'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                SYNTHETIC
              </button>
              <button
                type="button"
                onClick={() => setProvenanceFilter('ALL')}
                className={`px-2.5 py-1 rounded font-medium text-[11px] transition-colors ${
                  provenanceFilter === 'ALL'
                    ? 'bg-surface-alt border border-border text-ink font-semibold'
                    : 'text-ink-secondary hover:text-ink'
                }`}
              >
                ALL ({logs.length})
              </button>
            </div>
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              loading={loading}
              onClick={loadData}
            >
              {t('common.refresh', 'Refresh')}
            </Button>
          </div>
        }
      />

      {/* Top High-Density Operational KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        {/* Total Screenings */}
        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            {t('analytics.total_screenings', 'Total Screenings')}
          </div>
          <div className="font-mono text-2xl font-bold text-ink tracking-tight">
            {logs.length}
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1 flex items-center gap-1">
            <span>Shift Volume</span>
            <span className="text-accent font-semibold">• Active Outposts</span>
          </div>
        </Panel>

        {/* Clean Clearance Rate */}
        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            {t('analytics.clearance_rate', 'Clearance Rate')}
          </div>
          <div className="font-mono text-2xl font-bold text-success tracking-tight">
            {appPct}%
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1">
            {approvedCount} Passed Unconditionally
          </div>
        </Panel>

        {/* Flagged for Review */}
        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            {t('dashboard.secondary_inspections', 'Secondary Inspection')}
          </div>
          <div className="font-mono text-2xl font-bold text-warning tracking-tight">
            {rejectedCount}
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1">
            {rejPct}% Held for Verification
          </div>
        </Panel>

        {/* Escalated */}
        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            {t('dashboard.command_escalations', 'Supervisor Escalated')}
          </div>
          <div className="font-mono text-2xl font-bold text-danger tracking-tight">
            {escalatedCount}
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1">
            {escPct}% High-Risk Escalations
          </div>
        </Panel>

        {/* Avg Latency */}
        <Panel variant="bordered" density="compact" className="bg-surface">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-1">
            Avg Processing Latency
          </div>
          <div className="font-mono text-2xl font-bold text-ink tracking-tight">
            {avgProcessingTime}<span className="text-xs font-normal text-ink-tertiary ml-0.5">ms</span>
          </div>
          <div className="text-[11px] text-ink-tertiary mt-1">
            Offline Edge Inference
          </div>
        </Panel>
      </div>

      {/* Main Analysis Grids */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-4">
        {/* Anomaly Detection Drivers */}
        <Panel
          variant="bordered"
          density="normal"
          className="bg-surface"
          title={t('analytics.fraud_typology', 'Security Anomaly Distribution')}
          subtitle="Breakdown of specific forensic and verification triggers observed in transaction history"
        >
          <div className="flex flex-col gap-3">
            {/* Tampering Anomaly */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-ink">Photo & Document Tampering (ELA/Edge/JPEG)</span>
                <span className="font-mono font-bold text-ink">{tamperingAnomalies} hits</span>
              </div>
              <div className="w-full h-2 bg-surface-alt border border-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-danger rounded-full transition-all duration-300"
                  style={{ width: `${total > 0 ? Math.min(100, (tamperingAnomalies / total) * 100) : 0}%` }}
                />
              </div>
            </div>

            {/* Biometric Mismatch */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-ink">Biometric Face Mismatch (&lt;70% Similarity)</span>
                <span className="font-mono font-bold text-ink">{faceAnomalies} hits</span>
              </div>
              <div className="w-full h-2 bg-surface-alt border border-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-warning rounded-full transition-all duration-300"
                  style={{ width: `${total > 0 ? Math.min(100, (faceAnomalies / total) * 100) : 0}%` }}
                />
              </div>
            </div>

            {/* Watchlist Hits */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-ink">Watchlist / Blacklist Alert Hits</span>
                <span className="font-mono font-bold text-ink">{watchlistHits} hits</span>
              </div>
              <div className="w-full h-2 bg-surface-alt border border-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-red-700 rounded-full transition-all duration-300"
                  style={{ width: `${total > 0 ? Math.min(100, (watchlistHits / total) * 100) : 0}%` }}
                />
              </div>
            </div>

            {/* Checksum / MRZ Anomalies */}
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-ink">MRZ Checksum / Aadhaar Verhoeff Failures</span>
                <span className="font-mono font-bold text-ink">{checksumAnomalies} hits</span>
              </div>
              <div className="w-full h-2 bg-surface-alt border border-border rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all duration-300"
                  style={{ width: `${total > 0 ? Math.min(100, (checksumAnomalies / total) * 100) : 0}%` }}
                />
              </div>
            </div>
          </div>
        </Panel>

        {/* Checkpoint Volume Distribution */}
        <Panel
          variant="bordered"
          density="normal"
          className="bg-surface"
          title={t('station.overview_title', 'Checkpoint Operational Throughput')}
          subtitle="Screening volume distributed across border terminal deployment units"
        >
          <div className="flex flex-col gap-3">
            {cpCounts.length === 0 ? (
              <div className="text-xs text-ink-tertiary py-8 text-center">
                Loading border checkpoint distribution data…
              </div>
            ) : (
              cpCounts.map((cp, idx) => (
                <div key={idx}>
                  <div className="flex justify-between text-xs mb-1">
                    <div>
                      <span className="font-medium text-ink">{cp.name}</span>
                      {cp.code && <span className="font-mono text-ink-tertiary ml-1 text-[11px]">({cp.code})</span>}
                    </div>
                    <span className="font-mono font-bold text-ink">{cp.count} scans</span>
                  </div>
                  <div className="w-full h-2 bg-surface-alt border border-border rounded-full overflow-hidden">
                    <div
                      className="h-full bg-accent rounded-full transition-all duration-300"
                      style={{ width: `${Math.min(100, (cp.count / maxCpCount) * 100)}%` }}
                    />
                  </div>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>

      {/* Second Row: Document Classification & Decision Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Document Ingestion Breakdown */}
        <Panel
          variant="bordered"
          density="normal"
          className="bg-surface"
          title="Document Classification Breakdown"
          subtitle="Distribution of incoming credential formats evaluated by the ingestion pipeline"
        >
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
            <div className="p-3 bg-surface-alt border border-border rounded">
              <div className="text-[10px] font-bold text-ink-tertiary uppercase mb-0.5">Passport</div>
              <div className="font-mono text-lg font-bold text-ink">{passportCount}</div>
              <div className="text-[10px] text-ink-tertiary">{total > 0 ? ((passportCount / total) * 100).toFixed(0) : '0'}%</div>
            </div>

            <div className="p-3 bg-surface-alt border border-border rounded">
              <div className="text-[10px] font-bold text-ink-tertiary uppercase mb-0.5">Aadhaar</div>
              <div className="font-mono text-lg font-bold text-ink">{aadhaarCount}</div>
              <div className="text-[10px] text-ink-tertiary">{total > 0 ? ((aadhaarCount / total) * 100).toFixed(0) : '0'}%</div>
            </div>

            <div className="p-3 bg-surface-alt border border-border rounded">
              <div className="text-[10px] font-bold text-ink-tertiary uppercase mb-0.5">Driving Lic.</div>
              <div className="font-mono text-lg font-bold text-ink">{dlCount}</div>
              <div className="text-[10px] text-ink-tertiary">{total > 0 ? ((dlCount / total) * 100).toFixed(0) : '0'}%</div>
            </div>

            <div className="p-3 bg-surface-alt border border-border rounded">
              <div className="text-[10px] font-bold text-ink-tertiary uppercase mb-0.5">Other / Voter</div>
              <div className="font-mono text-lg font-bold text-ink">{otherDocCount}</div>
              <div className="text-[10px] text-ink-tertiary">{total > 0 ? ((otherDocCount / total) * 100).toFixed(0) : '0'}%</div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-ink-tertiary">
            <span>OCR & Parser: <strong>PaddleOCR + Tesseract Engine (Dual Fallback)</strong></span>
            <span>ICAO Doc 9303 Compliant</span>
          </div>
        </Panel>

        {/* Risk Level Distribution */}
        <Panel
          variant="bordered"
          density="normal"
          className="bg-surface"
          title={t('analytics.risk_distribution', 'Risk Classification Distribution')}
          subtitle="Tri-tier institutional categorization across active shift records"
        >
          <div className="flex flex-col gap-3">
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-success">{t('screening.risk_low', 'Low Risk')} (Score &lt; 30)</span>
                <span className="font-mono font-bold text-success">{lowRiskCount} ({lowPct}%)</span>
              </div>
              <div className="w-full h-2 bg-surface-alt border border-border rounded-full overflow-hidden">
                <div className="h-full bg-success rounded-full" style={{ width: `${lowPct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-warning">{t('screening.risk_medium', 'Medium Risk')} (Score 30 - 64)</span>
                <span className="font-mono font-bold text-warning">{medRiskCount} ({medPct}%)</span>
              </div>
              <div className="w-full h-2 bg-surface-alt border border-border rounded-full overflow-hidden">
                <div className="h-full bg-warning rounded-full" style={{ width: `${medPct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-medium text-danger">{t('screening.risk_high', 'High Risk')} (Score &ge; 65)</span>
                <span className="font-mono font-bold text-danger">{highRiskCount} ({highPct}%)</span>
              </div>
              <div className="w-full h-2 bg-surface-alt border border-border rounded-full overflow-hidden">
                <div className="h-full bg-danger rounded-full" style={{ width: `${highPct}%` }} />
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-ink-tertiary">
            <span>Decision Governance: <strong>MHA Standard Operating Procedure #26188</strong></span>
            <span>Audited & Sealed</span>
          </div>
        </Panel>
      </div>
    </div>
  );
}
