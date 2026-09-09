import React from 'react';
import { LogOut, MapPin, Shield, Activity, RefreshCw } from 'lucide-react';

export default function TopBar({
  user,
  checkpoints = [],
  selectedCheckpoint,
  onCheckpointChange,
  onOpenDiagnostics,
  onLogout,
}) {
  const isSupervisor = user?.role === 'SUPERVISOR' || user?.role === 'ADMIN';

  return (
    <header
      style={{
        height: '48px',
        backgroundColor: 'var(--surface-white)',
        borderBottom: '1px solid var(--border-hairline)',
        padding: '0 18px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 50,
        userSelect: 'none',
      }}
    >
      {/* Left: Institutional Crest & System Title */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div
          style={{
            width: '28px',
            height: '28px',
            borderRadius: '4px',
            backgroundColor: '#0f172a',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: '0 1px 2px rgba(15,23,42,0.12)',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: '9.5px', fontWeight: 800, letterSpacing: '0.6px', lineHeight: 1 }}>
            SSB
          </span>
          <span style={{ width: '14px', height: '2px', backgroundColor: '#f59e0b', marginTop: '2px', borderRadius: '1px' }} />
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '6px' }}>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: '#0f172a',
                letterSpacing: '0.5px',
              }}
            >
              ECLIPSE
            </span>
            <span
              style={{
                fontSize: '11px',
                fontWeight: 500,
                color: 'var(--text-muted)',
                letterSpacing: '0.3px',
                textTransform: 'uppercase',
              }}
            >
              SSB Border Document Screening
            </span>
          </div>

          <span
            style={{
              fontSize: '10px',
              fontWeight: 600,
              padding: '1px 6px',
              borderRadius: '3px',
              backgroundColor: 'var(--surface-neutral)',
              color: 'var(--text-body)',
              border: '1px solid var(--border-hairline)',
              letterSpacing: '0.3px',
            }}
          >
            SIH26188
          </span>
        </div>
      </div>

      {/* Right: Operational Context (Checkpoint, System Status, Officer Session) */}
      {user && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          {/* System Status Indicator (Interactive Diagnostics Modal Trigger) */}
          <button
            onClick={onOpenDiagnostics}
            title="View Subsystem Health Diagnostics"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 8px',
              backgroundColor: '#f0fdf4',
              border: '1px solid #bbf7d0',
              borderRadius: '4px',
              cursor: 'pointer',
              color: '#15803d',
              fontSize: '11px',
              fontWeight: 600,
              transition: 'all 120ms ease',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#16a34a',
                boxShadow: '0 0 0 2px rgba(22, 163, 74, 0.25)',
              }}
            />
            <span>SYSTEM OPERATIONAL</span>
          </button>

          {/* Border Checkpoint Context */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '3px 8px',
              backgroundColor: 'var(--surface-neutral)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              fontSize: '11.5px',
              color: 'var(--text-body)',
            }}
          >
            <MapPin style={{ width: '12px', height: '12px', color: 'var(--text-muted)', flexShrink: 0 }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '10.5px' }}>CP:</span>
            {isSupervisor && checkpoints.length > 0 ? (
              <select
                value={selectedCheckpoint?.id || ''}
                onChange={onCheckpointChange}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '11.5px',
                  fontWeight: 600,
                  color: '#0f172a',
                  cursor: 'pointer',
                  outline: 'none',
                  maxWidth: '210px',
                }}
                title="Switch Operational Checkpoint"
              >
                {checkpoints.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name}
                  </option>
                ))}
              </select>
            ) : (
              <span
                style={{
                  fontWeight: 600,
                  color: '#0f172a',
                  maxWidth: '200px',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {user.checkpoint_location || selectedCheckpoint?.name || 'Raxaul Checkpoint Unit A'}
              </span>
            )}
          </div>

          {/* Active Officer Identity & Sign Out */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              paddingLeft: '12px',
              borderLeft: '1px solid var(--border-hairline)',
            }}
          >
            <div style={{ textAlign: 'right', lineHeight: 1.25 }}>
              <div style={{ fontSize: '11.5px', fontWeight: 600, color: '#0f172a' }}>
                {user.full_name || 'Inspector R. K. Sharma'}
              </div>
              <div style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                <span className="font-mono-code" style={{ fontWeight: 500 }}>
                  {user.badge_id || 'SSB-7741'}
                </span>
                {' · '}
                <span style={{ textTransform: 'uppercase', letterSpacing: '0.3px', fontWeight: 600 }}>
                  {user.role || 'OFFICER'}
                </span>
              </div>
            </div>

            <button
              onClick={onLogout}
              title="Sign Out Session"
              style={{
                padding: '5px',
                backgroundColor: 'transparent',
                border: '1px solid var(--border-hairline)',
                borderRadius: '4px',
                cursor: 'pointer',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 120ms ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#fef2f2';
                e.currentTarget.style.borderColor = '#fecaca';
                e.currentTarget.style.color = '#b91c1c';
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = 'transparent';
                e.currentTarget.style.borderColor = 'var(--border-hairline)';
                e.currentTarget.style.color = 'var(--text-muted)';
              }}
            >
              <LogOut style={{ width: '13px', height: '13px' }} />
            </button>
          </div>
        </div>
      )}
    </header>
  );
}
