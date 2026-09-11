import React from 'react';
import { Navigate, useLocation, Link } from 'react-router-dom';
import { ShieldAlert, ArrowLeft } from 'lucide-react';
import Button from './ui/Button';

/**
 * Institutional Route Guard:
 * 1. Checks if user is authenticated. If not, redirects to /login.
 * 2. Checks role-based access against allowedRoles. If unauthorized, displays a clean 403 Forbidden screen.
 * 3. Renders children if clearance is granted.
 */
export default function ProtectedRoute({ user, allowedRoles, children }) {
  const location = useLocation();

  if (!user) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return (
      <div className="min-h-[calc(100vh-140px)] flex items-center justify-center p-4 sm:p-6 bg-surface-subtle">
        <div className="max-w-md w-full bg-surface border border-border rounded-lg p-6 sm:p-8 shadow-sm text-center">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-100 dark:bg-red-950/60 text-danger mb-4">
            <ShieldAlert className="w-6 h-6" />
          </div>

          <h1 className="text-base font-bold text-ink tracking-tight mb-1">
            403 — Access Restricted
          </h1>
          <p className="text-xs text-ink-secondary mb-4">
            Personnel with role <span className="font-semibold text-ink font-mono">{user.role}</span> do not have clearance to access this operational terminal.
          </p>

          <div className="bg-surface-alt border border-border rounded p-3 mb-6 text-left text-xs space-y-1.5">
            <div className="flex justify-between">
              <span className="text-ink-tertiary">Active Officer:</span>
              <span className="font-semibold text-ink">{user.full_name} ({user.badge_id})</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-tertiary">Assigned Role:</span>
              <span className="font-mono text-ink font-semibold">{user.role}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-tertiary">Required Clearance:</span>
              <span className="font-mono text-accent font-semibold">{allowedRoles.join(', ')}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-ink-tertiary">Requested Route:</span>
              <span className="font-mono text-ink-secondary truncate max-w-[180px]">{location.pathname}</span>
            </div>
          </div>

          <div className="flex justify-center">
            <Link to={user?.role === 'ANALYST' ? '/analytics' : '/screening'}>
              <Button variant="primary" size="md" icon={ArrowLeft}>
                Return to Operational Console
              </Button>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return children;
}
