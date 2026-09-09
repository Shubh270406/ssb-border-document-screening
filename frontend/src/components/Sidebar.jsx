import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  ScanLine,
  FileCheck2,
  ScrollText,
  BarChart3,
  SlidersHorizontal,
  LayoutDashboard,
  ShieldCheck,
  Activity,
  Lock,
} from 'lucide-react';

export default function Sidebar({ flaggedCount = 0 }) {
  const navItems = [
    {
      to: '/screening',
      label: 'Screening',
      tag: 'HERO',
      icon: ScanLine,
      badge: null,
    },
    {
      to: '/reviews',
      label: 'Review Queue',
      icon: FileCheck2,
      badge: flaggedCount > 0 ? flaggedCount : null,
      badgeColor: 'amber',
    },
    {
      to: '/audit',
      label: 'Audit Ledger',
      icon: ScrollText,
      badge: null,
    },
    {
      to: '/analytics',
      label: 'Analytics',
      icon: BarChart3,
      badge: null,
    },
    {
      to: '/admin',
      label: 'Administration',
      icon: SlidersHorizontal,
      badge: null,
    },
    {
      to: '/dashboard',
      label: 'Station Overview',
      icon: LayoutDashboard,
      badge: null,
    },
  ];

  return (
    <aside
      style={{
        width: '210px',
        flexShrink: 0,
        backgroundColor: 'var(--surface-white)',
        borderRight: '1px solid var(--border-hairline)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        userSelect: 'none',
        minHeight: 'calc(100vh - 48px)',
      }}
    >
      {/* Navigation Section */}
      <div style={{ padding: '14px 10px' }}>
        <div
          style={{
            fontSize: '10px',
            fontWeight: 700,
            color: 'var(--text-muted)',
            letterSpacing: '0.6px',
            textTransform: 'uppercase',
            padding: '0 10px 8px',
          }}
        >
          Workstation Navigation
        </div>

        <nav style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                style={({ isActive }) => ({
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '7px 10px',
                  borderRadius: '5px',
                  fontSize: '12.5px',
                  fontWeight: isActive ? 600 : 500,
                  color: isActive ? '#0f172a' : 'var(--text-body)',
                  backgroundColor: isActive ? 'var(--navy-accent-light)' : 'transparent',
                  borderLeft: isActive ? '3px solid #0f172a' : '3px solid transparent',
                  textDecoration: 'none',
                  transition: 'all 120ms ease',
                })}
              >
                {({ isActive }) => (
                  <>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '9px' }}>
                      <Icon
                        style={{
                          width: '14px',
                          height: '14px',
                          color: isActive ? '#0f172a' : 'var(--text-muted)',
                          strokeWidth: isActive ? 2.2 : 1.8,
                        }}
                      />
                      <span>{item.label}</span>
                    </div>

                    {item.badge != null && (
                      <span
                        className="tabular-nums"
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '10px',
                          backgroundColor: '#fef3c7',
                          color: '#92400e',
                          border: '1px solid #fde68a',
                          lineHeight: 1.2,
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      {/* Institutional System Status Footer */}
      <div
        style={{
          padding: '12px 14px',
          borderTop: '1px solid var(--border-hairline)',
          backgroundColor: 'var(--surface-neutral)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '4px' }}>
          <span
            style={{
              width: '6px',
              height: '6px',
              borderRadius: '50%',
              backgroundColor: '#16a34a',
              boxShadow: '0 0 0 2px rgba(22, 163, 74, 0.2)',
            }}
          />
          <span style={{ fontSize: '11px', fontWeight: 600, color: 'var(--text-main)', letterSpacing: '0.2px' }}>
            NODE SECURE & ACTIVE
          </span>
        </div>
        <div style={{ fontSize: '10.5px', color: 'var(--text-muted)', lineHeight: 1.3 }}>
          SHA-256 Ledger Lineage
        </div>
        <div
          className="font-mono-code"
          style={{ fontSize: '9.5px', color: 'var(--text-subtle)', marginTop: '4px' }}
        >
          SIH26188 · v2.4-PROD
        </div>
      </div>
    </aside>
  );
}
