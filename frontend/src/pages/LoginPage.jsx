import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Shield, Lock, MapPin, KeyRound, ArrowRight } from 'lucide-react';
import { loginOfficer, getCheckpoints } from '../services/api';

export default function LoginPage({ setUser }) {
  const [badgeId, setBadgeId] = useState('SSB-7741');
  const [password, setPassword] = useState('officer123');
  const [checkpoint, setCheckpoint] = useState('Raxaul Checkpoint Unit A');
  const [checkpointsList, setCheckpointsList] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showDemoProfiles, setShowDemoProfiles] = useState(true);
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
      navigate('/dashboard');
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
    padding: '8px 12px',
    fontSize: '12.5px',
    border: '1px solid var(--border-hairline)',
    borderRadius: '4px',
    backgroundColor: '#ffffff',
    color: 'var(--text-main)',
    outline: 'none',
    fontFamily: 'var(--font-sans)',
  };

  return (
    <div
      style={{
        minHeight: 'calc(100vh - 52px)',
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
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          padding: '32px 28px',
          boxShadow: '0 2px 10px rgba(16, 24, 40, 0.05)',
        }}
      >
        {/* Branding Crest */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <div
            style={{
              width: '42px',
              height: '42px',
              borderRadius: '8px',
              backgroundColor: 'var(--navy-accent)',
              color: '#ffffff',
              display: 'inline-flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: '12px',
              boxShadow: '0 2px 6px rgba(30, 58, 95, 0.2)',
            }}
          >
            <span style={{ fontSize: '12px', fontWeight: 800, letterSpacing: '0.8px', lineHeight: 1 }}>
              SSB
            </span>
            <span style={{ width: '18px', height: '2px', backgroundColor: '#f59e0b', marginTop: '3px', borderRadius: '1px' }} />
          </div>

          <h1 style={{ fontSize: '17px', fontWeight: 700, color: 'var(--text-main)', margin: '0 0 3px', letterSpacing: '-0.02em' }}>
            ECLIPSE Console
          </h1>
          <p style={{ fontSize: '11.5px', color: 'var(--text-muted)', margin: 0, textTransform: 'uppercase', letterSpacing: '0.4px', fontWeight: 600 }}>
            Sashastra Seema Bal · MHA Border Workstation
          </p>
        </div>

        {error && (
          <div
            style={{
              padding: '9px 12px',
              backgroundColor: 'var(--status-red-bg)',
              border: '1px solid var(--status-red-border)',
              borderRadius: '4px',
              color: 'var(--status-red-text)',
              fontSize: '11.5px',
              marginBottom: '14px',
              display: 'flex',
              alignItems: 'center',
              gap: '6px',
            }}
          >
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleLogin}>
          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '4px' }}>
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

          <div style={{ marginBottom: '14px' }}>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '4px' }}>
              Access Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter secure credentials"
              style={inputStyle}
            />
          </div>

          <div style={{ marginBottom: '18px' }}>
            <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '4px' }}>
              Designated Border Checkpoint
            </label>
            <select
              value={checkpoint}
              onChange={(e) => setCheckpoint(e.target.value)}
              style={{ ...inputStyle, cursor: 'pointer' }}
            >
              {checkpointsList.map((cp) => (
                <option key={cp.id} value={cp.name || cp.location}>
                  {cp.checkpoint_code ? `${cp.checkpoint_code} — ${cp.name}` : cp.name || cp.location}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '10px 16px',
              fontSize: '13px',
              fontWeight: 600,
              backgroundColor: 'var(--navy-accent)',
              color: '#ffffff',
              border: 'none',
              borderRadius: '4px',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '6px',
              boxShadow: '0 1px 2px rgba(16, 24, 40, 0.08)',
              transition: 'all 120ms ease',
            }}
          >
            <span>{loading ? 'Authenticating…' : 'Sign In to Workstation'}</span>
            {!loading && <ArrowRight style={{ width: '13px', height: '13px' }} />}
          </button>
        </form>

        {/* Demo profiles */}
        <div style={{ marginTop: '20px', paddingTop: '16px', borderTop: '1px solid var(--border-hairline)' }}>
          <button
            type="button"
            onClick={() => setShowDemoProfiles(!showDemoProfiles)}
            style={{
              width: '100%',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 0,
              fontSize: '11px',
              fontWeight: 600,
              color: 'var(--text-muted)',
              marginBottom: '8px',
            }}
          >
            <span>Demo Officer Profiles</span>
            <span style={{ fontSize: '10px' }}>{showDemoProfiles ? '▲' : '▼'}</span>
          </button>

          {showDemoProfiles && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
              {[
                { label: 'Border Officer', badge: 'SSB-7741', pass: 'officer123', loc: 'Raxaul Checkpoint Unit A' },
                { label: 'Supervisor', badge: 'SSB-1002', pass: 'super123', loc: 'Raniganj Integrated Checkpost' },
                { label: 'Senior Analyst', badge: 'SSB-5099', pass: 'analyst123', loc: 'Panitanki Land Port Unit' },
                { label: 'Commandant', badge: 'SSB-0001', pass: 'admin123', loc: 'Raxaul Checkpoint Unit A' },
              ].map((persona) => (
                <button
                  key={persona.badge}
                  type="button"
                  onClick={() => setDemoAccount(persona.badge, persona.pass, persona.loc)}
                  style={{
                    textAlign: 'left',
                    padding: '6px 10px',
                    border: '1px solid var(--border-hairline)',
                    borderRadius: '4px',
                    backgroundColor: '#fbfcfd',
                    cursor: 'pointer',
                    fontSize: '11px',
                    color: 'var(--text-body)',
                    fontFamily: 'var(--font-sans)',
                    transition: 'all 120ms ease',
                  }}
                  onMouseEnter={(e) => (e.currentTarget.style.backgroundColor = 'var(--navy-accent-light)')}
                  onMouseLeave={(e) => (e.currentTarget.style.backgroundColor = '#fbfcfd')}
                >
                  <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>{persona.label}</div>
                  <div className="font-mono-code" style={{ fontSize: '10px', color: 'var(--text-muted)' }}>
                    {persona.badge}
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div style={{ textAlign: 'center', marginTop: '16px', fontSize: '10.5px', color: 'var(--text-muted)' }}>
          Local Edge Security · 100% On-Device Processing · No Cloud Leakage
        </div>
      </div>
    </div>
  );
}
