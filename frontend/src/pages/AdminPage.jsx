import React, { useState, useEffect } from 'react';
import {
  Users,
  MapPin,
  ShieldAlert,
  Sliders,
  Plus,
  Search,
  CheckCircle2,
  AlertTriangle,
  X,
  Lock,
} from 'lucide-react';
import {
  getOfficers,
  getCheckpoints,
  getBlacklistDocuments,
  addBlacklistDocument,
} from '../services/api';
import PageHeader from '../components/PageHeader';

export default function AdminPage({ user }) {
  const [activeTab, setActiveTab] = useState('officers'); // 'officers' | 'checkpoints' | 'blacklist' | 'rules'
  const [officers, setOfficers] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [blacklist, setBlacklist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  // Add Blacklist Modal
  const [showAddBlacklistModal, setShowAddBlacklistModal] = useState(false);
  const [blDocType, setBlDocType] = useState('PASSPORT');
  const [blDocNumber, setBlDocNumber] = useState('');
  const [blHolderName, setBlHolderName] = useState('');
  const [blReason, setBlReason] = useState('');
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadData = async () => {
    setLoading(true);
    try {
      const [offData, cpData, blData] = await Promise.all([
        getOfficers().catch(() => []),
        getCheckpoints().catch(() => []),
        getBlacklistDocuments().catch(() => []),
      ]);
      setOfficers(offData || []);
      setCheckpoints(cpData || []);
      setBlacklist(blData || []);
    } catch (err) {
      console.warn('Admin data load fallback:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAddBlacklistSubmit = async (e) => {
    e.preventDefault();
    if (!blDocNumber.trim() || !blReason.trim()) {
      setModalError('Document number and reason are mandatory.');
      return;
    }
    setModalSubmitting(true);
    setModalError('');
    try {
      await addBlacklistDocument({
        document_type: blDocType,
        document_number: blDocNumber.trim(),
        holder_name: blHolderName.trim() || null,
        reason: blReason.trim(),
      });
      setShowAddBlacklistModal(false);
      setBlDocNumber('');
      setBlHolderName('');
      setBlReason('');
      loadData();
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to register blacklisted record.');
    } finally {
      setModalSubmitting(false);
    }
  };

  const tabs = [
    { id: 'officers', label: 'Officers Directory', icon: Users, count: officers.length },
    { id: 'checkpoints', label: 'Border Checkpoints', icon: MapPin, count: checkpoints.length },
    { id: 'blacklist', label: 'Watchlist / Blacklist Registry', icon: ShieldAlert, count: blacklist.length },
    { id: 'rules', label: 'Screening Rules & Thresholds', icon: Sliders },
  ];

  return (
    <div
      style={{
        maxWidth: '1360px',
        margin: '0 auto',
        padding: '24px 24px 48px',
        fontFamily: 'var(--font-sans)',
      }}
    >
      <PageHeader
        title="Administration & Master Configurations"
        subtitle="Operational directory, checkpoint deployment topology, and law enforcement reference watchlists"
      />

      {/* Segmented Workspace Navigation Bar */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-hairline)',
          marginBottom: '20px',
          gap: '4px',
        }}
      >
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => {
                setActiveTab(tab.id);
                setSearchQuery('');
              }}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '8px',
                padding: '9px 16px',
                fontSize: '12.5px',
                fontWeight: isActive ? 600 : 500,
                color: isActive ? 'var(--navy-accent)' : 'var(--text-muted)',
                backgroundColor: isActive ? 'var(--surface-white)' : 'transparent',
                border: '1px solid',
                borderColor: isActive ? 'var(--border-hairline) var(--border-hairline) var(--surface-white) var(--border-hairline)' : 'transparent',
                borderRadius: '5px 5px 0 0',
                cursor: 'pointer',
                marginBottom: '-1px',
                transition: 'all 120ms ease',
              }}
            >
              <Icon style={{ width: '13px', height: '13px' }} />
              <span>{tab.label}</span>
              {tab.count != null && (
                <span
                  style={{
                    fontSize: '10.5px',
                    fontWeight: 600,
                    padding: '1px 5px',
                    borderRadius: '10px',
                    backgroundColor: isActive ? 'var(--navy-accent-light)' : 'var(--surface-neutral)',
                    color: isActive ? 'var(--navy-accent)' : 'var(--text-muted)',
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Main Container */}
      <div
        style={{
          backgroundColor: 'var(--surface-white)',
          border: '1px solid var(--border-hairline)',
          borderRadius: '6px',
          overflow: 'hidden',
        }}
      >
        {/* ========================================================= */}
        {/* TAB 1: OFFICERS DIRECTORY                                 */}
        {/* ========================================================= */}
        {activeTab === 'officers' && (
          <div>
            <div
              style={{
                padding: '12px 20px',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '280px', padding: '4px 10px', backgroundColor: '#fbfcfd', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}>
                <Search style={{ width: '13px', height: '13px', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search officers by name, badge ID…"
                  style={{ border: 'none', background: 'none', outline: 'none', fontSize: '12px', width: '100%', fontFamily: 'var(--font-sans)' }}
                />
              </div>

              <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Authorized SSB Personnel · Encrypted Key Credentials
              </div>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--surface-neutral)', borderBottom: '1px solid var(--border-hairline)' }}>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>BADGE ID</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>FULL NAME</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>ROLE / RANK</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>ASSIGNED CHECKPOINT</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {officers
                    .filter((o) => {
                      if (!searchQuery) return true;
                      const q = searchQuery.toLowerCase();
                      return (
                        (o.badge_id && o.badge_id.toLowerCase().includes(q)) ||
                        (o.full_name && o.full_name.toLowerCase().includes(q)) ||
                        (o.role && o.role.toLowerCase().includes(q))
                      );
                    })
                    .map((off) => (
                      <tr key={off.id || off.badge_id} style={{ borderBottom: '1px solid var(--border-hairline)' }}>
                        <td style={{ padding: '10px 16px' }}>
                          <span className="font-mono-code" style={{ fontSize: '12px', fontWeight: 600, color: 'var(--navy-accent)' }}>
                            {off.badge_id}
                          </span>
                        </td>
                        <td style={{ padding: '10px 16px', fontWeight: 600, color: 'var(--text-main)' }}>
                          {off.full_name}
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          <span style={{ fontSize: '10.5px', fontWeight: 600, padding: '2px 7px', borderRadius: '3px', backgroundColor: off.role === 'SUPERVISOR' || off.role === 'ADMIN' ? 'var(--navy-accent-light)' : 'var(--surface-neutral)', color: off.role === 'SUPERVISOR' || off.role === 'ADMIN' ? 'var(--navy-accent)' : 'var(--text-body)' }}>
                            {off.role || 'OFFICER'}
                          </span>
                        </td>
                        <td style={{ padding: '10px 16px', color: 'var(--text-body)' }}>
                          {off.checkpoint_location || 'Raxaul Checkpoint Unit A'}
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#166534', fontWeight: 600 }}>
                            <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
                            <span>ACTIVE</span>
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: CHECKPOINTS                                        */}
        {/* ========================================================= */}
        {activeTab === 'checkpoints' && (
          <div>
            <div style={{ padding: '12px 20px', borderBottom: '1px solid var(--border-hairline)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)' }}>
                Registered Border Checkpoints & Screening Posts
              </span>
              <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                Indo-Nepal & Indo-Bhutan Frontier Land Ports
              </span>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--surface-neutral)', borderBottom: '1px solid var(--border-hairline)' }}>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>UNIT CODE</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>CHECKPOINT NAME</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>LOCATION / SECTOR</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>OPERATIONAL STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {checkpoints.map((cp) => (
                    <tr key={cp.id} style={{ borderBottom: '1px solid var(--border-hairline)' }}>
                      <td style={{ padding: '10px 16px' }}>
                        <span className="font-mono-code" style={{ fontSize: '11.5px', fontWeight: 600, color: 'var(--navy-accent)' }}>
                          {cp.checkpoint_code || `CP-0${cp.id}`}
                        </span>
                      </td>
                      <td style={{ padding: '10px 16px', fontWeight: 600, color: 'var(--text-main)' }}>
                        {cp.name}
                      </td>
                      <td style={{ padding: '10px 16px', color: 'var(--text-muted)' }}>
                        {cp.location || 'Border Crossing Facility'}
                      </td>
                      <td style={{ padding: '10px 16px' }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '11px', color: '#166534', fontWeight: 600 }}>
                          <span style={{ width: '5px', height: '5px', borderRadius: '50%', backgroundColor: '#22c55e' }} />
                          <span>OPERATIONAL</span>
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: WATCHLIST / BLACKLIST REGISTRY                     */}
        {/* ========================================================= */}
        {activeTab === 'blacklist' && (
          <div>
            <div
              style={{
                padding: '12px 20px',
                borderBottom: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: '12px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', width: '280px', padding: '4px 10px', backgroundColor: '#fbfcfd', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}>
                <Search style={{ width: '13px', height: '13px', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by doc number or name…"
                  style={{ border: 'none', background: 'none', outline: 'none', fontSize: '12px', width: '100%', fontFamily: 'var(--font-sans)' }}
                />
              </div>

              <button
                onClick={() => setShowAddBlacklistModal(true)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 14px',
                  fontSize: '12px',
                  fontWeight: 600,
                  backgroundColor: 'var(--navy-accent)',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '4px',
                  cursor: 'pointer',
                }}
              >
                <Plus style={{ width: '13px', height: '13px' }} />
                <span>Register Flagged Document</span>
              </button>
            </div>

            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse', fontSize: '12px' }}>
                <thead>
                  <tr style={{ backgroundColor: 'var(--surface-neutral)', borderBottom: '1px solid var(--border-hairline)' }}>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>DOC TYPE</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>DOCUMENT NUMBER</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>HOLDER NAME</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>STATUTORY REASON / NOTICE</th>
                    <th style={{ padding: '9px 16px', fontWeight: 600, color: 'var(--text-muted)', fontSize: '11px' }}>DATE FLAGGED</th>
                  </tr>
                </thead>
                <tbody>
                  {blacklist
                    .filter((b) => {
                      if (!searchQuery) return true;
                      const q = searchQuery.toLowerCase();
                      return (
                        (b.document_number && b.document_number.toLowerCase().includes(q)) ||
                        (b.holder_name && b.holder_name.toLowerCase().includes(q)) ||
                        (b.reason && b.reason.toLowerCase().includes(q))
                      );
                    })
                    .map((item) => (
                      <tr key={item.id} style={{ borderBottom: '1px solid var(--border-hairline)' }}>
                        <td style={{ padding: '10px 16px', fontWeight: 600, color: 'var(--text-main)' }}>
                          {item.document_type}
                        </td>
                        <td style={{ padding: '10px 16px' }}>
                          <span className="font-mono-code" style={{ fontSize: '11.5px', fontWeight: 600, color: '#991b1b' }}>
                            {item.document_number}
                          </span>
                        </td>
                        <td style={{ padding: '10px 16px', color: 'var(--text-body)' }}>
                          {item.holder_name || '—'}
                        </td>
                        <td style={{ padding: '10px 16px', color: '#7f1d1d', fontWeight: 500 }}>
                          {item.reason}
                        </td>
                        <td style={{ padding: '10px 16px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                          <span className="font-mono-code">
                            {new Date(item.flagged_at).toLocaleDateString()}
                          </span>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 4: SCREENING RULES & THRESHOLDS                       */}
        {/* ========================================================= */}
        {activeTab === 'rules' && (
          <div style={{ padding: '24px' }}>
            <div style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-main)', marginBottom: '4px' }}>
              Operational Scoring Thresholds & Algorithm Parameters
            </div>
            <div style={{ fontSize: '11.5px', color: 'var(--text-muted)', marginBottom: '18px' }}>
              Calibrated multi-engine decision boundaries for automated identity screening
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
              <div style={{ padding: '14px 16px', backgroundColor: '#fbfcfd', borderRadius: '5px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>Facial Match Threshold</span>
                  <span className="font-mono-code tabular-nums" style={{ fontSize: '12px', fontWeight: 700, color: '#166534' }}>70.0%</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Scores ≥ 70% indicate facial identity match. Scores &lt; 70% generate biometric discrepancy flags.
                </div>
              </div>

              <div style={{ padding: '14px 16px', backgroundColor: '#fbfcfd', borderRadius: '5px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>Forensic Tamper Sensitivity</span>
                  <span className="font-mono-code tabular-nums" style={{ fontSize: '12px', fontWeight: 700, color: '#92400e' }}>50.0 / 100</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  ELA compression variance & boundary discontinuity index triggering visual heatmap review.
                </div>
              </div>

              <div style={{ padding: '14px 16px', backgroundColor: '#fbfcfd', borderRadius: '5px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>Composite High-Risk Threshold</span>
                  <span className="font-mono-code tabular-nums" style={{ fontSize: '12px', fontWeight: 700, color: '#991b1b' }}>65.0 / 100</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Overall calculated risk ≥ 65 mandates secondary bay escalation or border denial notice.
                </div>
              </div>

              <div style={{ padding: '14px 16px', backgroundColor: '#fbfcfd', borderRadius: '5px', border: '1px solid var(--border-hairline)' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-main)' }}>Cryptographic Chaining</span>
                  <span className="font-mono-code" style={{ fontSize: '12px', fontWeight: 700, color: 'var(--navy-accent)' }}>SHA-256</span>
                </div>
                <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
                  Sequential parent digest linkage prevents retroactive ledger modification or record deletion.
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ADD BLACKLIST RECORD MODAL */}
      {showAddBlacklistModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 50,
            backgroundColor: 'rgba(16, 24, 40, 0.65)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
            backdropFilter: 'blur(2px)',
          }}
        >
          <div
            style={{
              backgroundColor: 'var(--surface-white)',
              borderRadius: '6px',
              border: '1px solid var(--border-hairline)',
              maxWidth: '460px',
              width: '100%',
              padding: '24px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
              fontFamily: 'var(--font-sans)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px', paddingBottom: '10px', borderBottom: '1px solid var(--border-hairline)' }}>
              <h3 style={{ fontSize: '15px', fontWeight: 700, color: 'var(--text-main)', margin: 0 }}>
                Register Watchlist / Blacklist Document
              </h3>
              <button
                onClick={() => setShowAddBlacklistModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X style={{ width: '16px', height: '16px' }} />
              </button>
            </div>

            <form onSubmit={handleAddBlacklistSubmit}>
              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '4px' }}>
                  Document Type *
                </label>
                <select
                  value={blDocType}
                  onChange={(e) => setBlDocType(e.target.value)}
                  style={{ width: '100%', padding: '7px 10px', fontSize: '12px', border: '1px solid var(--border-hairline)', borderRadius: '4px', outline: 'none', fontFamily: 'var(--font-sans)', backgroundColor: '#fff' }}
                >
                  <option value="PASSPORT">Passport</option>
                  <option value="AADHAAR">Aadhaar Card</option>
                  <option value="DRIVING_LICENCE">Driving Licence</option>
                  <option value="VOTER_ID">Voter ID</option>
                </select>
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '4px' }}>
                  Document Number *
                </label>
                <input
                  type="text"
                  required
                  value={blDocNumber}
                  onChange={(e) => setBlDocNumber(e.target.value)}
                  placeholder="e.g. Z9982341 or 12-digit Aadhaar"
                  style={{ width: '100%', padding: '7px 10px', fontSize: '12px', border: '1px solid var(--border-hairline)', borderRadius: '4px', outline: 'none', fontFamily: 'var(--font-sans)' }}
                />
              </div>

              <div style={{ marginBottom: '12px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '4px' }}>
                  Holder Name (Optional)
                </label>
                <input
                  type="text"
                  value={blHolderName}
                  onChange={(e) => setBlHolderName(e.target.value)}
                  placeholder="Full name if known"
                  style={{ width: '100%', padding: '7px 10px', fontSize: '12px', border: '1px solid var(--border-hairline)', borderRadius: '4px', outline: 'none', fontFamily: 'var(--font-sans)' }}
                />
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ display: 'block', fontSize: '11.5px', fontWeight: 600, color: 'var(--text-body)', marginBottom: '4px' }}>
                  Statutory Reason / Law Enforcement Directive *
                </label>
                <textarea
                  rows={2}
                  required
                  value={blReason}
                  onChange={(e) => setBlReason(e.target.value)}
                  placeholder="e.g. Reported stolen passport / Interpol diff #4481"
                  style={{ width: '100%', padding: '7px 10px', fontSize: '12px', border: '1px solid var(--border-hairline)', borderRadius: '4px', outline: 'none', fontFamily: 'var(--font-sans)', resize: 'vertical' }}
                />
              </div>

              {modalError && (
                <div style={{ marginBottom: '12px', color: '#991b1b', fontSize: '11.5px', fontWeight: 500 }}>
                  {modalError}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
                <button
                  type="button"
                  onClick={() => setShowAddBlacklistModal(false)}
                  style={{ padding: '7px 16px', fontSize: '12px', fontWeight: 500, backgroundColor: 'var(--surface-white)', border: '1px solid var(--border-hairline)', borderRadius: '4px', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  style={{ padding: '7px 18px', fontSize: '12px', fontWeight: 600, backgroundColor: '#991b1b', color: '#ffffff', border: 'none', borderRadius: '4px', cursor: modalSubmitting ? 'not-allowed' : 'pointer' }}
                >
                  {modalSubmitting ? 'Registering…' : 'Register to Watchlist'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
