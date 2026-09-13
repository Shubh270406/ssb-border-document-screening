import React, { useState, useEffect } from 'react';
import { X, RefreshCw, CheckCircle2, AlertTriangle } from 'lucide-react';
import { getSystemHealth, getSystemStatus } from '../services/api';
import { useLanguage } from '../context/LanguageContext';

export default function SystemDiagnosticsModal({ isOpen, onClose }) {
  const { t } = useLanguage();
  const [health, setHealth] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [lastRefreshed, setLastRefreshed] = useState(null);

  const fetchDiagnostics = async () => {
    setLoading(true);
    try {
      const [hData, sData] = await Promise.all([
        getSystemHealth().catch(() => null),
        getSystemStatus().catch(() => null),
      ]);
      setHealth(hData);
      setStatusData(sData);
      setLastRefreshed(new Date().toLocaleTimeString());
    } catch (err) {
      console.error('Failed to load diagnostics', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    Promise.all([
      getSystemHealth().catch(() => null),
      getSystemStatus().catch(() => null),
    ]).then(([hData, sData]) => {
      if (!active) return;
      setHealth(hData);
      setStatusData(sData);
      setLastRefreshed(new Date().toLocaleTimeString());
    }).catch((err) => {
      console.error('Failed to load diagnostics', err);
    });
    return () => {
      active = false;
    };
  }, [isOpen]);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen && onClose) onClose();
    };
    if (isOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const isDbConnected =
    health?.database === 'connected' ||
    statusData?.subsystems?.database?.status === 'READY' ||
    statusData?.database === 'connected';

  const dbDetail =
    health?.database_details ||
    statusData?.subsystems?.database?.details ||
    (health?.database_type ? `${health.database_type.toUpperCase()} (Operational)` : 'SQLite (40 Checkpoints Active)');

  const rows = [
    {
      label: 'Database Layer',
      status: isDbConnected,
      detail: dbDetail,
    },
    {
      label: 'OCR & MRZ Parser',
      status: health?.ocr_engine === 'available' || statusData?.subsystems?.ocr_engine?.status === 'READY',
      detail: statusData?.subsystems?.ocr_engine?.details || 'Local OCRCLAHE Engine + ICAO 9303 / Verhoeff Checksum Parsers',
    },
    {
      label: 'Forensic Tamper Pipeline',
      status: health?.forensics === 'available' || statusData?.subsystems?.forensics?.status === 'READY',
      detail: statusData?.subsystems?.forensics?.details || 'Error Level Analysis (ELA), DCT Frequency Quantization, Edge Continuity',
    },
    {
      label: 'Facial Match Engine',
      status: Boolean(health?.face_engine) || statusData?.subsystems?.face_model?.status === 'READY',
      detail: health?.face_engine_name || statusData?.subsystems?.face_model?.details || 'OpenCV Spatial-Gradient 512-D Local Fallback',
    },
    {
      label: 'Liveness Verification',
      status: health?.liveness === 'available' || statusData?.subsystems?.liveness?.status === 'READY',
      detail: statusData?.subsystems?.liveness?.details || 'Laplacian Texture Frequency Analysis + 4-Step Operator Challenge',
    },
    {
      label: 'Audit Chain & Ledger',
      status: Boolean(isDbConnected && (statusData?.subsystems?.audit_chain?.status === 'READY' || health?.status === 'HEALTHY')),
      detail: statusData?.subsystems?.audit_chain?.details || 'SHA-256 Cryptographic Hash Lineage (Zero-Tamper Block Chain)',
    },
  ];

  const allNominal = rows.every((r) => r.status);

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px] animate-in fade-in duration-150"
      onClick={(e) => {
        if (e.target === e.currentTarget && onClose) onClose();
      }}
    >
      <div className="w-full max-w-lg bg-surface border border-border rounded-lg shadow-md overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-surface-alt">
          <div>
            <h2 className="text-sm font-semibold text-ink uppercase tracking-[0.03em]">
              {t('diagnostics.title', 'Subsystem Health Diagnostics')}
            </h2>
            <p className="text-xs text-ink-secondary mt-0.5">
              {t('diagnostics.subtitle', 'Live operational telemetry and component status')}
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={fetchDiagnostics}
              disabled={loading}
              title={t('common.refresh', 'Refresh Telemetry')}
              className="p-1 rounded-sm border border-border hover:bg-surface text-ink-secondary hover:text-ink cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1 rounded-sm border border-border hover:bg-surface text-ink-secondary hover:text-ink cursor-pointer"
              aria-label={t('common.close', 'Close')}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Content */}
        <div className="p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between text-xs text-ink-secondary pb-1 border-b border-border">
            <span>{t('diagnostics.overall_status', 'Overall Status:')} <strong className={allNominal ? 'text-success font-semibold' : 'text-danger font-semibold'}>{allNominal ? t('diagnostics.all_nominal', 'ALL SUBSYSTEMS NOMINAL') : t('diagnostics.attention_required', 'ATTENTION REQUIRED')}</strong></span>
            {lastRefreshed && (
              <span className="font-mono-code tabular-nums text-[11px]">
                {t('diagnostics.refreshed', 'Refreshed:')} {lastRefreshed}
              </span>
            )}
          </div>

          <div className="divide-y divide-border border border-border rounded-sm overflow-hidden bg-surface">
            {rows.map((r, idx) => (
              <div key={idx} className="flex items-center justify-between px-3 py-2.5 text-xs">
                <div className="flex items-center gap-2.5 min-w-0 pr-2">
                  {r.status ? (
                    <CheckCircle2 className="w-4 h-4 text-success shrink-0" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-danger shrink-0" />
                  )}
                  <div className="flex flex-col truncate">
                    <span className="font-medium text-ink truncate">{r.label}</span>
                    <span className="text-[11px] text-ink-secondary font-mono-code truncate">{r.detail}</span>
                  </div>
                </div>

                <span
                  className={`text-[10px] font-bold uppercase tracking-[0.04em] px-1.5 py-0.5 rounded-sm border shrink-0 ${
                    r.status
                      ? 'bg-success-subtle text-success border-[#BBF7D0]'
                      : 'bg-danger-subtle text-danger border-[#FECACA]'
                  }`}
                >
                  {r.status ? t('diagnostics.active', 'ACTIVE') : t('diagnostics.degraded', 'DEGRADED')}
                </span>
              </div>
            ))}
          </div>

          {statusData && (
            <div className="p-2.5 bg-surface-alt border border-border rounded-sm text-[11px] text-ink-secondary flex justify-between">
              <span>Checkpoint: <strong className="text-ink font-medium">{statusData.checkpoint || 'Raxaul'}</strong></span>
              <span>Version: <strong className="font-mono-code text-ink">{statusData.version || '1.0.0'}</strong></span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
