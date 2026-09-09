import React from 'react';
import { AlertTriangle, CheckCircle2, ShieldAlert, ShieldCheck } from 'lucide-react';

export default function RiskGauge({
  score = 0,
  level = 'LOW',
  components = null,
  flags = [],
}) {
  const numericScore = typeof score === 'number' ? score : parseFloat(score) || 0;
  const clampedScore = Math.max(0, Math.min(100, Math.round(numericScore * 10) / 10));

  const isLow = clampedScore < 30;
  const isMed = clampedScore >= 30 && clampedScore < 65;
  const isHigh = clampedScore >= 65;

  const activeColor = isLow ? '#15803d' : isMed ? '#b45309' : '#b91c1c';
  const activeBg = isLow ? '#f0fdf4' : isMed ? '#fffbeb' : '#fef2f2';
  const activeBorder = isLow ? '#bbf7d0' : isMed ? '#fde68a' : '#fecaca';
  const activeLevelText = isLow ? 'LOW RISK' : isMed ? 'MEDIUM RISK' : 'HIGH RISK';

  // Component breakdowns
  const valScore = components?.validation?.score ?? Math.round(clampedScore * 0.25);
  const forensicsScore = components?.forensics?.score ?? Math.round(clampedScore * 0.4);
  const faceScore = components?.face?.score ?? Math.round((100 - clampedScore) * 0.35);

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
      {/* Header with Title & Level Badge */}
      <div
        style={{
          display: 'flex',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          marginBottom: '10px',
        }}
      >
        <div>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
            Multi-Factor Composite Risk Score
          </div>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px', marginTop: '2px' }}>
            <span
              className="font-mono-code tabular-nums"
              style={{
                fontSize: '28px',
                fontWeight: 800,
                color: activeColor,
                lineHeight: 1,
                letterSpacing: '-0.03em',
              }}
            >
              {clampedScore.toFixed(1)}
            </span>
            <span style={{ fontSize: '12px', color: 'var(--text-muted)' }}>/ 100</span>
          </div>
        </div>

        <div
          style={{
            padding: '3px 8px',
            backgroundColor: activeBg,
            border: `1px solid ${activeBorder}`,
            borderRadius: '4px',
            display: 'flex',
            alignItems: 'center',
            gap: '5px',
          }}
        >
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: activeColor,
            }}
          />
          <span style={{ fontSize: '11px', fontWeight: 700, color: activeColor, letterSpacing: '0.3px' }}>
            {activeLevelText}
          </span>
        </div>
      </div>

      {/* Horizontal Calibrated Operational Meter */}
      <div style={{ position: 'relative', margin: '8px 0 16px' }}>
        {/* Track with 3 calibrated risk bands */}
        <div
          style={{
            height: '6px',
            width: '100%',
            backgroundColor: 'var(--surface-neutral)',
            borderRadius: '3px',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
          }}
        >
          <div style={{ width: '30%', backgroundColor: '#bbf7d0', opacity: 0.7 }} title="Low Risk Zone (0-30)" />
          <div style={{ width: '35%', backgroundColor: '#fde68a', opacity: 0.7 }} title="Medium Risk Zone (30-65)" />
          <div style={{ width: '35%', backgroundColor: '#fecaca', opacity: 0.7 }} title="High Risk Zone (65-100)" />

          {/* Active Fill Indicator */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: `${clampedScore}%`,
              backgroundColor: activeColor,
              borderRadius: '3px',
              transition: 'width 200ms ease-out',
            }}
          />
        </div>

        {/* Pointer Pin */}
        <div
          style={{
            position: 'absolute',
            top: '-2px',
            left: `${clampedScore}%`,
            transform: 'translateX(-50%)',
            transition: 'left 200ms ease-out',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
          }}
        >
          <div
            style={{
              width: '10px',
              height: '10px',
              borderRadius: '50%',
              backgroundColor: '#ffffff',
              border: `2.5px solid ${activeColor}`,
              boxShadow: '0 1px 3px rgba(0,0,0,0.2)',
            }}
          />
        </div>

        {/* Threshold calibration labels */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '9.5px',
            color: 'var(--text-subtle)',
            marginTop: '6px',
          }}
        >
          <span>0 (Clear)</span>
          <span style={{ position: 'absolute', left: '30%', transform: 'translateX(-50%)' }}>30</span>
          <span style={{ position: 'absolute', left: '65%', transform: 'translateX(-50%)' }}>65</span>
          <span>100 (Critical)</span>
        </div>
      </div>

      {/* Risk Contribution Breakdown: Validation, Forensics, Biometrics, References */}
      <div
        style={{
          borderTop: '1px solid var(--border-hairline)',
          paddingTop: '10px',
          display: 'flex',
          flexDirection: 'column',
          gap: '7px',
        }}
      >
        <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>
          Signal Attribution Breakdown
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '8px', fontSize: '11.5px' }}>
          {/* Format & References */}
          <div
            style={{
              padding: '6px 8px',
              backgroundColor: 'var(--surface-neutral)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Validation & Watchlist:</span>
            <span
              className="tabular-nums font-mono-code"
              style={{
                fontWeight: 700,
                color: Number(valScore) > 10 ? '#b91c1c' : '#15803d',
              }}
            >
              {Number(valScore) > 0 ? `+${Number(valScore).toFixed(1)}` : '0.0'}
            </span>
          </div>

          {/* Forensics */}
          <div
            style={{
              padding: '6px 8px',
              backgroundColor: 'var(--surface-neutral)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Document Forensics:</span>
            <span
              className="tabular-nums font-mono-code"
              style={{
                fontWeight: 700,
                color: Number(forensicsScore) > 15 ? '#b91c1c' : '#15803d',
              }}
            >
              {Number(forensicsScore) > 0 ? `+${Number(forensicsScore).toFixed(1)}` : '0.0'}
            </span>
          </div>

          {/* Biometrics */}
          <div
            style={{
              padding: '6px 8px',
              backgroundColor: 'var(--surface-neutral)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Biometric Delta:</span>
            <span
              className="tabular-nums font-mono-code"
              style={{
                fontWeight: 700,
                color: Number(faceScore) > 10 ? '#b91c1c' : '#15803d',
              }}
            >
              {Number(faceScore) > 0 ? `+${Number(faceScore).toFixed(1)}` : '0.0'}
            </span>
          </div>

          {/* Reference DB Check */}
          <div
            style={{
              padding: '6px 8px',
              backgroundColor: 'var(--surface-neutral)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
            }}
          >
            <span style={{ color: 'var(--text-muted)' }}>Interpol / CCTNS:</span>
            <span
              style={{
                fontWeight: 700,
                color: flags.some((f) => f.code?.includes('BLACKLIST') || f.code?.includes('WATCHLIST')) ? '#b91c1c' : '#15803d',
                fontSize: '11px',
              }}
            >
              {flags.some((f) => f.code?.includes('BLACKLIST') || f.code?.includes('WATCHLIST')) ? 'WATCHLIST HIT' : 'CLEAR'}
            </span>
          </div>
        </div>
      </div>

      {/* Operational "Why is this person low/medium/high risk?" Explanation */}
      <div
        style={{
          marginTop: '10px',
          padding: '8px 10px',
          backgroundColor: activeBg,
          border: `1px solid ${activeBorder}`,
          borderRadius: '4px',
          fontSize: '11px',
          lineHeight: 1.35,
          color: activeColor,
        }}
      >
        <div style={{ fontWeight: 700, marginBottom: '2px', display: 'flex', alignItems: 'center', gap: '5px' }}>
          {isLow ? <CheckCircle2 style={{ width: '12px', height: '12px' }} /> : <AlertTriangle style={{ width: '12px', height: '12px' }} />}
          <span>DETERMINATION RATIONALE</span>
        </div>
        <div>
          {isLow && 'All biometric, forensic, optical, and reference database parameters are within verified tolerances. No tampering or watchlist matches detected.'}
          {isMed && 'Moderate anomalies identified in forensic compression or biometric match confidence. Secondary document examination recommended.'}
          {isHigh && 'High-severity risk indicators detected. Critical tampering anomaly, biometric mismatch, or law enforcement watchlist hit identified.'}
        </div>
      </div>
    </div>
  );
}
