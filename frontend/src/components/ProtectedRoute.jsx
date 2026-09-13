import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft, Lock } from 'lucide-react';
import Button from './ui/Button';
import { getRoleHome } from '../config/roleRouting';
import { useLanguage } from '../context/LanguageContext';

/**
 * Institutional Operational Route Guard:
 * 1. Checks if user is authenticated. If not, redirects to /login.
 * 2. Checks role-based access against allowedRoles. If unauthorized, displays a clean 403 Forbidden screen.
 * 3. Never redirects unauthorized users into an infinite login loop.
 * 4. Renders children if clearance is granted.
 */
export default function ProtectedRoute({ user, allowedRoles, children }) {
  const { t } = useLanguage();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    const roleHome = getRoleHome(user.role);

    return (
      <div className="min-h-[calc(100vh-140px)] flex items-center justify-center p-4 sm:p-6 bg-surface-subtle">
        <div className="max-w-md w-full bg-surface border border-border rounded-lg p-6 sm:p-8 shadow-sm text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/60 text-danger mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>

          <h1 className="text-base font-bold text-ink tracking-tight mb-1">
            {t('auth.access_restricted', '403 — Access Restricted')}
          </h1>
          <p className="text-xs text-ink-secondary mb-4">
            {t('auth.no_clearance', `Personnel with role ${user.role} do not have clearance to access this operational terminal.`, { role: user.role })}
          </p>

          <div className="bg-surface-alt border border-border rounded p-3 mb-6 text-left text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-ink-tertiary">Active Personnel:</span>
              <span className="font-semibold text-ink">{user.full_name || 'Personnel'} ({user.badge_id || '—'})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-tertiary">{t('auth.assigned_role', 'Assigned Role:')}</span>
              <span className="font-mono text-ink font-semibold">{user.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-tertiary">{t('auth.required_clearance', 'Required Clearance:')}</span>
              <span className="font-mono text-accent font-semibold">{allowedRoles.join(', ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-tertiary">{t('auth.requested_route', 'Requested Route:')}</span>
              <span className="font-mono text-ink-secondary truncate max-w-[180px]">{location.pathname}</span>
            </div>
          </div>

          <div className="flex justify-center">
            <Link to={roleHome}>
              <Button variant="primary" size="md" icon={ArrowLeft}>
                {t('auth.return_console', 'Return to Operational Console')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}

/**
 * Privileged Admin Route Guard:
 * 1. Unauthenticated -> Redirects to /admin/login (separate admin login entry point).
 * 2. Authenticated non-admin -> Displays clean 403 Forbidden screen. Does NOT render admin content or loop.
 * 3. Authenticated ADMIN -> Renders privileged admin control plane.
 */
export function AdminRoute({ user, children }) {
  const { t } = useLanguage();
  const location = useLocation();

  if (!user) {
    return <Navigate to="/admin/login" state={{ from: location }} replace />;
  }

  if (String(user.role).trim().toUpperCase() !== 'ADMIN') {
    const roleHome = getRoleHome(user.role);

    return (
      <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-slate-950 text-slate-100">
        <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-lg p-6 sm:p-8 shadow-2xl text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-950/80 border border-red-800/60 text-red-400 mb-4">
            <Lock className="w-6 h-6" />
          </div>

          <div className="text-[11px] font-mono tracking-wider uppercase text-red-400 font-semibold mb-1">
            SSB Command Authority // Clearance Failure
          </div>
          <h1 className="text-lg font-bold text-white tracking-tight mb-2">
            {t('auth.admin_access_required', '403 — Administrator Access Required')}
          </h1>
          <p className="text-xs text-slate-400 mb-6">
            {t('auth.admin_restricted_desc', 'The requested control plane resource is restricted to designated System Administrators.')}
          </p>

          <div className="bg-slate-950/70 border border-slate-800/80 rounded p-3.5 mb-6 text-left text-xs space-y-2">
            <div className="flex justify-between">
              <span className="text-slate-500">Authenticated Personnel:</span>
              <span className="font-semibold text-slate-200">{user.full_name || 'Personnel'} ({user.badge_id || '—'})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{t('auth.assigned_role', 'Held Clearance:')}</span>
              <span className="font-mono text-amber-400 font-semibold">{user.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{t('auth.required_clearance', 'Required Clearance:')}</span>
              <span className="font-mono text-emerald-400 font-semibold">ADMIN</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">{t('auth.requested_route', 'Target Resource:')}</span>
              <span className="font-mono text-slate-400 truncate max-w-[190px]">{location.pathname}</span>
            </div>
          </div>

          <div className="flex justify-center">
            <Link to={roleHome}>
              <Button variant="primary" size="md" icon={ArrowLeft} className="bg-blue-600 hover:bg-blue-500 text-white">
                {t('auth.return_workstation', 'Return to Assigned Workstation')}
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
