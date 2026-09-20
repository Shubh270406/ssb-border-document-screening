import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  Shield,
  Lock,
  ArrowRight,
  Eye,
  EyeOff,
  ArrowLeft,
  ShieldCheck,
  CheckCircle2,
} from 'lucide-react';
import { loginOfficer, logoutOfficer } from '../services/api';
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
    <div className="min-h-screen flex flex-col bg-bg text-ink font-sans">
      {/* 1. TOP CONTROL BAR (56px) */}
      <header className="h-[56px] bg-[#071321] text-slate-100 border-b border-[#1A2942] px-4 sm:px-7 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-mono-code font-bold tracking-widest px-2 py-0.5 rounded-[4px] bg-[#A66A16]/20 text-amber-300 border border-[#A66A16]/50">
            CONTROL PLANE
          </span>
          <span className="font-mono-code font-bold text-sm tracking-wider text-slate-100">
            ECLIPSE / CENTRAL ADMINISTRATION
          </span>
          <div className="hidden sm:block h-3.5 w-px bg-slate-700" />
          <span className="hidden sm:inline-block text-[11px] font-mono-code text-slate-400 uppercase tracking-wider">
            SYSTEM GOVERNANCE · TIER-1
          </span>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/login"
            className="text-xs text-slate-400 hover:text-white flex items-center gap-1.5 transition-colors font-mono-code mr-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Screening Workstation</span>
          </Link>
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>

      {/* 2. MAIN 50/50 WORKSTATION AUTHENTICATION SPLIT */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* LEFT 50%: CONTROL PLANE IDENTITY & GOVERNANCE */}
        <div className="lg:w-1/2 bg-[#050A11] text-slate-200 border-b lg:border-b-0 lg:border-r border-[#1A2942] p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10 space-y-8">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-[6px] bg-[#0B2341] border border-[#A66A16] flex items-center justify-center font-mono-code font-bold text-sm text-amber-400 shadow-sm">
                <Shield className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <div className="text-[11px] font-mono-code font-bold tracking-widest text-amber-400 uppercase">
                  CENTRAL COMMAND AUTHORITY
                </div>
                <div className="text-xs text-slate-400 font-mono-code">
                  ECLIPSE BORDER INFRASTRUCTURE
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div className="text-[12px] font-mono-code font-bold text-slate-400 uppercase tracking-widest">
                INFRASTRUCTURE GOVERNANCE
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                ADMINISTRATIVE<br />CONTROL PLANE
              </h1>
              <div className="inline-block text-xs font-mono-code px-2.5 py-1 rounded-[4px] bg-[#07182D] text-amber-300 border border-[#A66A16]/50 font-semibold tracking-wide">
                TIER-1 PRIVILEGE REQUIRED
              </div>
            </div>

            <div className="space-y-3 pt-4 border-t border-[#1A2942]">
              <div className="text-[10px] font-mono-code font-bold uppercase tracking-widest text-slate-400">
                GOVERNANCE DOMAINS
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono-code">
                <div className="p-2.5 rounded-[6px] bg-[#07182D] border border-[#1A2942] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="text-slate-200">PERSONNEL & RBAC</span>
                </div>
                <div className="p-2.5 rounded-[6px] bg-[#07182D] border border-[#1A2942] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="text-slate-200">CHECKPOINT SYNC</span>
                </div>
                <div className="p-2.5 rounded-[6px] bg-[#07182D] border border-[#1A2942] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="text-slate-200">WATCHLIST ENFORCEMENT</span>
                </div>
                <div className="p-2.5 rounded-[6px] bg-[#07182D] border border-[#1A2942] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                  <span className="text-slate-200">AUDIT CONSENSUS</span>
                </div>
              </div>
            </div>
          </div>

          <div className="relative z-10 pt-8 text-[11px] font-mono-code text-slate-400 flex items-center gap-2 border-t border-[#1A2942]">
            <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>STRICT PRIVILEGE LEVEL · ALL ACCESS EVENTS DIGITALLY SIGNED</span>
          </div>
        </div>

        {/* RIGHT 50%: ADMIN AUTHENTICATION */}
        <div className="lg:w-1/2 flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-8 max-w-xl mx-auto w-full">
          <div className="mb-6">
            <div className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-[#A66A16] mb-1 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5" />
              <span>CONTROL PLANE ENTRY</span>
            </div>
            <h2 className="text-2xl font-bold text-ink tracking-tight">
              ADMIN SIGN IN
            </h2>
            <p className="text-xs text-ink-secondary mt-1">
              Enter command credentials to access infrastructure governance.
            </p>
          </div>

          {/* Active Session Warning */}
          {user && !isAdminRole(user.role) && (
            <div className="p-3.5 bg-amber-500/10 border border-[#A66A16]/40 rounded-[6px] text-xs text-amber-900 dark:text-amber-200 mb-5 space-y-2">
              <div className="font-semibold text-amber-800 dark:text-amber-300">
                Active Operational Session Detected
              </div>
              <p className="text-[11px] leading-relaxed text-ink-secondary">
                Currently authenticated as <strong className="text-ink">{user.full_name}</strong> (<span className="font-mono-code text-accent">{user.badge_id}</span> · <span className="font-mono-code text-ink">{user.role}</span>). System Administrator privileges are required.
              </p>
              <div className="flex items-center gap-2 pt-1">
                <Link to={getRoleHome(user.role)} className="flex-1">
                  <button type="button" className="w-full h-8 px-3 rounded-[6px] border border-border bg-surface text-ink text-xs font-semibold cursor-pointer">
                    Return to Workstation
                  </button>
                </Link>
                <button type="button" onClick={handleSignOutCurrent} className="h-8 px-3 rounded-[6px] border border-border bg-surface-alt text-ink text-xs font-semibold cursor-pointer">
                  Switch Account
                </button>
              </div>
            </div>
          )}

          {error && (
            <div className="p-3 bg-danger/10 border border-danger/30 rounded-[6px] text-xs text-danger mb-5 flex items-center gap-2 font-medium">
              <Shield className="w-4 h-4 shrink-0 text-danger" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleAdminLogin} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1 uppercase tracking-wider font-mono-code">
                Administrator Badge ID
              </label>
              <input
                type="text"
                required
                value={badgeId}
                onChange={(e) => setBadgeId(e.target.value)}
                placeholder="SSB-0001"
                className="w-full h-10 px-3 text-xs border border-border rounded-[6px] bg-surface text-ink outline-none focus:border-[#A66A16] font-mono-code tracking-wide transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider font-mono-code">
                  Administrator Password
                </label>
                <span className="text-[10px] text-[#A66A16] font-mono-code font-bold">TIER-1 ACCESS</span>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter administrator password"
                  className="w-full h-10 px-3 pr-10 text-xs border border-border rounded-[6px] bg-surface text-ink outline-none focus:border-[#A66A16] font-mono-code transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-tertiary hover:text-ink transition-colors cursor-pointer"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 px-4 rounded-[6px] bg-[#A66A16] hover:bg-[#8e5a13] active:bg-[#774b10] text-white text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>{loading ? 'AUTHENTICATING CLEARANCE…' : 'SIGN IN TO CONTROL PLANE'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Quick Demo Pre-fill for Reviewers */}
          <div className="mt-6 p-3.5 rounded-[6px] bg-surface-alt border border-border">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-widest font-mono-code">
                PROTOTYPE EVALUATION · DEMO IDENTIFIERS
              </span>
              <span className="text-[9px] text-[#A66A16] bg-amber-500/10 border border-[#A66A16]/30 px-1.5 py-0.2 rounded-[4px] font-mono-code font-bold">
                EVALUATOR BUILD
              </span>
            </div>
            <p className="text-[11px] text-ink-secondary mb-2.5 leading-tight">
              Pre-calibrated test administrator:
            </p>

            <button
              type="button"
              onClick={applyAdminDemo}
              className={`w-full p-2.5 border rounded-[6px] text-left transition-all flex items-center justify-between text-xs cursor-pointer ${
                badgeId === 'SSB-0001'
                  ? 'border-[#A66A16] bg-amber-500/10 font-medium text-ink'
                  : 'border-border bg-surface hover:bg-surface-alt text-ink'
              }`}
            >
              <div>
                <div className="text-ink font-semibold">Commandant M. S. Rawat</div>
                <div className="text-[10.5px] text-ink-tertiary">System Administrator · Control Plane Authority</div>
              </div>
              <div className="flex items-center gap-2">
                <span className="font-mono-code text-[10.5px] bg-surface-alt px-1.5 py-0.5 rounded border border-border text-ink-secondary">SSB-0001</span>
                <span className="text-[10px] text-[#A66A16] font-semibold">Select</span>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

