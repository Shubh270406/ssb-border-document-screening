import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { loginOfficer, getCheckpoints } from '../services/api';
import Button from '../components/ui/Button';

export default function LoginPage({ setUser }) {
  const [badgeId, setBadgeId] = useState('SSB-7741');
  const [password, setPassword] = useState('officer123');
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
    setLoading(true);
    try {
      const data = await loginOfficer(badgeId, password);
      const userProfile = {
        ...data.user,
        checkpoint_location: checkpoint || data.user.checkpoint_location || 'Raxaul Checkpoint Unit A',
      };
      setUser(userProfile);
      localStorage.setItem('ssb_officer', JSON.stringify(userProfile));
      navigate('/screening');
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication failed. Please verify badge ID and password.');
    } finally {
      setLoading(false);
    }
  };

  const setDemoAccount = (badge, pass, loc) => {
    setBadgeId(badge);
    setPassword(pass);
    if (loc) setCheckpoint(loc);
  };

  return (
    <div className="min-h-[calc(100vh-56px)] flex items-center justify-center p-4 sm:p-6 bg-surface-subtle">
      <div className="max-w-md w-full bg-surface border border-border rounded-lg p-6 sm:p-8 shadow-sm">
        {/* Header Branding */}
        <div className="text-center mb-6">
          <div className="inline-flex items-center justify-center w-10 h-10 rounded bg-accent text-white font-bold tracking-wider text-xs mb-3 shadow-inner">
            <span>SSB</span>
          </div>

          <h1 className="text-lg font-bold text-ink tracking-tight">
            ECLIPSE Screening Console
          </h1>
          <p className="text-xs text-ink-tertiary mt-0.5">
            Sashastra Seema Bal · SIH26188 Institutional Workstation
          </p>
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-danger mb-4">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="flex flex-col gap-3.5">
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Officer Badge ID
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
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Access Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full p-2 text-xs border border-border rounded bg-surface text-ink outline-none focus:border-accent font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Operational Terminal Checkpoint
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
              Authenticate Station Session
            </Button>
          </div>
        </form>

        {/* Demo Fast-Login Profiles */}
        <div className="mt-6 pt-4 border-t border-border">
          <div className="text-[10px] font-bold text-ink-tertiary uppercase tracking-wider mb-2 text-center">
            Calibrated Demonstration Credentials
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setDemoAccount('SSB-7741', 'officer123', 'Raxaul Checkpoint Unit A')}
              className="p-2.5 border border-border rounded bg-surface-alt hover:bg-border/30 text-left transition-colors flex items-center justify-between text-xs"
            >
              <div>
                <strong className="text-ink">Inspector R. K. Sharma</strong>
                <span className="text-ink-tertiary ml-1.5">(Inspection Officer)</span>
              </div>
              <span className="font-mono text-[11px] text-ink-tertiary">SSB-7741</span>
            </button>

            <button
              type="button"
              onClick={() => setDemoAccount('SSB-8890', 'super123', 'Raxaul Checkpoint Unit A')}
              className="p-2.5 border border-border rounded bg-surface-alt hover:bg-border/30 text-left transition-colors flex items-center justify-between text-xs"
            >
              <div>
                <strong className="text-ink">Deputy Commandant A. Verma</strong>
                <span className="text-ink-tertiary ml-1.5">(Supervisor)</span>
              </div>
              <span className="font-mono text-[11px] text-ink-tertiary">SSB-8890</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
