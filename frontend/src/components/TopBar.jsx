import React from 'react';
import { LogOut, MapPin, Shield, Activity } from 'lucide-react';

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
    <div
      style={{
        height: '52px',
        backgroundColor: 'var(--surface-white)',
        borderBottom: '1px solid var(--border-hairline)',
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        position: 'sticky',
        top: 0,
        zIndex: 40,
        userSelect: 'none',
      }}
    >
      {/* Left: Branding */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
        <div
          style={{
            width: '32px',
            height: '32px',
            borderRadius: '6px',
            backgroundColor: 'var(--navy-accent)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            color: '#ffffff',
            boxShadow: '0 1px 2px rgba(16,24,40,0.08)',
            flexShrink: 0,
          }}
        >
          <span style={{ fontSize: '10px', fontWeight: 800, letterSpacing: '0.8px', lineHeight: 1 }}>
            SSB
          </span>
          <span style={{ width: '16px', height: '2px', backgroundColor: '#f59e0b', marginTop: '2px', borderRadius: '1px' }} />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <span
              style={{
                fontSize: '13px',
                fontWeight: 700,
                color: 'var(--text-main)',
                letterSpacing: '0.4px',
              }}
            >
              ECLIPSE
            </span>
            <span
              style={{
                fontSize: '10px',
                fontWeight: 600,
                padding: '1px 5px',
                borderRadius: '3px',
                backgroundColor: 'var(--navy-accent-light)',
                color: 'var(--navy-accent)',
                letterSpacing: '0.3px',
              }}
            >
              v2.4 SECURE
            </span>
          </div>
          <span
            style={{
              fontSize: '10px',
              fontWeight: 500,
              color: 'var(--text-muted)',
              letterSpacing: '0.2px',
              textTransform: 'uppercase',
            }}
          >
            SSB Border Document Screening Console
          </span>
        </div>
      </div>

      {/* Right: Operational Status, Checkpoint, Officer Session */}
      {user && (
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          {/* System Health / Diagnostics trigger */}
          <button
            onClick={onOpenDiagnostics}
            title="Open System Diagnostics"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 9px',
              backgroundColor: '#f0fdf4',
              border: '1px solid #dcfce7',
              borderRadius: '4px',
              cursor: 'pointer',
              color: '#166534',
              fontSize: '11px',
              fontWeight: 500,
              transition: 'all 150ms ease',
            }}
          >
            <span
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#22c55e',
                boxShadow: '0 0 0 2px rgba(34, 197, 94, 0.2)',
              }}
            />
            <span>SYSTEM ONLINE</span>
          </button>

          {/* Checkpoint Indicator / Selector */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
              padding: '4px 10px',
              backgroundColor: 'var(--surface-neutral)',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              fontSize: '11px',
              color: 'var(--text-body)',
            }}
          >
            <MapPin style={{ width: '12px', height: '12px', color: 'var(--text-muted)', flexShrink: 0 }} />
            {isSupervisor && checkpoints.length > 0 ? (
              <select
                value={selectedCheckpoint?.id || ''}
                onChange={onCheckpointChange}
                style={{
                  background: 'none',
                  border: 'none',
                  fontSize: '11px',
                  fontWeight: 600,
                  color: 'var(--text-main)',
                  cursor: 'pointer',
                  outline: 'none',
                  maxWidth: '220px',
                }}
                title="Select Checkpoint"
              >
                {checkpoints.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name}
                  </option>
                ))}
              </select>
            ) : (
              <span style={{ fontWeight: 600, color: 'var(--text-main)', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {user.checkpoint_location || selectedCheckpoint?.name || 'Raxaul Checkpoint Unit A'}
              </span>
            )}
          </div>

          {/* Officer Credentials & Sign Out */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '12px',
              paddingLeft: '16px',
              borderLeft: '1px solid var(--border-hairline)',
            }}
          >
            <div style={{ textAlign: 'right', lineHeight: 1.3 }}>
              <div style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>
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
              title="Sign Out"
              style={{
                padding: '6px',
                backgroundColor: 'transparent',
                border: '1px solid var(--border-hairline)',
                borderRadius: '4px',
                cursor: 'pointer',
                color: 'var(--text-muted)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                transition: 'all 150ms ease',
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = '#fef2f2';
                e.currentTarget.style.borderColor = '#fee2e2';
                e.currentTarget.style.color = '#991b1b';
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
    </div>
  );
}
