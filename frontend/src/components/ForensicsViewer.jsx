import React from 'react';
import { resolveAssetUrl } from '../services/api';
import { Layers, AlertTriangle, Check } from 'lucide-react';
import DocumentViewer from './DocumentViewer';
import StatusBadge from './ui/StatusBadge';

export default function ForensicsViewer({
  rawDocumentUrl,
  tampering = {},
  documentType = 'PASSPORT',
  documentNumber = '',
  dimensions = { width: 0, height: 0 },
  className = '',
}) {
  const elaScore = Math.round(tampering?.ela_score || 0);
  const boundaryScore = Math.round(tampering?.boundary_score || 0);
  const jpegScore = Math.round(tampering?.jpeg_score || 0);
  const overallScore = Math.round(tampering?.overall_tampering_score || 0);
  const exifFlags = tampering?.exif_flags || [];

  const originalUrl = resolveAssetUrl(rawDocumentUrl);
  const heatmapUrl = resolveAssetUrl(tampering?.heatmap_url || rawDocumentUrl);

  const signals = [
    {
      name: 'Error Level Analysis (ELA)',
      score: elaScore,
      threshold: 50,
      description: 'Variance in JPEG re-compression rates across document zones.',
      detection:
        elaScore >= 50
          ? 'Compression divergence identified around portrait/data fields'
          : 'Uniform recompression baseline across visual substrate',
    },
    {
      name: 'Boundary Edge Discontinuity',
      score: boundaryScore,
      threshold: 50,
      description: 'Sobel-Laplacian edge gradient continuity around portrait perimeter.',
      detection:
        boundaryScore >= 50
          ? 'Sharp unnatural gradient cutoffs around photo frame'
          : 'Smooth natural substrate gradient transition around photo perimeter',
    },
    {
      name: 'JPEG DCT Grid Consistency',
      score: jpegScore,
      threshold: 50,
      description: 'Alignment and frequency spectrum of 8×8 discrete cosine transform macroblocks.',
      detection:
        jpegScore >= 50
          ? 'Double-quantization grid shift detected in image blocks'
          : 'Single-quantization consistent DCT coefficient matrix',
    },
    {
      name: 'EXIF / Metadata Signature',
      score: exifFlags.length > 0 ? 80 : 10,
      threshold: 50,
      description: 'Header tags, software signatures, camera hardware profiles.',
      detection:
        exifFlags.length > 0
          ? exifFlags.join('; ')
          : 'Clean scanner profile; no editing software headers (Photoshop/GIMP)',
    },
  ];

  return (
    <div className={`flex flex-col lg:flex-row gap-4 bg-surface border border-border rounded p-4 ${className}`}>
      {/* LEFT PANE: Evidence / Page Thumbnail Rail */}
      <div className="w-full lg:w-48 shrink-0 flex flex-row lg:flex-col gap-2.5 overflow-x-auto lg:overflow-x-visible pb-2 lg:pb-0 select-none">
        <div className="text-[11px] font-semibold text-ink-secondary uppercase tracking-[0.04em] pb-1 border-b border-border hidden lg:block">
          Evidence Substrates
        </div>

        {/* Thumbnail 1: Primary Optical Scan */}
        <div className="flex flex-col gap-1 shrink-0 w-28 lg:w-full cursor-pointer group">
          <div className="h-20 lg:h-24 bg-canvas border-2 border-accent rounded-sm overflow-hidden flex items-center justify-center p-1">
            <img src={originalUrl} alt="Optical Substrate" className="max-h-full max-w-full object-contain" />
          </div>
          <div className="text-[10.5px] font-semibold text-ink truncate">
            01 Optical Scan
          </div>
          <div className="text-[9.5px] text-ink-secondary font-mono-code">
            RAW SUBSTRATE
          </div>
        </div>

        {/* Thumbnail 2: Forensic Heatmap */}
        {tampering?.heatmap_url && (
          <div className="flex flex-col gap-1 shrink-0 w-28 lg:w-full cursor-pointer group">
            <div className="h-20 lg:h-24 bg-canvas border border-border rounded-sm overflow-hidden flex items-center justify-center p-1">
              <img src={heatmapUrl} alt="Forensic Heatmap" className="max-h-full max-w-full object-contain" />
            </div>
            <div className="text-[10.5px] font-semibold text-ink truncate">
              02 Tamper Heatmap
            </div>
            <div className="text-[9.5px] text-ink-secondary font-mono-code">
              MULTI-SIGNAL
            </div>
          </div>
        )}
      </div>

      {/* CENTER PANE: Document Viewer at Full Size */}
      <div className="flex-1 min-w-0">
        <DocumentViewer
          rawDocumentUrl={rawDocumentUrl}
          tampering={tampering}
          documentType={documentType}
          documentNumber={documentNumber}
          dimensions={dimensions}
        />
      </div>

      {/* RIGHT PANE: Technical Diagnostic Readout Panel */}
      <div className="w-full lg:w-72 shrink-0 flex flex-col gap-3">
        <div className="flex items-center justify-between pb-2 border-b border-border">
          <div className="flex items-center gap-1.5">
            <Layers className="w-4 h-4 text-accent" />
            <h4 className="text-xs font-semibold uppercase tracking-[0.04em] text-ink">
              Signal Diagnostics
            </h4>
          </div>
          <StatusBadge
            status={overallScore >= 50 ? 'TAMPERED' : 'CLEAN'}
            type={overallScore >= 50 ? 'danger' : 'success'}
            size="compact"
          />
        </div>

        {/* Overall Forensic Score Readout */}
        <div className="bg-surface-alt border border-border rounded-sm p-3 flex items-baseline justify-between">
          <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-secondary">
            Tampering Score
          </span>
          <div className="flex items-baseline gap-1">
            <span className={`font-mono-code text-lg font-bold tabular-nums ${overallScore >= 50 ? 'text-danger' : 'text-success'}`}>
              {overallScore}
            </span>
            <span className="text-[11px] font-mono-code text-ink-secondary">/ 100</span>
          </div>
        </div>

        {/* 4 Signals Diagnostic List */}
        <div className="flex flex-col gap-2">
          {signals.map((sig) => {
            const isAnomaly = sig.score >= sig.threshold;
            return (
              <div
                key={sig.name}
                className={`p-2.5 rounded-sm border text-xs flex flex-col gap-1 ${
                  isAnomaly ? 'bg-danger-subtle border-[#FECACA]' : 'bg-surface-alt border-border'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold">
                    {isAnomaly ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-danger shrink-0" />
                    ) : (
                      <Check className="w-3.5 h-3.5 text-success stroke-[2.5] shrink-0" />
                    )}
                    <span className={isAnomaly ? 'text-danger' : 'text-ink'}>{sig.name}</span>
                  </div>
                  <span className={`font-mono-code font-bold tabular-nums ${isAnomaly ? 'text-danger' : 'text-success'}`}>
                    {sig.score}/100
                  </span>
                </div>

                <p className="text-[11px] text-ink-secondary leading-tight">
                  {sig.description}
                </p>

                <div className="text-[10.5px] font-medium pt-1 border-t border-border/50 text-ink">
                  Result: {sig.detection}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
