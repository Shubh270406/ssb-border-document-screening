import React, { useEffect } from 'react';
import { NavLink } from 'react-router-dom';
import {
  ScanLine,
  FileCheck2,
  ScrollText,
  BarChart3,
  LayoutDashboard,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export default function Sidebar({
  user,
  flaggedCount = 0,
  mobileOpen = false,
  onCloseMobile,
}) {
  const { t } = useLanguage();

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && mobileOpen && onCloseMobile) {
        onCloseMobile();
      }
    };
    if (mobileOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [mobileOpen, onCloseMobile]);

  const userRole = user?.role || 'OFFICER';

  const allNavGroups = [
    {
      title: t('nav.operations', 'OPERATIONS'),
      items: [
        {
          to: '/screening',
          label: t('nav.screening', 'Screening'),
          icon: ScanLine,
          roles: ['OFFICER', 'SUPERVISOR', 'ADMIN'],
        },
        {
          to: '/reviews',
          label: t('nav.reviews_queue', 'Review Queue'),
          icon: FileCheck2,
          badge: flaggedCount > 0 ? flaggedCount : null,
          roles: ['OFFICER', 'SUPERVISOR', 'ADMIN'],
        },
      ],
    },
    {
      title: t('nav.monitoring', 'MONITORING'),
      items: [
        {
          to: '/audit',
          label: t('nav.audit', 'Audit'),
          icon: ScrollText,
          roles: ['SUPERVISOR', 'ANALYST', 'ADMIN'],
        },
        {
          to: '/analytics',
          label: t('nav.analytics', 'Analytics'),
          icon: BarChart3,
          roles: ['SUPERVISOR', 'ANALYST', 'ADMIN'],
        },
      ],
    },
    {
      title: t('nav.station', 'STATION'),
      items: [
        {
          to: '/dashboard',
          label: t('nav.station_overview', 'Station Overview'),
          icon: LayoutDashboard,
          roles: ['OFFICER', 'SUPERVISOR', 'ANALYST', 'ADMIN'],
        },
      ],
    },
  ];

  const navGroups = allNavGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => item.roles.includes(userRole)),
    }))
    .filter((group) => group.items.length > 0);

  const renderNavContent = (isRail = false) => (
    <div className="flex flex-col h-full justify-between py-3">
      {/* Grouped Navigation Links */}
      <div className="flex flex-col gap-5">
        {navGroups.map((group) => (
          <div key={group.title} className="flex flex-col">
            {/* Uppercase Group Eyebrow */}
            {!isRail && (
              <div className="px-4 py-1 text-[11px] font-semibold tracking-[0.04em] uppercase text-ink-tertiary select-none">
                {group.title}
              </div>
            )}

            <div className="flex flex-col gap-0.5">
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    onClick={() => onCloseMobile && onCloseMobile()}
                    title={isRail ? item.label : undefined}
                    className={({ isActive }) =>
                      `flex items-center text-xs font-medium transition-colors select-none group relative ${
                        isRail
                          ? 'justify-center h-10 w-full'
                          : 'justify-between px-4 py-2'
                      } ${
                        isActive
                          ? 'bg-accent-subtle text-accent font-semibold border-l-2 border-accent'
                          : 'text-ink-secondary hover:text-ink hover:bg-surface-alt border-l-2 border-transparent'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <div className={`flex items-center ${isRail ? '' : 'gap-2.5'}`}>
                          <Icon
                            className={`w-4 h-4 shrink-0 transition-colors ${
                              isActive ? 'text-accent' : 'text-ink-secondary group-hover:text-ink'
                            }`}
                          />
                          {!isRail && <span>{item.label}</span>}
                        </div>

                        {item.badge !== null && item.badge !== undefined && !isRail && (
                          <span className="font-mono-code tabular-nums text-[10px] font-semibold px-1.5 py-0.2 bg-warning-subtle text-warning border border-[#FDE68A] rounded-sm">
                            {item.badge}
                          </span>
                        )}

                        {item.badge !== null && item.badge !== undefined && isRail && (
                          <span className="absolute top-1.5 right-2.5 w-2 h-2 rounded-full bg-warning" />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>
          </div>
        ))}

        {userRole === 'ADMIN' && (
          <div className="pt-2 border-t border-border mt-1">
            {!isRail ? (
              <NavLink
                to="/admin"
                onClick={() => onCloseMobile && onCloseMobile()}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-blue-600 dark:text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 border border-blue-500/20 rounded transition-colors"
              >
                <ShieldCheck className="w-4 h-4 shrink-0 text-blue-500" />
                <span>{t('common.admin_control_plane', 'Admin Control Plane')}</span>
              </NavLink>
            ) : (
              <NavLink
                to="/admin"
                title={t('common.admin_control_plane', 'Admin Control Plane')}
                className="flex items-center justify-center h-10 w-full text-blue-400 hover:bg-blue-500/10 rounded transition-colors"
              >
                <ShieldCheck className="w-4 h-4" />
              </NavLink>
            )}
          </div>
        )}
      </div>

      {/* Security & Lineage Footnote */}
      {!isRail && (
        <div className="px-4 py-3 border-t border-border mt-4 text-[11px] text-ink-secondary select-none">
          <div className="flex items-center gap-1.5 font-medium text-ink">
            <span className="w-1.5 h-1.5 rounded-full bg-success shrink-0" />
            <span>{t('nav.operational_lineage', 'Operational Lineage')}</span>
          </div>
          <div className="font-mono-code text-[10px] text-ink-secondary mt-1">
            SHA-256 Chained
          </div>
        </div>
      )}
    </div>
  );

  return (
    <>
      {/* 1. Desktop & Tablet Persistent Sidebar:
          - Desktop (>=1280px): 224px
          - Compact Tablet (1024px-1279px): 64px icon rail
          - Mobile (<768px): Hidden (replaced by mobile drawer)
      */}
      <aside className="hidden md:flex flex-col shrink-0 bg-surface border-r border-border h-[calc(100dvh-56px)] select-none w-16 xl:w-56 transition-all duration-150">
        {/* Render 64px rail on md-lg, 224px on xl */}
        <div className="block xl:hidden h-full">
          {renderNavContent(true)}
        </div>
        <div className="hidden xl:block h-full">
          {renderNavContent(false)}
        </div>
      </aside>

      {/* 2. Mobile Slide-Over Navigation Drawer (<768px) */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex md:hidden bg-black/40 backdrop-blur-[1px] animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget && onCloseMobile) onCloseMobile();
          }}
        >
          <div className="w-64 bg-surface border-r border-border h-full shadow-lg flex flex-col animate-in slide-in-from-left duration-200 pt-[env(safe-area-inset-top,0px)] pb-[env(safe-area-inset-bottom,0px)]">
            {/* Mobile Drawer Header */}
            <div className="flex items-center justify-between px-4 h-14 border-b border-border">
              <div className="text-xs font-bold uppercase tracking-wider text-ink">
                {t('login.console_title', 'ECLIPSE Console')}
              </div>
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1 rounded-sm text-ink-secondary hover:text-ink hover:bg-surface-alt"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Nav content */}
            <div className="flex-1 overflow-y-auto">
              {renderNavContent(false)}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
