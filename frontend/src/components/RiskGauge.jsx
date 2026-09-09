import React from 'react';

export default function RiskGauge({ score = 0, level = 'LOW', size = 'default' }) {
  const numericScore = Math.max(0, Math.min(100, Math.round(score)));
  const isLarge = size === 'large';
  
  const getZoneColor = (val) => {
    if (val < 30) return '#166534';
    if (val < 65) return '#92400e';
    return '#991b1b';
  };

  const activeColor = getZoneColor(numericScore);

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', width: '100%' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <span
            style={{
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: activeColor,
              flexShrink: 0,
            }}
          />
          <span style={{ fontSize: isLarge ? '14px' : '12px', fontWeight: 600, color: activeColor }}>
            {level ? `${level} RISK` : numericScore >= 65 ? 'HIGH RISK' : numericScore >= 30 ? 'MEDIUM RISK' : 'LOW RISK'}
          </span>
        </div>
        <div className="tabular-nums" style={{ fontSize: isLarge ? '18px' : '14px', fontWeight: 700, color: '#101828' }}>
          {numericScore.toFixed(1)} <span style={{ fontSize: '11px', fontWeight: 400, color: '#667085' }}>/ 100</span>
        </div>
      </div>

      {/* Calibrated Gauge Scale Bar */}
      <div style={{ position: 'relative', width: '100%', paddingTop: '4px', paddingBottom: '14px' }}>
        {/* Track */}
        <div
          style={{
            height: isLarge ? '7px' : '5px',
            width: '100%',
            backgroundColor: '#e4e7ec',
            borderRadius: '4px',
            position: 'relative',
            overflow: 'hidden',
            display: 'flex',
          }}
        >
          {/* Subtle zones: 0-30 green, 30-65 amber, 65-100 red */}
          <div style={{ width: '30%', backgroundColor: '#bbf7d0', opacity: 0.6 }} />
          <div style={{ width: '35%', backgroundColor: '#fde68a', opacity: 0.6 }} />
          <div style={{ width: '35%', backgroundColor: '#fecaca', opacity: 0.6 }} />

          {/* Active fill */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              bottom: 0,
              left: 0,
              width: `${numericScore}%`,
              backgroundColor: activeColor,
              borderRadius: '4px',
              transition: 'width 240ms cubic-bezier(0.16, 1, 0.3, 1)',
            }}
          />
        </div>

        {/* Pin marker */}
        <div
          style={{
            position: 'absolute',
            top: '0px',
            left: `${numericScore}%`,
            transform: 'translateX(-50%)',
            transition: 'left 240ms cubic-bezier(0.16, 1, 0.3, 1)',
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
              boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
            }}
          />
        </div>

        {/* Calibration threshold markers */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            fontSize: '10px',
            color: '#98a2b3',
            marginTop: '5px',
          }}
        >
          <span>0 (Clean)</span>
          <span style={{ position: 'absolute', left: '30%', transform: 'translateX(-50%)' }}>30</span>
          <span style={{ position: 'absolute', left: '65%', transform: 'translateX(-50%)' }}>65</span>
          <span>100 (Critical)</span>
        </div>
      </div>
    </div>
  );
}
