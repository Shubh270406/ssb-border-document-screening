import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Shield, Lock, ArrowRight, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { loginOfficer, logoutOfficer } from '../services/api';
import Button from '../components/ui/Button';
import { getRoleHome, isAdminRole } from '../config/roleRouting';

export default function AdminLoginPage({ user, setUser }) {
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
        // Immediately revoke and clear operational session if attempted on admin login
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

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-slate-950 text-slate-100 font-sans">
      <div className="max-w-md w-full bg-slate-900 border border-slate-800 rounded-lg p-6 sm:p-8 shadow-2xl">
        {/* Classification Header Banner */}
        <div className="flex items-center justify-between pb-3 mb-5 border-b border-slate-800">
          <div className="flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-amber-400 font-semibold">
            <Lock className="w-3.5 h-3.5" />
            <span>SECURE CONTROL PLANE</span>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
            PRIVILEGED TIER
          </span>
        </div>

        {/* Identity & Branding */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-md bg-blue-600 text-white font-bold tracking-wider text-sm mb-3 shadow-md shadow-blue-900/40">
            <Shield className="w-6 h-6" />
          </div>

          <h1 className="text-lg font-bold text-white tracking-tight">
            SSB Command Administration
          </h1>
          <p className="text-xs text-slate-400 mt-1">
            ECLIPSE Border Document Screening System · Central Control Authority
          </p>
        </div>

        {/* If currently logged in as non-admin, display clean transition options */}
        {user && !isAdminRole(user.role) && (
          <div className="p-3.5 bg-amber-950/40 border border-amber-800/60 rounded text-xs text-amber-200 mb-5 space-y-2.5">
            <div className="font-semibold text-amber-300">
              Active Operational Session Detected
            </div>
            <p className="text-[11.5px] text-slate-300 leading-relaxed">
              Currently authenticated as <strong className="text-white">{user.full_name}</strong> (<span className="font-mono text-amber-300">{user.badge_id}</span> · <span className="font-mono text-slate-200">{user.role}</span>). System Administrator privileges are required to access this control plane.
            </p>
            <div className="flex items-center gap-2 pt-1">
              <Link to={getRoleHome(user.role)} className="flex-1">
                <Button variant="secondary" size="sm" icon={ArrowLeft} className="w-full text-xs bg-slate-800 hover:bg-slate-700 text-slate-200 border-slate-700">
                  Return to Workstation
                </Button>
              </Link>
              <Button
                variant="outline"
                size="sm"
                onClick={handleSignOutCurrent}
                className="text-xs border-amber-800/80 text-amber-300 hover:bg-amber-950/60"
              >
                Switch Account
              </Button>
            </div>
          </div>
        )}

        {/* Error Alert */}
        {error && (
          <div className="p-3 bg-red-950/60 border border-red-800 rounded text-xs text-red-300 mb-4 flex items-start gap-2">
            <Shield className="w-4 h-4 shrink-0 text-red-400 mt-0.5" />
            <span className="leading-relaxed">{error}</span>
          </div>
        )}

        {/* Admin Login Form */}
        <form onSubmit={handleAdminLogin} className="flex flex-col gap-4">
          <div>
            <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Administrator Badge Identifier
            </label>
            <input
              type="text"
              required
              value={badgeId}
              onChange={(e) => setBadgeId(e.target.value)}
              placeholder="e.g. SSB-0001"
              autoComplete="username"
              className="w-full px-3 py-2 text-xs border border-slate-700 rounded bg-slate-950 text-white placeholder:text-slate-600 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                Privileged Password
              </label>
              <span className="text-[10px] text-slate-500">Argon2id Encrypted</span>
            </div>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter administrator password"
                autoComplete="current-password"
                className="w-full px-3 py-2 pr-9 text-xs border border-slate-700 rounded bg-slate-950 text-white placeholder:text-slate-600 outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 font-mono"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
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
            className="w-full justify-center bg-blue-600 hover:bg-blue-500 text-white font-semibold mt-2 shadow-lg shadow-blue-900/30"
          >
            Authenticate Control Plane
          </Button>
        </form>

        {/* Operational Console Redirect Link */}
        <div className="mt-6 pt-4 border-t border-slate-800 text-center">
          <Link
            to="/login"
            className="text-xs text-slate-400 hover:text-slate-200 transition-colors inline-flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Switch to Checkpoint Screening Workstation Login</span>
          </Link>
        </div>

        {/* Synthetic Evaluation Administrator (Development / Evaluation Environment Only) */}
        {import.meta.env.DEV && (
          <div className="mt-4 pt-3 border-t border-slate-800">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                Development / Evaluation Environment
              </span>
              <span className="text-[10px] text-blue-400 font-mono font-semibold">Evaluation Only</span>
            </div>
            <p className="text-[10px] text-slate-500 mb-2 leading-tight">
              Synthetic administrative identities. Evaluation passkey documented in <code className="font-mono text-slate-400">DEMO_CREDENTIALS.md</code>.
            </p>
            <button
              type="button"
              onClick={() => {
                setBadgeId('SSB-0001');
                setError('');
              }}
              className={`w-full p-2 border rounded text-left transition-all flex items-center justify-between text-xs cursor-pointer ${
                badgeId === 'SSB-0001'
                  ? 'border-blue-500 bg-blue-950/40 text-white font-medium'
                  : 'border-slate-800 bg-slate-900/60 hover:bg-slate-800/80 text-slate-300'
              }`}
            >
              <div>
                <span className="font-semibold text-white">Commandant M. S. Rawat</span>
                <span className="text-slate-400 ml-1.5 text-[10px]">(System Administrator)</span>
              </div>
              <span className="font-mono text-[10px] bg-slate-800 px-1.5 py-0.5 rounded border border-slate-700 text-slate-300">SSB-0001</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
