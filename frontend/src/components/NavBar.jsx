import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard,
  ScanLine,
  FileCheck2,
  ScrollText,
  BarChart3,
  SlidersHorizontal,
} from 'lucide-react';

export default function NavBar({ flaggedCount = 0 }) {
  const navItems = [
    {
      to: '/dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
      badge: null,
    },
    {
      to: '/screening',
      label: 'Screening',
      icon: ScanLine,
      badge: null,
    },
    {
      to: '/reviews',
      label: 'Reviews',
      icon: FileCheck2,
      badge: flaggedCount > 0 ? flaggedCount : null,
    },
    {
      to: '/audit',
      label: 'Audit',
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
  ];

  return (
    <nav
      style={{
        backgroundColor: 'var(--surface-white)',
        borderBottom: '1px solid var(--border-hairline)',
        padding: '0 24px',
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        height: '42px',
        userSelect: 'none',
      }}
    >
      {navItems.map((item) => {
        const Icon = item.icon;
        return (
          <NavLink
            key={item.to}
            to={item.to}
            style={({ isActive }) => ({
              display: 'flex',
              alignItems: 'center',
              gap: '7px',
              padding: '6px 14px',
              fontSize: '12.5px',
              fontWeight: isActive ? 600 : 500,
              color: isActive ? 'var(--navy-accent)' : 'var(--text-muted)',
              textDecoration: 'none',
              borderRadius: '4px',
              backgroundColor: isActive ? 'var(--navy-accent-light)' : 'transparent',
              borderBottom: isActive ? '2px solid var(--navy-accent)' : '2px solid transparent',
              transition: 'all 150ms ease',
              position: 'relative',
            })}
          >
            {({ isActive }) => (
              <>
                <Icon
                  style={{
                    width: '14px',
                    height: '14px',
                    color: isActive ? 'var(--navy-accent)' : 'var(--text-subtle)',
                    strokeWidth: isActive ? 2.2 : 1.8,
                  }}
                />
                <span>{item.label}</span>
                {item.badge != null && (
                  <span
                    style={{
                      fontSize: '10px',
                      fontWeight: 700,
                      padding: '1px 5px',
                      borderRadius: '10px',
                      backgroundColor: '#fee2e2',
                      color: '#991b1b',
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
  );
}
