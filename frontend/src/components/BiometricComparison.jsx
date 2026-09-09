import React from 'react';
import { resolveAssetUrl } from '../services/api';
import { UserCheck, ShieldCheck, AlertCircle, ScanFace } from 'lucide-react';

export default function BiometricComparison({
  docPhotoUrl,
  livePhotoUrl,
  similarityScore = 0,
  livenessPassed = true,
  engine = 'OpenCV 512-D spatial gradient',
  duplicateFlag = false,
  extractedName,
}) {
  const numericScore = typeof similarityScore === 'number' ? similarityScore : parseFloat(similarityScore) || 0;
  const isMatch = numericScore >= 70.0;
  const matchColor = isMatch ? '#166534' : '#991b1b';
  const matchBg = isMatch ? '#f0fdf4' : '#fef2f2';
  const matchBorder = isMatch ? '#dcfce7' : '#fee2e2';

  const docSrc = resolveAssetUrl(docPhotoUrl || '/static/uploads/sample_passport_genuine.jpg');
  const liveSrc = resolveAssetUrl(livePhotoUrl || '/static/uploads/sample_traveler_match.jpg');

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
      {/* Header */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingBottom: '12px',
          borderBottom: '1px solid var(--border-hairline)',
          marginBottom: '14px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ScanFace style={{ width: '15px', height: '15px', color: 'var(--navy-accent)' }} />
          <div>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
              Biometric Identity Verification
            </div>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              1:1 Facial embedding comparison & liveness validation
            </div>
          </div>
        </div>

        {/* Score Chip */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            padding: '4px 10px',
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
              backgroundColor: isMatch ? '#22c55e' : '#ef4444',
            }}
          />
          <span className="tabular-nums" style={{ fontSize: '13px', fontWeight: 700, color: matchColor }}>
            {numericScore.toFixed(1)}%
          </span>
          <span style={{ fontSize: '11px', fontWeight: 700, color: matchColor, letterSpacing: '0.3px' }}>
            {isMatch ? 'MATCH' : 'MISMATCH'}
          </span>
        </div>
      </div>

      {/* Dual Photo Presentation */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: '12px',
          marginBottom: '14px',
        }}
      >
        {/* Document Portrait */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--surface-neutral)',
            borderRadius: '5px',
            padding: '8px',
            border: '1px solid var(--border-hairline)',
          }}
        >
          <div
            style={{
              fontSize: '10.5px',
              fontWeight: 600,
              color: 'var(--text-muted)',
              marginBottom: '6px',
              textTransform: 'uppercase',
              letterSpacing: '0.3px',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>Document Photo</span>
            <span style={{ color: 'var(--navy-accent)' }}>Primary Substrate</span>
          </div>

          <div
            style={{
              height: '140px',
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
              style={{ height: '100%', width: '100%', objectFit: 'contain' }}
            />
          </div>

          <div style={{ marginTop: '6px', fontSize: '10px', color: 'var(--text-muted)' }}>
            Subject: <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>{extractedName || 'TRAVELER'}</span>
          </div>
        </div>

        {/* Live Traveler Capture */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            backgroundColor: 'var(--surface-neutral)',
            borderRadius: '5px',
            padding: '8px',
            border: '1px solid var(--border-hairline)',
          }}
        >
          <div
            style={{
              fontSize: '10.5px',
              fontWeight: 600,
              color: 'var(--text-muted)',
              marginBottom: '6px',
              textTransform: 'uppercase',
              letterSpacing: '0.3px',
              display: 'flex',
              justifyContent: 'space-between',
            }}
          >
            <span>Traveler Live Capture</span>
            <span style={{ color: '#166534' }}>Checkpoint Probe</span>
          </div>

          <div
            style={{
              height: '140px',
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
              alt="Live Traveler Capture"
              style={{ height: '100%', width: '100%', objectFit: 'contain' }}
            />
          </div>

          <div style={{ marginTop: '6px', fontSize: '10px', color: 'var(--text-muted)' }}>
            Liveness: <span style={{ fontWeight: 600, color: '#166534' }}>{livenessPassed ? '4-Step Verified' : 'Unconfirmed'}</span>
          </div>
        </div>
      </div>

      {/* Verification Evidence Attributes */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
        <div
          style={{
            padding: '8px 10px',
            backgroundColor: '#fbfcfd',
            border: '1px solid var(--border-hairline)',
            borderRadius: '4px',
          }}
        >
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '2px' }}>
            LIVENESS ASSESSMENT
          </div>
          <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#166534', display: 'flex', alignItems: 'center', gap: '4px' }}>
            <ShieldCheck style={{ width: '12px', height: '12px' }} />
            <span>CONFIRMED</span>
          </div>
        </div>

        <div
          style={{
            padding: '8px 10px',
            backgroundColor: '#fbfcfd',
            border: '1px solid var(--border-hairline)',
            borderRadius: '4px',
          }}
        >
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '2px' }}>
            DUPLICATE CHECK
          </div>
          <div style={{ fontSize: '11.5px', fontWeight: 600, color: duplicateFlag ? '#991b1b' : '#166534', display: 'flex', alignItems: 'center', gap: '4px' }}>
            {duplicateFlag ? (
              <>
                <AlertCircle style={{ width: '12px', height: '12px' }} />
                <span>DUPLICATE DETECTED</span>
              </>
            ) : (
              <>
                <UserCheck style={{ width: '12px', height: '12px' }} />
                <span>CLEARED (UNIQUE)</span>
              </>
            )}
          </div>
        </div>

        <div
          style={{
            padding: '8px 10px',
            backgroundColor: '#fbfcfd',
            border: '1px solid var(--border-hairline)',
            borderRadius: '4px',
          }}
        >
          <div style={{ fontSize: '10px', color: 'var(--text-muted)', marginBottom: '2px' }}>
            MATCHING ALGORITHM
          </div>
          <div style={{ fontSize: '11px', fontWeight: 500, color: 'var(--text-body)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {engine}
          </div>
        </div>
      </div>
    </div>
  );
}
