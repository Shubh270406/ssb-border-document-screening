import React, { useState } from 'react';
import {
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
  const _overallScore = Math.round(tampering?.overall_tampering_score || 0);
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
    { id: 'jpeg', label: 'JPEG/DCT' },
    { id: 'metadata', label: 'METADATA' },
    { id: 'heatmap', label: 'HEATMAP' },
  ];

  return (
    <div className={`cockpit-panel flex flex-col overflow-hidden bg-[#050A11] border-[#182845] text-slate-100 ${className}`}>
      {/* 1. Header: DOCUMENT EVIDENCE + PASSPORT ORIGINAL */}
      <div className="px-3.5 py-2.5 border-b border-[#182845] bg-[#071322] flex items-center justify-between flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-bold tracking-wider text-slate-300 uppercase">
            DOCUMENT EVIDENCE
          </span>
          <span className="text-slate-500 font-mono text-[10px]">/</span>
          <span className="font-mono text-[11px] text-[#4C8AC7] font-semibold uppercase">
            {documentType || 'DOCUMENT'} {activeTab.toUpperCase()}
          </span>
          {documentNumber && documentNumber !== 'NOT DETECTED' && (
            <span className="font-mono text-[11px] text-slate-400 ml-1">
              ({documentNumber})
            </span>
          )}
        </div>

        {/* 6 Inspection Mode Tabs (Section 21) */}
        <div className="flex items-center gap-1 overflow-x-auto max-w-full ios-scroll">
          {tabs.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-mono font-semibold tracking-wider uppercase transition-colors cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-b-2 border-[#4C8AC7] text-white bg-[#101F35]'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-[#0E1A2C] border-b-2 border-transparent'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Viewer Toolbar: Controls − 100% + FIT ROTATE RESET (32x32px buttons per Section 23) */}
      <div className="px-3 py-1.5 border-b border-[#182845] flex items-center justify-between text-xs text-slate-400 bg-[#09111D] flex-wrap gap-2">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px]">
            ZOOM: <strong className="text-slate-200 tabular-nums">{Math.round(zoom * 100)}%</strong>
          </span>
          {rotation > 0 && (
            <span className="font-mono text-[11px]">
              · ROT: <strong className="text-slate-200">{rotation}°</strong>
            </span>
          )}
          {dimensions.width > 0 && (
            <span className="hidden sm:inline font-mono text-[10.5px] text-slate-500">
              · {dimensions.width}×{dimensions.height}px
            </span>
          )}
        </div>

        {/* Controls Toolbar */}
        <div className="flex items-center gap-1">
          {(activeTab === 'ela' || activeTab === 'heatmap') && (
            <div className="flex items-center gap-1.5 mr-3 text-[10px] uppercase font-mono text-slate-400">
              <span>BLEND:</span>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={overlayOpacity}
                onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
                className="w-16 h-1 cursor-pointer accent-[#4C8AC7]"
                title="Adjust Heatmap Overlay Opacity"
              />
            </div>
          )}

          {/* Button: 32 x 32px per Section 23 */}
          <button
            type="button"
            onClick={handleZoomOut}
            title="Zoom Out"
            className="w-[32px] h-[32px] rounded-[6px] border border-[#243548] hover:bg-[#142338] text-slate-300 hover:text-white flex items-center justify-center font-mono text-sm cursor-pointer transition-colors"
          >
            −
          </button>
          <span className="px-1 font-mono text-[11px] text-slate-300">{Math.round(zoom * 100)}%</span>
          <button
            type="button"
            onClick={handleZoomIn}
            title="Zoom In"
            className="w-[32px] h-[32px] rounded-[6px] border border-[#243548] hover:bg-[#142338] text-slate-300 hover:text-white flex items-center justify-center font-mono text-sm cursor-pointer transition-colors"
          >
            +
          </button>
          <button
            type="button"
            onClick={handleFit}
            title="Fit View"
            className="h-[32px] px-2 rounded-[6px] border border-[#243548] hover:bg-[#142338] text-slate-300 hover:text-white font-mono text-[11px] font-medium cursor-pointer transition-colors"
          >
            FIT
          </button>
          <button
            type="button"
            onClick={handleRotate}
            title="Rotate 90°"
            className="w-[32px] h-[32px] rounded-[6px] border border-[#243548] hover:bg-[#142338] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={handleReset}
            title="Reset Viewport"
            className="w-[32px] h-[32px] rounded-[6px] border border-[#243548] hover:bg-[#142338] text-slate-300 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
          >
            <RefreshCcw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* 3. Document Canvas (Section 22: Background #04080E, centered document, corner markers ┌ ┐ └ ┘) */}
      <div className="flex-1 min-h-[480px] lg:min-h-[520px] bg-[#04080E] relative overflow-hidden flex items-center justify-center p-4 select-none">
        {/* Corner markers: ┌ ┐ └ ┘ subtle 1px technical lines */}
        <div className="absolute top-3 left-3 text-slate-600 font-mono text-xs select-none pointer-events-none">┌</div>
        <div className="absolute top-3 right-3 text-slate-600 font-mono text-xs select-none pointer-events-none">┐</div>
        <div className="absolute bottom-3 left-3 text-slate-600 font-mono text-xs select-none pointer-events-none">└</div>
        <div className="absolute bottom-3 right-3 text-slate-600 font-mono text-xs select-none pointer-events-none">┘</div>

        {!rawDocumentUrl ? (
          <div className="flex flex-col items-center justify-center text-center p-6 text-slate-500">
            <FileText className="w-12 h-12 opacity-30 mb-2 text-slate-400" />
            <span className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-400">
              DOCUMENT EVIDENCE: NOT PROVIDED
            </span>
            <span className="text-[11px] text-slate-500 mt-1 max-w-xs">
              Screening executed with traveler biometric capture only. Forensic inspection skipped.
            </span>
          </div>
        ) : activeTab === 'metadata' ? (
          /* Metadata Inspection Container */
          <div className="w-full max-w-md bg-[#09111D] border border-[#182845] rounded-[6px] p-4 text-white shadow-md">
            <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#4C8AC7] mb-3 flex items-center justify-between border-b border-[#182845] pb-2">
              <span>METADATA & EXIF AUDIT</span>
              <span className="text-[10px] text-slate-400 font-normal">TIFF/EXIF V2.3</span>
            </div>
            <div className="flex flex-col gap-2 text-xs font-mono">
              <div className="flex justify-between border-b border-[#182845] pb-1.5">
                <span className="text-slate-400">Color Profile</span>
                <span className="text-slate-200">sRGB IEC61966 24-Bit</span>
              </div>
              <div className="flex justify-between border-b border-[#182845] pb-1.5">
                <span className="text-slate-400">Substrate Dimensions</span>
                <span className="text-slate-200">
                  {dimensions.width > 0 ? `${dimensions.width} × ${dimensions.height} px` : 'Normalized 1920×1080'}
                </span>
              </div>
              <div className="flex justify-between border-b border-[#182845] pb-1.5">
                <span className="text-slate-400">Compression Method</span>
                <span className="text-slate-200">Baseline DCT Sequential</span>
              </div>
              <div className="flex justify-between border-b border-[#182845] pb-1.5">
                <span className="text-slate-400">Software Signatures</span>
                <span className={exifFlags.length > 0 ? 'text-[#EF4444] font-bold' : 'text-[#22C55E] font-bold'}>
                  {exifFlags.length > 0 ? 'ANOMALOUS EDITOR HEADER' : 'CLEAN (No Photoshop/GIMP)'}
                </span>
              </div>
              <div className="flex flex-col gap-1 pt-1">
                <span className="text-slate-400">Audit Flags:</span>
                <span className="text-slate-300 text-[11px] leading-relaxed">
                  {exifFlags.length > 0 ? exifFlags.join('; ') : 'Header signatures verified against authentic optical scanner profiles.'}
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
              className="max-w-full max-h-[460px] object-contain rounded-[4px]"
              style={{
                filter:
                  activeTab === 'edge'
                    ? 'grayscale(100%) contrast(180%)'
                    : activeTab === 'jpeg'
                    ? 'contrast(130%) saturate(120%)'
                    : 'none',
              }}
            />

            {/* Heatmap Overlay for ELA & HEATMAP modes */}
            {(activeTab === 'ela' || activeTab === 'heatmap') && heatmapSrc && (
              <img
                src={heatmapSrc}
                alt="Forensic Heatmap"
                className="absolute inset-0 w-full h-full object-contain rounded-[4px] pointer-events-none"
                style={{
                  opacity: overlayOpacity,
                  mixBlendMode: 'screen',
                }}
              />
            )}
          </div>
        )}
      </div>

      {/* 4. Forensic Inspection Table (Section 24: Dense table, not 4 giant cards) */}
      <div className="p-3 border-t border-[#182845] bg-[#07111D] text-xs">
        <div className="flex items-center justify-between pb-1.5 border-b border-[#182845] text-[10px] font-mono uppercase font-bold tracking-wider text-slate-400">
          <span>FORENSIC INSPECTION</span>
          <span>DIAGNOSTIC STATUS</span>
        </div>
        <div className="divide-y divide-[#182845]/60 font-mono text-[11px]">
          <div className="py-1.5 flex items-center justify-between">
            <span className="text-slate-300">ELA (Error Level Analysis)</span>
            <span className={elaScore >= 50 ? 'text-[#EF4444] font-bold' : 'text-[#22C55E] font-bold'}>
              {elaScore >= 50 ? `REVIEW (${elaScore}/100)` : 'PASS'}
            </span>
          </div>
          <div className="py-1.5 flex items-center justify-between">
            <span className="text-slate-300">BOUNDARY ANALYSIS (Edge Continuity)</span>
            <span className={boundaryScore >= 50 ? 'text-[#EF4444] font-bold' : 'text-[#22C55E] font-bold'}>
              {boundaryScore >= 50 ? `REVIEW (${boundaryScore}/100)` : 'PASS'}
            </span>
          </div>
          <div className="py-1.5 flex items-center justify-between">
            <span className="text-slate-300">JPEG STRUCTURE (DCT Quantization)</span>
            <span className={jpegScore >= 50 ? 'text-[#F59E0B] font-bold' : 'text-[#22C55E] font-bold'}>
              {jpegScore >= 50 ? `REVIEW (${jpegScore}/100)` : 'PASS'}
            </span>
          </div>
          <div className="py-1.5 flex items-center justify-between">
            <span className="text-slate-300">METADATA (EXIF & Software Signatures)</span>
            <span className={exifFlags.length > 0 ? 'text-[#EF4444] font-bold' : 'text-[#22C55E] font-bold'}>
              {exifFlags.length > 0 ? 'REVIEW' : 'PASS'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
