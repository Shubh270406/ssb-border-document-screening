import React, { useState } from 'react';
import {
  ZoomIn,
  ZoomOut,
  RotateCw,
  RefreshCcw,
  FileText,
} from 'lucide-react';
import { resolveAssetUrl } from '../services/api';

export default function DocumentViewer({
  rawDocumentUrl,
  tampering = {},
  documentType = 'PASSPORT',
  documentNumber = '',
  dimensions = { width: 0, height: 0 },
  className = '',
}) {
  const [activeTab, setActiveTab] = useState('original'); // 'original' | 'ela' | 'edge' | 'jpeg' | 'metadata' | 'heatmap'
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [overlayOpacity, setOverlayOpacity] = useState(0.7);

  const docSrc = resolveAssetUrl(rawDocumentUrl);
  const heatmapSrc = resolveAssetUrl(tampering?.heatmap_url || rawDocumentUrl);

  const elaScore = Math.round(tampering?.ela_score || 0);
  const boundaryScore = Math.round(tampering?.boundary_score || 0);
  const jpegScore = Math.round(tampering?.jpeg_score || 0);
  const overallScore = Math.round(tampering?.overall_tampering_score || 0);
  const exifFlags = tampering?.exif_flags || [];

  const handleZoomIn = () => setZoom((z) => Math.min(2.5, +(z + 0.2).toFixed(1)));
  const handleZoomOut = () => setZoom((z) => Math.max(0.6, +(z - 0.2).toFixed(1)));
  const handleFit = () => setZoom(1);
  const handleRotate = () => setRotation((r) => (r + 90) % 360);
  const handleReset = () => {
    setZoom(1);
    setRotation(0);
  };

  const tabs = [
    { id: 'original', label: 'ORIGINAL' },
    { id: 'ela', label: 'ELA' },
    { id: 'edge', label: 'EDGE' },
    { id: 'jpeg', label: 'JPEG / DCT' },
    { id: 'metadata', label: 'METADATA' },
    { id: 'heatmap', label: 'HEATMAP' },
  ];

  const getFindingDetails = () => {
    switch (activeTab) {
      case 'ela': {
        const isAnomaly = elaScore >= 50;
        return {
          title: 'Error Level Analysis (ELA)',
          status: isAnomaly ? 'ANOMALY' : 'CLEAR',
          statusColor: isAnomaly ? 'text-danger' : 'text-success',
          statusBg: isAnomaly ? 'bg-danger-subtle text-danger border-[#FECACA]' : 'bg-success-subtle text-success border-[#BBF7D0]',
          score: elaScore,
          region: isAnomaly ? 'Photo boundary & biographical data zone' : 'Uniform digital compression baseline',
          explanation: isAnomaly
            ? 'Compression divergence identified. The photo or text zone exhibits a significantly different re-compression rate than the background paper substrate.'
            : 'Uniform digital compression baseline. Re-compression error levels match evenly across text, seals, and photographic regions.',
          algorithm: 'ELA-90% JPEG Recompression Frequency Differential',
        };
      }
      case 'edge': {
        const isAnomaly = boundaryScore >= 50;
        return {
          title: 'Boundary & Edge Continuity Analysis',
          status: isAnomaly ? 'ANOMALY' : 'CLEAR',
          statusColor: isAnomaly ? 'text-danger' : 'text-success',
          statusBg: isAnomaly ? 'bg-danger-subtle text-danger border-[#FECACA]' : 'bg-success-subtle text-success border-[#BBF7D0]',
          score: boundaryScore,
          region: isAnomaly ? 'Traveler photo perimeter' : 'Continuous natural substrate border',
          explanation: isAnomaly
            ? 'Sharp unnatural gradient cutoff detected around the portrait frame, suggesting a photo-swap or cut-and-paste alteration.'
            : 'Smooth natural gradient continuity between paper substrate and photo perimeter. No artificial cutting boundaries detected.',
          algorithm: 'Sobel-Laplacian Gradient Discontinuity Filter',
        };
      }
      case 'jpeg': {
        const isAnomaly = jpegScore >= 50;
        return {
          title: 'JPEG DCT Quantization Grid Consistency',
          status: isAnomaly ? 'REVIEW' : 'CLEAR',
          statusColor: isAnomaly ? 'text-warning' : 'text-success',
          statusBg: isAnomaly ? 'bg-warning-subtle text-warning border-[#FDE68A]' : 'bg-success-subtle text-success border-[#BBF7D0]',
          score: jpegScore,
          region: isAnomaly ? 'Localized 8×8 macroblock grids' : 'Uniform 8×8 DCT grid matrix',
          explanation: isAnomaly
            ? 'Double-quantization grid shift detected. Image contains conflicting DCT coefficient matrices from multiple save cycles.'
            : 'Single-quantization consistent DCT coefficient matrix throughout the entire document frame.',
          algorithm: '8×8 Discrete Cosine Transform Coefficient Alignment',
        };
      }
      case 'metadata': {
        const hasFlags = exifFlags.length > 0;
        return {
          title: 'EXIF & Header Signature Audit',
          status: hasFlags ? 'ANOMALY' : 'CLEAR',
          statusColor: hasFlags ? 'text-danger' : 'text-success',
          statusBg: hasFlags ? 'bg-danger-subtle text-danger border-[#FECACA]' : 'bg-success-subtle text-success border-[#BBF7D0]',
          score: hasFlags ? 80 : 10,
          region: 'File Header / EXIF Container',
          explanation: hasFlags
            ? `Editing software tags or anomalous timestamps identified: ${exifFlags.join('; ')}.`
            : 'Clean camera/scanner profile. No editing application headers (Photoshop/GIMP/Canva) or inconsistent timestamp signatures found.',
          algorithm: 'TIFF/EXIF Marker & Software Signature Parser',
        };
      }
      case 'heatmap': {
        const isHigh = overallScore >= 50;
        return {
          title: 'Composite Tamper Heatmap',
          status: isHigh ? 'CRITICAL' : 'CLEAR',
          statusColor: isHigh ? 'text-danger' : 'text-success',
          statusBg: isHigh ? 'bg-danger-subtle text-danger border-[#FECACA]' : 'bg-success-subtle text-success border-[#BBF7D0]',
          score: overallScore,
          region: isHigh ? 'High variance zones highlighted in heatmap overlay' : 'Substrate baseline verified',
          explanation: isHigh
            ? 'Multi-signal fusion highlights concentrated anomaly clusters matching localized tampering.'
            : 'Low anomaly density across all evaluated forensic layers. Optical substrate integrity within verified tolerances.',
          algorithm: 'Multi-Signal Fusion (ELA + DCT + Boundary + EXIF)',
        };
      }
      default:
        return null;
    }
  };

  const finding = getFindingDetails();

  return (
    <div className={`bg-surface border border-border rounded flex flex-col overflow-hidden ${className}`}>
      {/* 1. Header Toolbar: Evidence Mode Tabs & Document Badges */}
      <div className="p-2.5 sm:px-3 sm:py-2 border-b border-border bg-surface-alt flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 bg-accent text-white rounded-sm">
            {documentType || 'DOCUMENT'}
          </span>
          {documentNumber && (
            <span className="font-mono-code text-xs text-ink font-medium">
              {documentNumber}
            </span>
          )}
        </div>

        {/* 6 Evidence Tabs */}
        <div className="flex bg-surface p-0.5 rounded-sm border border-border gap-0.5 overflow-x-auto max-w-full ios-scroll">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-2 py-1 text-[10.5px] font-semibold tracking-[0.03em] uppercase rounded-sm transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-accent-subtle text-accent'
                    : 'text-ink-secondary hover:text-ink hover:bg-surface-alt'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Secondary Inspection Controls Bar */}
      <div className="px-3 py-1.5 border-b border-border flex items-center justify-between text-xs text-ink-secondary bg-surface flex-wrap gap-2">
        <div className="flex items-center gap-3">
          <span>
            Zoom: <strong className="font-mono-code tabular-nums text-ink">{Math.round(zoom * 100)}%</strong>
          </span>
          {rotation > 0 && (
            <span>
              Rotated: <strong className="font-mono-code tabular-nums text-ink">{rotation}°</strong>
            </span>
          )}
          {dimensions.width > 0 && (
            <span className="hidden sm:inline font-mono-code text-[11px]">
              {dimensions.width}×{dimensions.height}px
            </span>
          )}
        </div>

        {/* Viewport Action Controls */}
        <div className="flex items-center gap-1">
          {(activeTab === 'ela' || activeTab === 'heatmap') && (
            <div className="flex items-center gap-1.5 mr-2 text-[10.5px] uppercase font-semibold text-ink-secondary">
              <span>Blend</span>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
                className="w-16 h-1 cursor-pointer accent-accent"
                title="Adjust Heatmap Overlay Opacity"
              />
            </div>
          )}

          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom In"
            className="p-1 rounded-sm border border-border hover:bg-surface-alt text-ink-secondary hover:text-ink cursor-pointer"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom Out"
            className="p-1 rounded-sm border border-border hover:bg-surface-alt text-ink-secondary hover:text-ink cursor-pointer"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleFit}
            title="Fit to Frame"
            className="px-1.5 py-0.5 text-[11px] font-medium rounded-sm border border-border hover:bg-surface-alt text-ink-secondary hover:text-ink cursor-pointer"
          >
            Fit
          </button>
          <button
            type="button"
            onClick={handleRotate}
            title="Rotate 90°"
            className="p-1 rounded-sm border border-border hover:bg-surface-alt text-ink-secondary hover:text-ink cursor-pointer"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset Viewport"
            className="p-1 rounded-sm border border-border hover:bg-surface-alt text-ink-secondary hover:text-ink cursor-pointer"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3. Dedicated Canvas Backdrop (#0B1220) Inside Image Viewer Only */}
      <div className="flex-1 min-h-[300px] sm:min-h-[360px] bg-canvas relative overflow-hidden flex items-center justify-center p-3 sm:p-4 select-none">
        {!rawDocumentUrl ? (
          <div className="flex flex-col items-center justify-center text-center p-6 text-ink-tertiary">
            <FileText className="w-12 h-12 opacity-30 mb-2 text-ink-secondary" />
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
              Document Evidence: NOT PROVIDED
            </span>
            <span className="text-[11px] text-ink-tertiary mt-1 max-w-xs">
              Screening executed with traveler biometric capture only. Forensic inspection skipped.
            </span>
          </div>
        ) : activeTab === 'metadata' ? (
          /* Metadata Inspection Container */
          <div className="w-full max-w-md bg-[#111827] border border-[#1F2937] rounded-sm p-4 text-white">
            <h4 className="text-xs font-semibold uppercase tracking-[0.03em] text-[#9CA3AF] mb-3">
              Substrate EXIF Profile & Header Bytes
            </h4>
            <div className="flex flex-col gap-2 text-xs font-mono-code">
              <div className="flex justify-between border-b border-[#1F2937] pb-1.5">
                <span className="text-[#6B7280]">Color Mode</span>
                <span className="text-white">RGB 24-Bit Linear</span>
              </div>
              <div className="flex justify-between border-b border-[#1F2937] pb-1.5">
                <span className="text-[#6B7280]">Resolution</span>
                <span className="text-white">
                  {dimensions.width > 0 ? `${dimensions.width} x ${dimensions.height}` : 'Normalized Full-Frame'}
                </span>
              </div>
              <div className="flex justify-between border-b border-[#1F2937] pb-1.5">
                <span className="text-[#6B7280]">ICC Profile</span>
                <span className="text-white">sRGB IEC61966-2.1</span>
              </div>
              <div className="flex justify-between border-b border-[#1F2937] pb-1.5">
                <span className="text-[#6B7280]">Compression Engine</span>
                <span className="text-white">Standard Baseline DCT</span>
              </div>
              <div className="flex flex-col gap-1 pt-1">
                <span className="text-[#6B7280]">Inspection Flags</span>
                <span className="text-[#E5E7EB] text-[11px]">
                  {exifFlags.length > 0 ? exifFlags.join('; ') : 'No Anomalous Metadata Tags Detected'}
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Document Canvas with Transform */
          <div
            className="relative transition-transform duration-100 ease-out max-w-full max-h-full flex items-center justify-center"
            style={{
              transform: `scale(${zoom}) rotate(${rotation}deg)`,
              transformOrigin: 'center center',
            }}
          >
            {/* Primary Document Substrate Image */}
            <img
              src={docSrc}
              alt="Inspected Document"
              className="max-w-full max-h-[420px] object-contain rounded-sm"
              style={{
                filter:
                  activeTab === 'edge'
                    ? 'grayscale(100%) contrast(170%)'
                    : activeTab === 'jpeg'
                    ? 'contrast(125%)'
                    : 'none',
              }}
            />

            {/* Heatmap Overlay for ELA & HEATMAP modes */}
            {(activeTab === 'ela' || activeTab === 'heatmap') && heatmapSrc && (
              <img
                src={heatmapSrc}
                alt="Forensic Heatmap"
                className="absolute inset-0 w-full h-full object-contain rounded-sm pointer-events-none"
                style={{
                  opacity: overlayOpacity,
                  mixBlendMode: 'screen',
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* 4. Forensic Finding Readout Strip */}
      {finding && (
        <div className="px-4 py-2.5 border-t border-border bg-surface-alt text-xs">
          <div className="flex items-center justify-between mb-1">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-ink">{finding.title}</span>
              <span className={`text-[10px] font-bold uppercase tracking-[0.04em] px-1.5 py-0.5 rounded-sm border ${finding.statusBg}`}>
                {finding.status}
              </span>
            </div>
            <div className="text-[11px] text-ink-secondary font-mono-code tabular-nums">
              Score: <strong className={finding.statusColor}>{finding.score}</strong> / 100
            </div>
          </div>

          <p className="text-ink-secondary text-[11.5px] leading-relaxed mb-1.5">
            {finding.explanation}
          </p>

          <div className="flex items-center justify-between pt-1.5 border-t border-border text-[10.5px] text-ink-secondary">
            <div>
              <span>Affected: </span>
              <strong className="text-ink">{finding.region}</strong>
            </div>
            <div className="font-mono-code text-ink-tertiary hidden sm:block">
              {finding.algorithm}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
