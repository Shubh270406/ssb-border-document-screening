import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Lock, ArrowRight, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { loginOfficer, logoutOfficer } from '../services/api';
import Button from '../components/ui/Button';
import { getRoleHome, isAdminRole } from '../config/roleRouting';
import { useLanguage } from '../context/LanguageContext';
import LanguageToggle from '../components/LanguageToggle';
import ThemeToggle from '../components/ThemeToggle';

export default function AdminLoginPage({ user, setUser }) {
  const { t } = useLanguage();
  const [badgeId, setBadgeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  // If already authenticated as ADMIN, route to /admin
  if (user && isAdminRole(user.role)) {
    navigate('/admin', { replace: true });
    return null;
  }

  const handleAdminLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!badgeId.trim() || !password) {
      setError('Administrator Badge ID and Password are required.');
      return;
    }

    setLoading(true);
    try {
      const data = await loginOfficer(badgeId.trim().toUpperCase(), password);
      const userRole = data?.user?.role || '';

      if (!isAdminRole(userRole)) {
        try {
          localStorage.removeItem('ssb_token');
          localStorage.removeItem('ssb_officer');
        } catch {}

        setError('Administrator access required. Personnel assigned to operational roles must access the Checkpoint Screening Console at /login.');
        return;
      }

      if (data.access_token) {
        localStorage.setItem('ssb_token', data.access_token);
      }
      localStorage.setItem('ssb_officer', JSON.stringify(data.user));
      setUser(data.user);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err.response?.data?.detail || 'Administrative authentication failed. Verify credentials and clearance.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOutCurrent = async () => {
    try {
      await logoutOfficer();
    } catch {}
    setUser(null);
    localStorage.removeItem('ssb_token');
    localStorage.removeItem('ssb_officer');
  };

  const applyAdminDemo = () => {
    setBadgeId('SSB-0001');
    setPassword('admin123');
    setError('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-surface-subtle text-ink font-sans">
      {/* Top Utility Header */}
      <header className="h-14 bg-surface border-b border-border px-4 sm:px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm tracking-wider text-ink uppercase">ECLIPSE</span>
          <span className="text-[10px] bg-accent/10 text-accent font-mono px-1.5 py-0.5 rounded border border-accent/20">
            ADMIN
          </span>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>

      {/* Main Login Card */}
      <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="max-w-md w-full bg-surface border border-border rounded-lg p-6 sm:p-8 shadow-sm">
          {/* Classification Header Banner */}
          <div className="flex items-center justify-between pb-3 mb-5 border-b border-border">
            <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-600 font-semibold">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              <span>{t('common.secure_control_plane', 'SECURE CONTROL PLANE')}</span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-surface-alt text-ink-tertiary border border-border">
              {t('common.privileged_tier', 'PRIVILEGED TIER')}
            </span>
          </div>

          {/* Identity & Branding */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-11 h-11 rounded-md bg-accent text-white font-bold tracking-wider text-sm mb-3 shadow-sm">
              <Shield className="w-6 h-6" />
            </div>

            <h1 className="text-lg font-bold text-ink tracking-tight">
              {t('login.admin_title', 'SSB Command Administration')}
            </h1>
            <p className="text-xs text-ink-tertiary mt-1">
              {t('login.admin_subtitle', 'ECLIPSE Border Document Screening System · Central Control Authority')}
            </p>
          </div>

        {/* If currently logged in as non-admin, display clean transition options */}
        {user && !isAdminRole(user.role) && (
          <div className="p-3.5 bg-amber-50 border border-amber-200 rounded text-xs text-amber-900 mb-5 space-y-2.5">
            <div className="font-semibold text-amber-800">
              Active Operational Session Detected
            </div>
            <p className="text-[11.5px] text-amber-950 leading-relaxed">
              Currently authenticated as <strong>{user.full_name}</strong> (<span className="font-mono text-amber-800">{user.badge_id}</span> · <span className="font-mono text-amber-800">{user.role}</span>). System Administrator privileges are required to access this control plane.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <Link to={getRoleHome(user.role)} className="flex-1">
                <Button variant="secondary" size="sm" icon={ArrowLeft} className="w-full text-xs">
                  Return to Workstation
                </Button>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOutCurrent}
                className="text-xs"
              >
                Switch Account
              </Button>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700 mb-4 flex items-start gap-2">
            <Shield className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {/* Admin Login Form */}
        <form onSubmit={handleAdminLogin} className="flex flex-col gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-secondary mb-1.5">
              {t('login.admin_badge_label', 'Administrator Badge Identifier')}
            </label>
            <input
              type="text"
              required
              value={badgeId}
              onChange={(e) => setBadgeId(e.target.value)}
              placeholder="e.g. SSB-0001"
              autoComplete="username"
              className="w-full px-3 py-2 text-xs border border-border rounded bg-surface text-ink placeholder:text-ink-tertiary outline-none focus:border-accent focus:ring-1 focus:ring-accent font-mono"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-ink-secondary">
                {t('login.admin_password_label', 'Privileged Password')}
              </label>
              <span className="text-[10px] text-ink-tertiary font-mono">Argon2id Encrypted</span>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                autoComplete="current-password"
                className="w-full px-3 py-2 pr-9 text-xs border border-border rounded bg-surface text-ink placeholder:text-ink-tertiary outline-none focus:border-accent focus:ring-1 focus:ring-accent font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary hover:text-ink transition-colors cursor-pointer"
                title={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            variant="primary"
            size="md"
            loading={loading}
            icon={ArrowRight}
            className="w-full justify-center mt-2 shadow-sm font-semibold"
          >
            {loading ? t('login.authenticating', 'Authenticating...') : t('login.admin_sign_in_button', 'Authenticate Control Plane')}
          </Button>
        </form>

        {/* Operational Console Redirect Link */}
        <div className="mt-6 pt-4 border-t border-border text-center">
          <Link
            to="/login"
            className="text-xs text-ink-secondary hover:text-ink transition-colors inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>{t('login.operational_portal_link', 'Switch to Checkpoint Screening Workstation Login')}</span>
          </Link>
        </div>

        {/* Prototype & Evaluation Personas Drawer (Explicitly Scoped: DEMO ONLY) */}
        <div className="mt-4 pt-3 border-t border-border">
          <div className="flex items-center justify-between mb-1">
            <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider">
              Prototype Evaluation Administrator
            </span>
            <span className="text-[9px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-mono font-bold">
              {t('common.demo_only', 'DEMO ONLY')}
            </span>
          </div>
          <p className="text-[10px] text-ink-tertiary mb-2 leading-tight">
            Synthetic administrative identity for benchmark evaluation. Documented in <code className="font-mono text-ink-secondary">DEMO_CREDENTIALS.md</code>.
          </p>
          <button
            type="button"
            onClick={applyAdminDemo}
            className={`w-full p-2 border rounded text-left transition-all flex items-center justify-between text-xs cursor-pointer ${
              badgeId === 'SSB-0001'
                ? 'border-accent bg-accent/5 text-ink font-medium'
                : 'border-border bg-surface-alt hover:bg-border/30 text-ink'
            }`}
          >
            <div>
              <span className="font-semibold text-ink">Commandant M. S. Rawat</span>
              <span className="text-ink-tertiary ml-1.5 text-[10px]">(System Administrator)</span>
            </div>
            <span className="font-mono text-[10px] bg-surface px-1.5 py-0.5 rounded border border-border text-ink-secondary">SSB-0001</span>
          </button>
        </div>
      </div>
    </div>
  </div>
);
}
