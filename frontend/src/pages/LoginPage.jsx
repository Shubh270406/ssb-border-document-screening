import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Lock, MapPin, KeyRound, ArrowRight, CheckCircle2 } from 'lucide-react';
import { loginOfficer, getCheckpoints } from '../services/api';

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

  const inputStyle = {
    width: '100%',
    padding: '7px 10px',
    fontSize: '12px',
    border: '1px solid var(--border-hairline)',
    borderRadius: '4px',
    backgroundColor: '#ffffff',
    color: '#0f172a',
    outline: 'none',
    fontFamily: 'var(--font-sans)',
  };

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 48px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '32px 16px',
        backgroundColor: 'var(--canvas-bg)',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <div
        style={{
          maxWidth: '400px',
          width: '100%',
          backgroundColor: '#ffffff',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '28px 24px',
          boxShadow: '0 2px 8px rgba(15, 23, 42, 0.04)',
        }}
      >
        {/* Crest */}
        <div style={{ textAlign: 'center', marginBottom: '20px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '6px',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '10px',
            }}
          >
            <span style={{ fontSize: '11px', fontWeight: 800, letterSpacing: '0.6px', lineHeight: 1 }}>
              SSB
            </span>
            <span style={{ width: '16px', height: '2px', backgroundColor: '#f59e0b', marginTop: '2px', borderRadius: '1px' }} />
          </div>

          <h1 style={{ fontSize: '16px', fontWeight: 700, color: '#0f172a', margin: '0 0 2px', letterSpacing: '-0.02em' }}>
            ECLIPSE Screening Console
          </h1>
          <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0 }}>
            Sashastra Seema Bal · SIH26188 Institutional Access
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: '8px 10px',
              backgroundColor: '#fef2f2',
              border: '1px solid #fecaca',
              borderRadius: '4px',
              fontSize: '11px',
              color: '#b91c1c',
              marginBottom: '14px',
            }}
          >
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
          <div>
            <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '3px' }}>
              Officer Badge ID
            </label>
            <input
              type="text"
              required
              value={badgeId}
              onChange={(e) => setBadgeId(e.target.value)}
              placeholder="e.g. SSB-7741"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '3px' }}>
              Access Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              style={inputStyle}
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '10.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '3px' }}>
              Operational Checkpoint Terminal
            </label>
            <select
              value={checkpoint}
              onChange={(e) => setCheckpoint(e.target.value)}
              style={inputStyle}
            >
              {checkpointsList.map((cp) => (
                <option key={cp.id} value={cp.name}>
                  {cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '8px 12px',
              backgroundColor: '#0f172a',
              color: '#ffffff',
              border: 'none',
              borderRadius: '4px',
              fontSize: '12px',
              fontWeight: 700,
              letterSpacing: '0.3px',
              cursor: 'pointer',
              marginTop: '6px',
            }}
          >
            {loading ? 'Authenticating…' : 'Authenticate Session'}
          </button>
        </form>

        {/* Demo Fast-Login Profiles */}
        <div style={{ marginTop: '20px', paddingTop: '14px', borderTop: '1px solid var(--border-hairline)' }}>
          <div style={{ fontSize: '10px', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.4px', marginBottom: '8px' }}>
            Operational Demonstration Credentials
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
            <button
              type="button"
              onClick={() => setDemoAccount('SSB-7741', 'officer123', 'Raxaul Checkpoint Unit A')}
              style={{
                padding: '6px 8px',
                border: '1px solid var(--border-hairline)',
                borderRadius: '4px',
                backgroundColor: 'var(--surface-neutral)',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '11px',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <strong>Inspector R. K. Sharma</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: '4px' }}>(Officer)</span>
              </div>
              <span className="font-mono-code" style={{ color: 'var(--text-muted)' }}>SSB-7741</span>
            </button>

            <button
              type="button"
              onClick={() => setDemoAccount('SSB-8890', 'super123', 'Raxaul Checkpoint Unit A')}
              style={{
                padding: '6px 8px',
                border: '1px solid var(--border-hairline)',
                borderRadius: '4px',
                backgroundColor: 'var(--surface-neutral)',
                textAlign: 'left',
                cursor: 'pointer',
                fontSize: '11px',
                display: 'flex',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <strong>Deputy Commandant A. Verma</strong>
                <span style={{ color: 'var(--text-muted)', marginLeft: '4px' }}>(Supervisor)</span>
              </div>
              <span className="font-mono-code" style={{ color: 'var(--text-muted)' }}>SSB-8890</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
