import React from 'react';
import { resolveAssetUrl } from '../services/api';
import { ScanFace, Check, AlertTriangle, ShieldCheck, User, CheckCircle2 } from 'lucide-react';

export default function BiometricComparison({
  docPhotoUrl,
  livePhotoUrl,
  similarityScore = 0,
  livenessPassed = true,
  engine = 'OpenCV Spatial-Gradient 512-D Local Fallback',
  duplicateFlag = false,
  duplicateMatchedDoc = null,
  extractedName,
}) {
  const numericScore = typeof similarityScore === 'number' ? similarityScore : parseFloat(similarityScore) || 0;
  const isMatch = numericScore >= 70.0;
  const isReview = numericScore >= 50.0 && numericScore < 70.0;

  const matchColor = isMatch ? '#15803d' : isReview ? '#b45309' : '#b91c1c';
  const matchBg = isMatch ? '#f0fdf4' : isReview ? '#fffbeb' : '#fef2f2';
  const matchBorder = isMatch ? '#bbf7d0' : isReview ? '#fde68a' : '#fecaca';
  const matchStatusText = isMatch ? 'VERIFIED MATCH' : isReview ? 'BORDERLINE / REVIEW' : 'BIOMETRIC MISMATCH';

  const docSrc = resolveAssetUrl(docPhotoUrl || '/static/sample_documents/sample_passport_genuine.jpg');
  const liveSrc = resolveAssetUrl(livePhotoUrl || '/static/sample_documents/sample_traveler_match.jpg');

  return (
    <div
      style={{
        backgroundColor: 'var(--surface-white)',
        border: '1px solid var(--border-hairline)',
        borderRadius: '6px',
        padding: '14px 16px',
        fontFamily: 'var(--font-sans)',
      }}
    >
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '10px',
          borderBottom: '1px solid var(--border-hairline)',
          marginBottom: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ScanFace style={{ width: '15px', height: '15px', color: '#0f172a' }} />
          <div>
            <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#0f172a' }}>
              1:1 Biometric Facial Comparison Workspace
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Optical document portrait vs. live traveler acquisition
            </div>
          </div>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '6px',
            padding: '3px 8px',
            backgroundColor: matchBg,
            border: `1px solid ${matchBorder}`,
            borderRadius: '4px',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: matchColor,
            }}
          />
          <span className="tabular-nums font-mono-code" style={{ fontSize: '12px', fontWeight: 700, color: matchColor }}>
            {numericScore.toFixed(2)}%
          </span>
          <span style={{ fontSize: '10px', fontWeight: 700, color: matchColor, letterSpacing: '0.4px' }}>
            {matchStatusText}
          </span>
        </div>
      </div>

      {/* 3-Column Comparison Layout: Document Portrait (Left), Match Indicator (Center), Live Traveler (Right) */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr auto 1fr',
          alignItems: 'center',
          gap: '16px',
          marginBottom: '14px',
        }}
      >
        {/* LEFT: Document Portrait */}
        <div
          style={{
            backgroundColor: 'var(--surface-neutral)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '5px',
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              color: 'var(--text-muted)',
              marginBottom: '6px',
              textTransform: 'uppercase',
              letterSpacing: '0.4px',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>Document Portrait</span>
            <span style={{ color: '#0f172a' }}>Substrate Scan</span>
          </div>

          <div
            style={{
              height: '130px',
              backgroundColor: '#0f172a',
              borderRadius: '4px',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <img
              src={docSrc}
              alt="Document Portrait"
              style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
            />
          </div>

          <div
            style={{
              marginTop: '6px',
              fontSize: '10.5px',
              color: 'var(--text-muted)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            Bearer: <strong style={{ color: '#0f172a' }}>{extractedName || 'DECLARED BEARER'}</strong>
          </div>
        </div>

        {/* CENTER: Match Indicator Core */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '0 8px',
          }}
        >
          <div
            className="tabular-nums font-mono-code"
            style={{
              fontSize: '22px',
              fontWeight: 800,
              color: matchColor,
              lineHeight: 1,
              letterSpacing: '-0.03em',
            }}
          >
            {numericScore.toFixed(2)}%
          </div>

          <div
            style={{
              fontSize: '10.5px',
              fontWeight: 700,
              color: matchColor,
              letterSpacing: '0.5px',
              textTransform: 'uppercase',
              marginTop: '3px',
            }}
          >
            {isMatch ? 'MATCH' : 'DELTA'}
          </div>

          <div
            style={{
              width: '40px',
              height: '1px',
              backgroundColor: 'var(--border-hairline)',
              margin: '8px 0',
            }}
          />

          <div
            style={{
              fontSize: '9.5px',
              color: 'var(--text-muted)',
              textAlign: 'center',
            }}
          >
            Thresh: <strong>70.0%</strong>
          </div>
        </div>

        {/* RIGHT: Live Traveler Capture */}
        <div
          style={{
            backgroundColor: 'var(--surface-neutral)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '5px',
            padding: '8px',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          <div
            style={{
              fontSize: '10px',
              fontWeight: 700,
              color: 'var(--text-muted)',
              marginBottom: '6px',
              textTransform: 'uppercase',
              letterSpacing: '0.4px',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>Live Traveler Photo</span>
            <span style={{ color: livenessPassed ? '#15803d' : '#b45309' }}>
              {livenessPassed ? 'Liveness Confirmed' : 'Check Liveness'}
            </span>
          </div>

          <div
            style={{
              height: '130px',
              backgroundColor: '#0f172a',
              borderRadius: '4px',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <img
              src={liveSrc}
              alt="Live Traveler Photo"
              style={{ maxHeight: '100%', maxWidth: '100%', objectFit: 'contain' }}
            />
          </div>

          <div
            style={{
              marginTop: '6px',
              fontSize: '10.5px',
              color: 'var(--text-muted)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            Source: <strong style={{ color: '#0f172a' }}>Live Checkpoint Terminal</strong>
          </div>
        </div>
      </div>

      {/* Verification Checklist & Engine Readout */}
      <div
        style={{
          borderTop: '1px solid var(--border-hairline)',
          paddingTop: '10px',
          display: 'grid',
          gridTemplateColumns: 'repeat(4, 1fr)',
          gap: '8px',
          fontSize: '11px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CheckCircle2 style={{ width: '13px', height: '13px', color: '#15803d', flexShrink: 0 }} />
          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '9.5px' }}>Face Detection</span>
            <strong style={{ color: '#0f172a' }}>Verified</strong>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CheckCircle2 style={{ width: '13px', height: '13px', color: isMatch ? '#15803d' : '#b91c1c', flexShrink: 0 }} />
          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '9.5px' }}>Similarity</span>
            <strong style={{ color: matchColor }}>{numericScore.toFixed(2)}%</strong>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CheckCircle2 style={{ width: '13px', height: '13px', color: livenessPassed ? '#15803d' : '#b45309', flexShrink: 0 }} />
          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '9.5px' }}>Liveness</span>
            <strong style={{ color: livenessPassed ? '#15803d' : '#b45309' }}>
              {livenessPassed ? 'VERIFIED' : 'REVIEW'}
            </strong>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <CheckCircle2 style={{ width: '13px', height: '13px', color: !duplicateFlag ? '#15803d' : '#b91c1c', flexShrink: 0 }} />
          <div>
            <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '9.5px' }}>Duplicate Check</span>
            <strong style={{ color: !duplicateFlag ? '#15803d' : '#b91c1c' }}>
              {duplicateFlag ? 'DUPLICATE HIT' : 'CLEARED'}
            </strong>
          </div>
        </div>
      </div>

      {/* Duplicate warning banner if flagged */}
      {duplicateFlag && (
        <div
          style={{
            marginTop: '8px',
            padding: '6px 10px',
            backgroundColor: '#fef2f2',
            border: '1px solid #fecaca',
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            fontSize: '11px',
            color: '#b91c1c',
          }}
        >
          <AlertTriangle style={{ width: '13px', height: '13px', flexShrink: 0 }} />
          <span>
            <strong>DUPLICATE BIOMETRIC DETECTED:</strong> This face embedding matches existing traveler record in reference database ({duplicateMatchedDoc || 'Prior Record'}).
          </span>
        </div>
      )}

      {/* Engine Provenance */}
      <div
        style={{
          marginTop: '8px',
          paddingTop: '8px',
          borderTop: '1px solid var(--border-hairline)',
          fontSize: '10px',
          color: 'var(--text-muted)',
          display: 'flex',
          justifyContent: 'space-between',
        }}
      >
        <span>
          Biometric Method: <strong style={{ color: 'var(--text-body)' }}>{engine}</strong>
        </span>
        <span className="font-mono-code" style={{ color: 'var(--text-subtle)' }}>
          Spatial 512-D L2 Normalized
        </span>
      </div>
    </div>
  );
}
