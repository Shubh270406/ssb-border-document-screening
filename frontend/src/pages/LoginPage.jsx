import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowRight, Eye, EyeOff, Shield } from 'lucide-react';
import { loginOfficer, getCheckpoints } from '../services/api';
import { getRoleHome } from '../config/roleRouting';
import { useLanguage } from '../context/LanguageContext';
import LanguageToggle from '../components/LanguageToggle';
import ThemeToggle from '../components/ThemeToggle';
import Button from '../components/ui/Button';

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

    if (!password) {
      setError('Password is required for station authentication.');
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
    <div className="min-h-screen flex flex-col bg-surface-subtle text-ink font-sans">
      {/* Top Utility Header */}
      <header className="h-14 bg-surface border-b border-border px-4 sm:px-8 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-2">
          <span className="font-bold text-sm tracking-wider text-ink uppercase">ECLIPSE</span>
          <span className="text-[10px] bg-accent/10 text-accent font-mono px-1.5 py-0.5 rounded border border-accent/20">
            SSB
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
          {/* Header Branding */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-10 h-10 rounded bg-accent text-white font-bold tracking-wider text-xs mb-3 shadow-inner">
              <span>SSB</span>
            </div>

            <h1 className="text-lg font-bold text-ink tracking-tight">
              {t('login.console_title', 'ECLIPSE Screening Console')}
            </h1>
            <p className="text-xs text-ink-tertiary mt-0.5">
              {t('login.workstation_subtitle', 'Sashastra Seema Bal · SIH26188 Institutional Workstation')}
            </p>
          </div>

          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 rounded text-xs text-danger mb-4 flex items-center gap-2">
              <Shield className="w-4 h-4 shrink-0 text-danger" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                {t('login.badge_label', 'Officer Badge ID')}
              </label>
              <input
                type="text"
                required
                value={badgeId}
                onChange={(e) => setBadgeId(e.target.value)}
                placeholder="e.g. SSB-7741"
                className="w-full p-2 text-xs border border-border rounded bg-surface text-ink outline-none focus:border-accent font-mono"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-ink-secondary">
                  {t('login.password_label', 'Access Password')}
                </label>
                <span className="text-[10px] text-ink-tertiary">Required for terminal entry</span>
              </div>
              <div className="relative">
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter officer password"
                  className="w-full p-2 pr-9 text-xs border border-border rounded bg-surface text-ink outline-none focus:border-accent font-mono"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-ink-tertiary hover:text-ink transition-colors"
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                {t('login.checkpoint_label', 'Operational Terminal Checkpoint')}
              </label>
              <select
                value={checkpoint}
                onChange={(e) => setCheckpoint(e.target.value)}
                className="w-full p-2 text-xs border border-border rounded bg-surface text-ink outline-none focus:border-accent"
              >
                {checkpointsList.map((cp) => (
                  <option key={cp.id} value={cp.name}>
                    {cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="mt-2">
              <Button
                type="submit"
                variant="primary"
                size="md"
                fullWidth
                loading={loading}
                icon={ArrowRight}
              >
                {loading ? t('login.authenticating', 'Authenticating...') : t('login.sign_in_button', 'Authenticate Station Session')}
              </Button>
            </div>
          </form>

          <div className="mt-4 pt-3 border-t border-border text-center">
            <Link
              to="/admin/login"
              className="text-[11px] text-ink-tertiary hover:text-ink transition-colors inline-flex items-center justify-center gap-1.5"
            >
              <span>Restricted System Administration?</span>
              <span className="text-accent font-semibold">{t('login.admin_portal_link', 'Admin Login →')}</span>
            </Link>
          </div>

          {/* Prototype & Evaluation Personas Drawer (Explicitly Scoped: DEMO ONLY) */}
          <div className="mt-6 pt-4 border-t border-border">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider">
                {t('login.demo_credentials_title', 'Prototype Evaluation Identifiers')}
              </span>
              <span className="text-[9px] text-amber-700 bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded font-mono font-bold">
                {t('common.demo_only', 'DEMO ONLY')}
              </span>
            </div>
          <p className="text-[10px] text-ink-tertiary mb-2.5 leading-tight">
            Click any evaluation benchmark persona below to pre-fill test credentials. Documented in <code className="font-mono text-ink-secondary">DEMO_CREDENTIALS.md</code>.
          </p>

          <div className="grid grid-cols-1 gap-1.5">
            <button
              type="button"
              onClick={() => applyDemoPersona('SSB-7741', 'officer123', 'Raxaul Checkpoint Unit A')}
              className={`p-2 border rounded text-left transition-all flex items-center justify-between text-xs cursor-pointer ${
                badgeId === 'SSB-7741'
                  ? 'border-accent bg-accent/5 font-medium'
                  : 'border-border bg-surface-alt hover:bg-border/30'
              }`}
            >
              <div>
                <span className="text-ink font-semibold">Inspector R. K. Sharma</span>
                <span className="text-ink-tertiary ml-1.5 text-[10px]">(Officer · Raxaul)</span>
              </div>
              <span className="font-mono text-[10px] bg-surface px-1.5 py-0.5 rounded border border-border text-ink-secondary">SSB-7741</span>
            </button>

            <button
              type="button"
              onClick={() => applyDemoPersona('SSB-1002', 'super123', 'Raniganj Integrated Checkpost')}
              className={`p-2 border rounded text-left transition-all flex items-center justify-between text-xs cursor-pointer ${
                badgeId === 'SSB-1002'
                  ? 'border-accent bg-accent/5 font-medium'
                  : 'border-border bg-surface-alt hover:bg-border/30'
              }`}
            >
              <div>
                <span className="text-ink font-semibold">Asst. Commandant A. Verma</span>
                <span className="text-ink-tertiary ml-1.5 text-[10px]">(Supervisor · Raniganj)</span>
              </div>
              <span className="font-mono text-[10px] bg-surface px-1.5 py-0.5 rounded border border-border text-ink-secondary">SSB-1002</span>
            </button>

            <button
              type="button"
              onClick={() => applyDemoPersona('SSB-5099', 'analyst123', 'Panitanki Land Port Unit')}
              className={`p-2 border rounded text-left transition-all flex items-center justify-between text-xs cursor-pointer ${
                badgeId === 'SSB-5099'
                  ? 'border-accent bg-accent/5 font-medium'
                  : 'border-border bg-surface-alt hover:bg-border/30'
              }`}
            >
              <div>
                <span className="text-ink font-semibold">Senior Analyst P. Singh</span>
                <span className="text-ink-tertiary ml-1.5 text-[10px]">(Analyst · Panitanki)</span>
              </div>
              <span className="font-mono text-[10px] bg-surface px-1.5 py-0.5 rounded border border-border text-ink-secondary">SSB-5099</span>
            </button>

            <button
              type="button"
              onClick={() => applyDemoPersona('SSB-0001', 'admin123', 'Raxaul Checkpoint Unit A')}
              className={`p-2 border rounded text-left transition-all flex items-center justify-between text-xs cursor-pointer ${
                badgeId === 'SSB-0001'
                  ? 'border-accent bg-accent/5 font-medium'
                  : 'border-border bg-surface-alt hover:bg-border/30'
              }`}
            >
              <div>
                <span className="text-ink font-semibold">Commandant M. S. Rawat</span>
                <span className="text-ink-tertiary ml-1.5 text-[10px]">(Admin · Control Plane)</span>
              </div>
              <span className="font-mono text-[10px] bg-surface px-1.5 py-0.5 rounded border border-border text-ink-secondary">SSB-0001</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  </div>
);
}
