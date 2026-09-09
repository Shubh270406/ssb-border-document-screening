import React, { useState } from 'react';
import { resolveAssetUrl } from '../services/api';
import { Layers, AlertTriangle, CheckCircle2 } from 'lucide-react';

export default function ForensicsViewer({
  rawDocumentUrl,
  tampering = {},
}) {
  const [activeTab, setActiveTab] = useState('original');
  const [overlayOpacity, setOverlayOpacity] = useState(0.65);

  const elaScore = Math.round(tampering.ela_score || 0);
  const boundaryScore = Math.round(tampering.boundary_score || 0);
  const jpegScore = Math.round(tampering.jpeg_score || 0);
  const overallScore = Math.round(tampering.overall_tampering_score || 0);
  const exifFlags = tampering.exif_flags || [];

  const originalUrl = resolveAssetUrl(rawDocumentUrl);
  const heatmapUrl = resolveAssetUrl(tampering.heatmap_url || rawDocumentUrl);

  const tabs = [
    { id: 'original', label: 'Original Scanned' },
    { id: 'ela', label: 'ELA Heatmap' },
    { id: 'overlay', label: 'Composite Overlay' },
    { id: 'signals', label: 'Signal Diagnostics' },
  ];

  const signals = [
    {
      name: 'Error Level Analysis (ELA)',
      score: elaScore,
      threshold: 50,
      description: 'Variance in JPEG multi-pass re-compression rates across document zones.',
      detection: elaScore >= 50 ? 'Compression divergence identified around portrait/data fields' : 'Uniform recompression artifacts across visual canvas',
    },
    {
      name: 'Photo Boundary Discontinuity',
      score: boundaryScore,
      threshold: 50,
      description: 'Sobel-Laplacian edge gradient continuity around traveler portrait perimeter.',
      detection: boundaryScore >= 50 ? 'Sharp unnatural gradient cutoffs around photo perimeter' : 'Smooth natural boundary transition between paper substrate & photo',
    },
    {
      name: 'JPEG DCT Grid Consistency',
      score: jpegScore,
      threshold: 50,
      description: 'Alignment and frequency spectrum of 8×8 discrete cosine transform macroblocks.',
      detection: jpegScore >= 50 ? 'Double-quantization grid shift detected in image blocks' : 'Single-quantization consistent DCT coefficient matrix',
    },
    {
      name: 'EXIF / Metadata Signature',
      score: exifFlags.length > 0 ? 80 : 10,
      threshold: 50,
      description: 'Header tags, software signatures, camera hardware profiles, timestamp delta.',
      detection: exifFlags.length > 0 ? exifFlags.join('; ') : 'No editing software tags (Photoshop/GIMP) or metadata anomalies',
    },
  ];

  return (
    <div
      style={{
        backgroundColor: 'var(--surface-white)',
        border: '1px solid var(--border-hairline)',
        borderRadius: '6px',
        padding: '16px',
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Header & Mode Switcher */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '12px',
          borderBottom: '1px solid var(--border-hairline)',
          marginBottom: '14px',
          flexWrap: 'wrap',
          gap: '10px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Layers style={{ width: '15px', height: '15px', color: 'var(--navy-accent)' }} />
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
              Document Forensics & Tamper Analysis
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Optical forensics composite score: <span className="tabular-nums" style={{ fontWeight: 600, color: overallScore >= 50 ? '#991b1b' : '#166534' }}>{overallScore} / 100</span>
            </div>
          </div>
        </div>

        {/* Segmented Control */}
        <div
          style={{
            display: 'flex',
            backgroundColor: 'var(--surface-neutral)',
            padding: '2px',
            borderRadius: '5px',
            gap: '2px',
          }}
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              style={{
                padding: '4px 11px',
                fontSize: '11.5px',
                fontWeight: activeTab === tab.id ? 600 : 500,
                color: activeTab === tab.id ? 'var(--text-main)' : 'var(--text-muted)',
                backgroundColor: activeTab === tab.id ? 'var(--surface-white)' : 'transparent',
                border: 'none',
                borderRadius: '4px',
                cursor: 'pointer',
                boxShadow: activeTab === tab.id ? '0 1px 2px rgba(16,24,40,0.06)' : 'none',
                transition: 'all 120ms ease',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Main Content Area */}
      {activeTab === 'signals' ? (
        /* Signal Diagnostics Table */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {signals.map((sig) => {
            const isAnomaly = sig.score >= sig.threshold;
            return (
              <div
                key={sig.name}
                style={{
                  padding: '10px 14px',
                  backgroundColor: isAnomaly ? 'var(--status-red-bg)' : '#fbfcfd',
                  border: `1px solid ${isAnomaly ? 'var(--status-red-border)' : 'var(--border-hairline)'}`,
                  borderRadius: '4px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: '12px',
                }}
              >
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                    {isAnomaly ? (
                      <AlertTriangle style={{ width: '13px', height: '13px', color: '#991b1b' }} />
                    ) : (
                      <CheckCircle2 style={{ width: '13px', height: '13px', color: '#166534' }} />
                    )}
                    <span style={{ fontSize: '12px', fontWeight: 600, color: isAnomaly ? '#991b1b' : 'var(--text-main)' }}>
                      {sig.name}
                    </span>
                  </div>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '3px' }}>
                    {sig.description}
                  </div>
                  <div style={{ fontSize: '11px', fontWeight: 500, color: isAnomaly ? '#7f1d1d' : '#334155' }}>
                    Findings: {sig.detection}
                  </div>
                </div>

                <div style={{ textAlign: 'right', flexShrink: 0 }}>
                  <div className="tabular-nums" style={{ fontSize: '13px', fontWeight: 700, color: isAnomaly ? '#991b1b' : '#166534' }}>
                    {sig.score} / 100
                  </div>
                  <div style={{ fontSize: '10px', color: isAnomaly ? '#b91c1c' : '#15803d', fontWeight: 600 }}>
                    {isAnomaly ? 'ANOMALY DETECTED' : 'NORMAL'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Image Viewer Pane */
        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          <div
            style={{
              position: 'relative',
              backgroundColor: '#0f172a',
              borderRadius: '5px',
              minHeight: '260px',
              maxHeight: '340px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              overflow: 'hidden',
              border: '1px solid var(--border-hairline)',
              padding: '12px',
            }}
          >
            {activeTab === 'original' && (
              <img
                src={originalUrl}
                alt="Original Document"
                style={{ maxHeight: '310px', maxWidth: '100%', objectFit: 'contain', borderRadius: '3px' }}
              />
            )}

            {activeTab === 'ela' && (
              <img
                src={heatmapUrl}
                alt="ELA Tamper Heatmap"
                style={{ maxHeight: '310px', maxWidth: '100%', objectFit: 'contain', borderRadius: '3px' }}
              />
            )}

            {activeTab === 'overlay' && (
              <div style={{ position: 'relative', display: 'inline-block', maxHeight: '310px' }}>
                <img
                  src={originalUrl}
                  alt="Base Document"
                  style={{ maxHeight: '310px', maxWidth: '100%', objectFit: 'contain', borderRadius: '3px' }}
                />
                <img
                  src={heatmapUrl}
                  alt="Heatmap Overlay"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    borderRadius: '3px',
                    opacity: overlayOpacity,
                    mixBlendMode: 'screen',
                    pointerEvents: 'none',
                  }}
                />
              </div>
            )}
          </div>

          {/* Overlay controls or image metadata */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-muted)' }}>
            <div>
              {activeTab === 'original' && 'Standard optical capture for visual validation & OCR zone verification.'}
              {activeTab === 'ela' && 'Error Level Analysis reveals compression level variance in modified sections.'}
              {activeTab === 'overlay' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span>Blend Opacity:</span>
                  <input
                    type="range"
                    min="0.1"
                    max="0.9"
                    step="0.05"
                    value={overlayOpacity}
                    onChange={(e) => setOverlayOpacity(parseFloat(e.target.value))}
                    style={{ width: '100px', cursor: 'pointer' }}
                  />
                  <span className="tabular-nums font-mono-code">{Math.round(overlayOpacity * 100)}%</span>
                </div>
              )}
            </div>

            <span className="font-mono-code" style={{ fontSize: '10px' }}>
              RESOLUTION · STANDARDIZED
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
