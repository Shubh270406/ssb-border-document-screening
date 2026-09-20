import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  ArrowRight,
  Eye,
  EyeOff,
  Shield,
  ShieldCheck,
  Lock,
  Radio,
  CheckCircle2,
} from 'lucide-react';
import { loginOfficer, getCheckpoints } from '../services/api';
import { getRoleHome } from '../config/roleRouting';
import { useLanguage } from '../context/LanguageContext';
import LanguageToggle from '../components/LanguageToggle';
import ThemeToggle from '../components/ThemeToggle';

export default function LoginPage({ setUser }) {
  const { t } = useLanguage();
  const [badgeId, setBadgeId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [checkpoint, setCheckpoint] = useState('Raxaul Checkpoint Unit A');
  const [checkpointsList, setCheckpointsList] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    getCheckpoints()
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setCheckpointsList(data);
          setCheckpoint(data[0].name || data[0].location || 'Raxaul Checkpoint Unit A');
        }
      })
      .catch(() => {
        setCheckpointsList([
          { id: '1', checkpoint_code: 'CP-RAXAUL-01', name: 'Raxaul Checkpoint Unit A' },
          { id: '2', checkpoint_code: 'CP-RANIGANJ-01', name: 'Raniganj Integrated Checkpost' },
          { id: '3', checkpoint_code: 'CP-PANITANKI-01', name: 'Panitanki Land Port Unit' },
          { id: '4', checkpoint_code: 'CP-JAIGAON-01', name: 'Jaigaon Transit Gate' },
          { id: '5', checkpoint_code: 'CP-JOGBANI-01', name: 'Jogbani Screening Unit' },
        ]);
      });
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');

    if (!badgeId.trim() || !password) {
      setError('Officer Badge ID and access password are required.');
      return;
    }

    setLoading(true);
    try {
      const data = await loginOfficer(badgeId.trim().toUpperCase(), password);
      if (data.access_token) {
        localStorage.setItem('ssb_token', data.access_token);
      }
      const userProfile = {
        ...data.user,
        checkpoint_location: checkpoint || data.user.checkpoint_location || 'Raxaul Checkpoint Unit A',
      };
      setUser(userProfile);
      localStorage.setItem('ssb_officer', JSON.stringify(userProfile));
      const targetHome = getRoleHome(userProfile.role);
      navigate(targetHome);
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication failed. Please verify badge ID and password.');
    } finally {
      setLoading(false);
    }
  };

  const applyDemoPersona = (badge, pass, loc) => {
    setBadgeId(badge);
    setPassword(pass);
    if (loc) setCheckpoint(loc);
    setError('');
  };

  return (
    <div className="min-h-screen flex flex-col bg-bg text-ink font-sans">
      {/* 1. TOP OPERATIONAL COMMAND STRIP (56px) */}
      <header className="h-[56px] bg-[#07182D] text-slate-100 border-b border-[#1A2942] px-4 sm:px-7 flex items-center justify-between shrink-0 z-10">
        <div className="flex items-center gap-3">
          <span className="text-[10px] font-mono-code font-bold tracking-widest px-2 py-0.5 rounded-[4px] bg-[#1F5E9C]/30 text-sky-300 border border-[#1F5E9C]/50">
            SSB
          </span>
          <span className="font-mono-code font-bold text-sm tracking-wider text-slate-100">
            ECLIPSE / SCREENING CONSOLE
          </span>
          <div className="hidden md:block h-3.5 w-px bg-slate-700" />
          <span className="hidden md:inline-block text-[11px] font-mono-code text-slate-400 uppercase tracking-wider">
            MINISTRY OF HOME AFFAIRS · GOVT OF INDIA
          </span>
        </div>

        <div className="flex items-center gap-3 text-xs">
          <div className="hidden sm:flex items-center gap-2 font-mono-code text-[11px] text-slate-300">
            <span className="text-slate-400">SYSTEM</span>
            <span className="flex items-center gap-1 text-emerald-400 font-semibold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              ONLINE
            </span>
          </div>
          <div className="h-3.5 w-px bg-slate-700 hidden sm:block" />
          <LanguageToggle />
          <ThemeToggle />
        </div>
      </header>

      {/* 2. MAIN 50/50 WORKSTATION AUTHENTICATION SPLIT (Section 41) */}
      <div className="flex-1 flex flex-col lg:flex-row min-h-0">
        {/* LEFT 50%: INSTITUTIONAL IDENTITY & OPERATIONAL CAPABILITIES */}
        <div className="lg:w-1/2 bg-[#050A11] text-slate-200 border-b lg:border-b-0 lg:border-r border-[#1A2942] p-8 sm:p-12 lg:p-16 flex flex-col justify-between relative overflow-hidden">
          <div className="relative z-10 space-y-8">
            {/* Institution Badge */}
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-[6px] bg-[#0B2341] border border-[#1F5E9C] flex items-center justify-center font-mono-code font-bold text-sm text-sky-400 shadow-sm">
                SSB
              </div>
              <div>
                <div className="text-[11px] font-mono-code font-bold tracking-widest text-sky-400 uppercase">
                  SASHASTRA SEEMA BAL
                </div>
                <div className="text-xs text-slate-400 font-mono-code">
                  CENTRAL ARMED POLICE FORCE · MHA
                </div>
              </div>
            </div>

            {/* Product Identity */}
            <div className="space-y-2">
              <div className="text-[12px] font-mono-code font-bold text-slate-400 uppercase tracking-widest">
                PROJECT ECLIPSE · SIH26188
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white leading-tight">
                BORDER DOCUMENT<br />SCREENING CONSOLE
              </h1>
              <div className="inline-block text-xs font-mono-code px-2.5 py-1 rounded-[4px] bg-[#07182D] text-sky-300 border border-[#1F5E9C]/40 font-semibold tracking-wide">
                SECURE OPERATIONAL WORKSTATION
              </div>
            </div>

            {/* Small Supporting Information (Section 41 spec) */}
            <div className="space-y-3 pt-4 border-t border-[#1A2942]">
              <div className="text-[10px] font-mono-code font-bold uppercase tracking-widest text-slate-400">
                CAPABILITIES MATRIX
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono-code">
                <div className="p-2.5 rounded-[6px] bg-[#07182D] border border-[#1A2942] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                  <span className="text-slate-200">DOCUMENT SCREENING</span>
                </div>
                <div className="p-2.5 rounded-[6px] bg-[#07182D] border border-[#1A2942] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                  <span className="text-slate-200">IDENTITY VERIFICATION</span>
                </div>
                <div className="p-2.5 rounded-[6px] bg-[#07182D] border border-[#1A2942] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                  <span className="text-slate-200">FORENSIC ANALYSIS</span>
                </div>
                <div className="p-2.5 rounded-[6px] bg-[#07182D] border border-[#1A2942] flex items-center gap-2">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-400" />
                  <span className="text-slate-200">AUDITABLE DECISION SUPPORT</span>
                </div>
              </div>
            </div>
          </div>

          {/* Legal / Security Footnote */}
          <div className="relative z-10 pt-8 text-[11px] font-mono-code text-slate-400 flex items-center gap-2 border-t border-[#1A2942]">
            <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
            <span>AUTHORIZED PERSONNEL ONLY · AIR-GAPPED CHECKPOINT NODE</span>
          </div>
        </div>

        {/* RIGHT 50%: AUTHENTICATION & WORKSTATION SESSION (Section 41) */}
        <div className="lg:w-1/2 flex flex-col justify-center px-6 sm:px-12 lg:px-16 py-8 max-w-xl mx-auto w-full">
          <div className="mb-6">
            <div className="text-[11px] font-mono-code font-bold uppercase tracking-wider text-accent mb-1 flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>TERMINAL AUTHENTICATION</span>
            </div>
            <h2 className="text-2xl font-bold text-ink tracking-tight">
              SIGN IN
            </h2>
            <p className="text-xs text-ink-secondary mt-1">
              Enter officer credentials to unlock checkpoint screening functions.
            </p>
          </div>

          {error && (
            <div className="p-3 bg-danger/10 border border-danger/30 rounded-[6px] text-xs text-danger mb-5 flex items-center gap-2 font-medium">
              <Shield className="w-4 h-4 shrink-0 text-danger" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1 uppercase tracking-wider font-mono-code">
                Badge ID
              </label>
              <input
                type="text"
                required
                value={badgeId}
                onChange={(e) => setBadgeId(e.target.value)}
                placeholder="SSB-7741"
                className="w-full h-10 px-3 text-xs border border-border rounded-[6px] bg-surface text-ink outline-none focus:border-accent font-mono-code tracking-wide transition-colors"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-ink-secondary uppercase tracking-wider font-mono-code">
                  Password
                </label>
                <span className="text-[10px] text-ink-tertiary font-mono-code">STATION AUTH</span>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter officer password"
                  className="w-full h-10 px-3 pr-10 text-xs border border-border rounded-[6px] bg-surface text-ink outline-none focus:border-accent font-mono-code transition-colors"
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

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1 uppercase tracking-wider font-mono-code">
                Active Checkpoint
              </label>
              <select
                value={checkpoint}
                onChange={(e) => setCheckpoint(e.target.value)}
                className="w-full h-10 px-3 text-xs border border-border rounded-[6px] bg-surface text-ink outline-none focus:border-accent cursor-pointer font-sans transition-colors"
              >
                {checkpointsList.map((cp) => (
                  <option key={cp.id} value={cp.name}>
                    {cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                disabled={loading}
                className="w-full h-10 px-4 rounded-[6px] bg-[#1F5E9C] hover:bg-[#184D81] active:bg-[#123D66] text-white text-xs font-semibold uppercase tracking-wider transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
              >
                <span>{loading ? 'AUTHENTICATING…' : 'SIGN IN'}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>

          {/* Admin link */}
          <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-ink-tertiary">
            <span>Restricted Control Plane?</span>
            <Link
              to="/admin/login"
              className="text-accent font-semibold hover:underline flex items-center gap-1 font-mono-code text-[11px]"
            >
              <span>CONTROL PLANE →</span>
            </Link>
          </div>

          {/* Prototype Evaluation Personas Drawer (Section 42 spec) */}
          <div className="mt-6 p-3.5 rounded-[6px] bg-surface-alt border border-border">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-widest font-mono-code">
                PROTOTYPE EVALUATION · DEMO IDENTIFIERS
              </span>
              <span className="text-[9px] text-amber-600 dark:text-amber-400 bg-amber-500/10 border border-amber-500/30 px-1.5 py-0.2 rounded-[4px] font-mono-code font-bold">
                EVALUATOR BUILD
              </span>
            </div>
            <p className="text-[11px] text-ink-secondary mb-2.5 leading-tight">
              Pre-calibrated test accounts for evaluation:
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => applyDemoPersona('SSB-7741', 'officer123', 'Raxaul Checkpoint Unit A')}
                className={`p-2.5 border rounded-[6px] text-left transition-all flex flex-col justify-between text-xs cursor-pointer ${
                  badgeId === 'SSB-7741'
                    ? 'border-accent bg-accent/10 font-medium text-ink'
                    : 'border-border bg-surface hover:bg-surface-alt text-ink'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-ink font-semibold">Insp. R. K. Sharma</span>
                  <span className="font-mono-code text-[10px] bg-surface-alt px-1 py-0.2 rounded border border-border text-ink-secondary">SSB-7741</span>
                </div>
                <div className="text-[10.5px] text-ink-tertiary">Screening Officer · Raxaul</div>
              </button>

              <button
                type="button"
                onClick={() => applyDemoPersona('SSB-1002', 'super123', 'Raniganj Integrated Checkpost')}
                className={`p-2.5 border rounded-[6px] text-left transition-all flex flex-col justify-between text-xs cursor-pointer ${
                  badgeId === 'SSB-1002'
                    ? 'border-accent bg-accent/10 font-medium text-ink'
                    : 'border-border bg-surface hover:bg-surface-alt text-ink'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-ink font-semibold">AC A. Verma</span>
                  <span className="font-mono-code text-[10px] bg-surface-alt px-1 py-0.2 rounded border border-border text-ink-secondary">SSB-1002</span>
                </div>
                <div className="text-[10.5px] text-ink-tertiary">Supervisor · Raniganj</div>
              </button>

              <button
                type="button"
                onClick={() => applyDemoPersona('SSB-5099', 'analyst123', 'Panitanki Land Port Unit')}
                className={`p-2.5 border rounded-[6px] text-left transition-all flex flex-col justify-between text-xs cursor-pointer ${
                  badgeId === 'SSB-5099'
                    ? 'border-accent bg-accent/10 font-medium text-ink'
                    : 'border-border bg-surface hover:bg-surface-alt text-ink'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-ink font-semibold">Analyst P. Singh</span>
                  <span className="font-mono-code text-[10px] bg-surface-alt px-1 py-0.2 rounded border border-border text-ink-secondary">SSB-5099</span>
                </div>
                <div className="text-[10.5px] text-ink-tertiary">Forensic Analyst · Panitanki</div>
              </button>

              <button
                type="button"
                onClick={() => applyDemoPersona('SSB-0001', 'admin123', 'Raxaul Checkpoint Unit A')}
                className={`p-2.5 border rounded-[6px] text-left transition-all flex flex-col justify-between text-xs cursor-pointer ${
                  badgeId === 'SSB-0001'
                    ? 'border-accent bg-accent/10 font-medium text-ink'
                    : 'border-border bg-surface hover:bg-surface-alt text-ink'
                }`}
              >
                <div className="flex items-center justify-between mb-1">
                  <span className="text-ink font-semibold">Cmdt. M. S. Rawat</span>
                  <span className="font-mono-code text-[10px] bg-surface-alt px-1 py-0.2 rounded border border-border text-ink-secondary">SSB-0001</span>
                </div>
                <div className="text-[10.5px] text-ink-tertiary">Commandant · Admin Control</div>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

