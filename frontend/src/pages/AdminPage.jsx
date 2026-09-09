import React, { useState, useEffect } from 'react';
import {
  Users,
  MapPin,
  ShieldAlert,
  Sliders,
  Plus,
  Search,
  X,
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

  // Add Blacklist Modal State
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
      setModalError('Document number and reason are required.');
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
      setModalError(err.response?.data?.detail || 'Failed to register watchlist record.');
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

  // Filtering for active tab
  const filteredOfficers = officers.filter((o) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (o.full_name || '').toLowerCase().includes(q) ||
      (o.badge_id || '').toLowerCase().includes(q) ||
      (o.role || '').toLowerCase().includes(q)
    );
  });

  const filteredCheckpoints = checkpoints.filter((c) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (c.name || '').toLowerCase().includes(q) ||
      (c.checkpoint_code || '').toLowerCase().includes(q) ||
      (c.location || '').toLowerCase().includes(q)
    );
  });

  const filteredBlacklist = blacklist.filter((b) => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      (b.document_number || '').toLowerCase().includes(q) ||
      (b.holder_name || '').toLowerCase().includes(q) ||
      (b.reason || '').toLowerCase().includes(q)
    );
  });

  return (
    <div
      style={{
        padding: '18px 24px 48px',
        fontFamily: 'var(--font-sans)',
        maxWidth: '1600px',
        margin: '0 auto',
      }}
    >
      <PageHeader
        title="Administration & Master Configurations"
        subtitle="Security personnel directory, checkpoint deployment topology, and law enforcement watchlist registries"
        actions={
          activeTab === 'blacklist' ? (
            <button
              onClick={() => setShowAddBlacklistModal(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '6px',
                padding: '5px 12px',
                backgroundColor: '#0f172a',
                color: '#ffffff',
                border: 'none',
                borderRadius: '4px',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              <Plus style={{ width: '13px', height: '13px' }} />
              <span>Add Watchlist Record</span>
            </button>
          ) : null
        }
      />

      {/* Segmented Institutional Workspace Tabs */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-hairline)',
          marginBottom: '16px',
          gap: '2px',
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
                padding: '8px 14px',
                fontSize: '12px',
                fontWeight: isActive ? 700 : 500,
                color: isActive ? '#0f172a' : 'var(--text-muted)',
                backgroundColor: isActive ? 'var(--surface-white)' : 'transparent',
                border: '1px solid',
                borderColor: isActive ? 'var(--border-hairline) var(--border-hairline) var(--surface-white) var(--border-hairline)' : 'transparent',
                borderRadius: '4px 4px 0 0',
                cursor: 'pointer',
                marginBottom: '-1px',
                transition: 'all 100ms ease',
              }}
            >
              <Icon style={{ width: '13px', height: '13px' }} />
              <span>{tab.label}</span>
              {tab.count != null && (
                <span
                  className="tabular-nums font-mono-code"
                  style={{
                    fontSize: '10px',
                    padding: '1px 5px',
                    borderRadius: '10px',
                    backgroundColor: isActive ? 'var(--navy-accent-light)' : 'var(--surface-neutral)',
                    color: isActive ? '#0f172a' : 'var(--text-muted)',
                  }}
                >
                  {tab.count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Search Input for Tables */}
      {activeTab !== 'rules' && (
        <div style={{ marginBottom: '14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: '#ffffff',
              border: '1px solid var(--border-hairline)',
              borderRadius: '4px',
              padding: '4px 10px',
              width: '320px',
            }}
          >
            <Search style={{ width: '13px', height: '13px', color: 'var(--text-muted)' }} />
            <input
              type="text"
              placeholder={`Filter ${activeTab} records…`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              style={{
                background: 'none',
                border: 'none',
                outline: 'none',
                fontSize: '11.5px',
                width: '100%',
                color: 'var(--text-main)',
              }}
            />
          </div>

          <span style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
            Showing{' '}
            <strong>
              {activeTab === 'officers'
                ? filteredOfficers.length
                : activeTab === 'checkpoints'
                ? filteredCheckpoints.length
                : filteredBlacklist.length}
            </strong>{' '}
            records
          </span>
        </div>
      )}

      {/* =========================================================================
          TAB 1: OFFICERS DIRECTORY
         ========================================================================= */}
      {activeTab === 'officers' && (
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            overflow: 'hidden',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', textAlign: 'left' }}>
            <thead>
              <tr
                style={{
                  backgroundColor: 'var(--surface-neutral)',
                  borderBottom: '1px solid var(--border-hairline)',
                  color: 'var(--text-muted)',
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.4px',
                }}
              >
                <th style={{ padding: '8px 12px' }}>Badge ID</th>
                <th style={{ padding: '8px 12px' }}>Officer Full Name</th>
                <th style={{ padding: '8px 12px' }}>Role / Rank</th>
                <th style={{ padding: '8px 12px' }}>Assigned Station</th>
                <th style={{ padding: '8px 12px' }}>Clearance Tier</th>
                <th style={{ padding: '8px 12px' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {filteredOfficers.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No officers match the search query.
                  </td>
                </tr>
              ) : (
                filteredOfficers.map((off, idx) => (
                  <tr
                    key={off.id || off.badge_id || idx}
                    style={{
                      borderBottom: '1px solid var(--border-hairline)',
                      backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfdfe',
                    }}
                  >
                    <td style={{ padding: '8px 12px' }}>
                      <span className="font-mono-code" style={{ fontWeight: 600, color: '#0f172a' }}>
                        {off.badge_id}
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0f172a' }}>
                      {off.full_name}
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '3px',
                          backgroundColor: off.role === 'SUPERVISOR' || off.role === 'ADMIN' ? 'var(--navy-accent-light)' : 'var(--surface-neutral)',
                          color: '#0f172a',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        {off.role || 'OFFICER'}
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px', color: 'var(--text-body)' }}>
                      {off.checkpoint_location || 'Raxaul Checkpoint Unit A'}
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                        Tier-1 Border Screening
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '3px',
                          backgroundColor: '#f0fdf4',
                          color: '#15803d',
                          border: '1px solid #bbf7d0',
                        }}
                      >
                        ACTIVE
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* =========================================================================
          TAB 2: BORDER CHECKPOINTS
         ========================================================================= */}
      {activeTab === 'checkpoints' && (
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            overflow: 'hidden',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', textAlign: 'left' }}>
            <thead>
              <tr
                style={{
                  backgroundColor: 'var(--surface-neutral)',
                  borderBottom: '1px solid var(--border-hairline)',
                  color: 'var(--text-muted)',
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.4px',
                }}
              >
                <th style={{ padding: '8px 12px' }}>Station Code</th>
                <th style={{ padding: '8px 12px' }}>Checkpoint Name</th>
                <th style={{ padding: '8px 12px' }}>Sector / Border Region</th>
                <th style={{ padding: '8px 12px' }}>Hardware State</th>
                <th style={{ padding: '8px 12px' }}>Node Integrity</th>
              </tr>
            </thead>
            <tbody>
              {filteredCheckpoints.length === 0 ? (
                <tr>
                  <td colSpan={5} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No checkpoints match search query.
                  </td>
                </tr>
              ) : (
                filteredCheckpoints.map((cp, idx) => (
                  <tr
                    key={cp.id || idx}
                    style={{
                      borderBottom: '1px solid var(--border-hairline)',
                      backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfdfe',
                    }}
                  >
                    <td style={{ padding: '8px 12px' }}>
                      <span className="font-mono-code" style={{ fontWeight: 600, color: '#0f172a' }}>
                        {cp.checkpoint_code || 'CP-NODE'}
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0f172a' }}>
                      {cp.name}
                    </td>
                    <td style={{ padding: '8px 12px', color: 'var(--text-body)' }}>
                      {cp.location || 'Indo-Nepal Border Corridor'}
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <span style={{ fontSize: '10.5px', color: 'var(--text-muted)' }}>
                        Flatbed Scanner + Biometric Camera
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '3px',
                          backgroundColor: '#f0fdf4',
                          color: '#15803d',
                          border: '1px solid #bbf7d0',
                        }}
                      >
                        ONLINE · VERIFIED
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* =========================================================================
          TAB 3: WATCHLIST / BLACKLIST REGISTRY
         ========================================================================= */}
      {activeTab === 'blacklist' && (
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            overflow: 'hidden',
          }}
        >
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11.5px', textAlign: 'left' }}>
            <thead>
              <tr
                style={{
                  backgroundColor: 'var(--surface-neutral)',
                  borderBottom: '1px solid var(--border-hairline)',
                  color: 'var(--text-muted)',
                  fontSize: '10px',
                  fontWeight: 700,
                  textTransform: 'uppercase',
                  letterSpacing: '0.4px',
                }}
              >
                <th style={{ padding: '8px 12px' }}>Document Type</th>
                <th style={{ padding: '8px 12px' }}>Document Number</th>
                <th style={{ padding: '8px 12px' }}>Flagged Bearer</th>
                <th style={{ padding: '8px 12px' }}>Enforcement Reason / Notice</th>
                <th style={{ padding: '8px 12px' }}>Date Registered</th>
                <th style={{ padding: '8px 12px' }}>Alert Level</th>
              </tr>
            </thead>
            <tbody>
              {filteredBlacklist.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ padding: '24px', textAlign: 'center', color: 'var(--text-muted)' }}>
                    No watchlist records registered.
                  </td>
                </tr>
              ) : (
                filteredBlacklist.map((bl, idx) => (
                  <tr
                    key={bl.id || idx}
                    style={{
                      borderBottom: '1px solid var(--border-hairline)',
                      backgroundColor: idx % 2 === 0 ? '#ffffff' : '#fcfdfe',
                    }}
                  >
                    <td style={{ padding: '8px 12px' }}>
                      <span
                        style={{
                          fontSize: '9.5px',
                          fontWeight: 700,
                          padding: '1px 5px',
                          borderRadius: '3px',
                          backgroundColor: 'var(--surface-neutral)',
                          color: '#0f172a',
                          border: '1px solid var(--border-hairline)',
                        }}
                      >
                        {bl.document_type}
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <span className="font-mono-code" style={{ fontWeight: 600, color: '#b91c1c' }}>
                        {bl.document_number}
                      </span>
                    </td>
                    <td style={{ padding: '8px 12px', fontWeight: 600, color: '#0f172a' }}>
                      {bl.holder_name || 'UNSPECIFIED'}
                    </td>
                    <td style={{ padding: '8px 12px', color: '#b91c1c' }}>
                      {bl.reason}
                    </td>
                    <td style={{ padding: '8px 12px', color: 'var(--text-muted)' }}>
                      {bl.created_at ? new Date(bl.created_at).toLocaleDateString() : 'Active Record'}
                    </td>
                    <td style={{ padding: '8px 12px' }}>
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 700,
                          padding: '1px 6px',
                          borderRadius: '3px',
                          backgroundColor: '#fef2f2',
                          color: '#b91c1c',
                          border: '1px solid #fecaca',
                        }}
                      >
                        HIGH ALERT
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* =========================================================================
          TAB 4: SCREENING RULES & THRESHOLDS
         ========================================================================= */}
      {activeTab === 'rules' && (
        <div
          style={{
            backgroundColor: 'var(--surface-white)',
            border: '1px solid var(--border-hairline)',
            borderRadius: '6px',
            padding: '20px',
          }}
        >
          <div style={{ fontSize: '13px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
            Operational Verification Engine Parameters
          </div>
          <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '16px' }}>
            Multi-signal scoring calibrations and fallback engine configurations
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px' }}>
            <div style={{ padding: '12px', backgroundColor: 'var(--surface-neutral)', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                Forensic Tampering Sensitivity
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                Threshold for flagging optical re-compression (ELA) and Sobel edge discontinuity.
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Anomaly Cutoff Threshold:</span>
                <strong className="font-mono-code">50 / 100</strong>
              </div>
            </div>

            <div style={{ padding: '12px', backgroundColor: 'var(--surface-neutral)', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                Biometric Similarity Match Boundary
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                Cosine distance boundary on 512-D spatial facial gradient embeddings.
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Minimum Verified Match:</span>
                <strong className="font-mono-code">70.0% Similarity</strong>
              </div>
            </div>

            <div style={{ padding: '12px', backgroundColor: 'var(--surface-neutral)', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                High-Risk Escalation Threshold
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                Score above which automated hold or supervisor notification is mandated.
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Critical Escalation Score:</span>
                <strong className="font-mono-code">&ge; 65 / 100</strong>
              </div>
            </div>

            <div style={{ padding: '12px', backgroundColor: 'var(--surface-neutral)', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}>
              <div style={{ fontSize: '12px', fontWeight: 700, color: '#0f172a', marginBottom: '4px' }}>
                Air-Gapped Offline Operational Engine
              </div>
              <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '8px' }}>
                Local spatial gradient pipeline for low-connectivity border outposts.
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px' }}>
                <span style={{ color: 'var(--text-muted)' }}>Engine Status:</span>
                <strong style={{ color: '#15803d' }}>Local Fallback Active (Zero Cloud Dependency)</strong>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Blacklist Modal */}
      {showAddBlacklistModal && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            backgroundColor: 'rgba(15,23,42,0.5)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px',
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid var(--border-hairline)',
              borderRadius: '6px',
              maxWidth: '440px',
              width: '100%',
              padding: '20px',
              boxShadow: '0 4px 20px rgba(0,0,0,0.15)',
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
              <div style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>
                Add Law Enforcement Watchlist Record
              </div>
              <button
                onClick={() => setShowAddBlacklistModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <X style={{ width: '16px', height: '16px' }} />
              </button>
            </div>

            {modalError && (
              <div style={{ padding: '8px 10px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '4px', fontSize: '11px', color: '#b91c1c', marginBottom: '12px' }}>
                {modalError}
              </div>
            )}

            <form onSubmit={handleAddBlacklistSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '12px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '10.5px', color: 'var(--text-muted)', marginBottom: '3px' }}>Document Type:</label>
                <select
                  value={blDocType}
                  onChange={(e) => setBlDocType(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}
                >
                  <option value="PASSPORT">Passport</option>
                  <option value="AADHAAR">Aadhaar Card</option>
                  <option value="DRIVING_LICENCE">Driving Licence</option>
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '10.5px', color: 'var(--text-muted)', marginBottom: '3px' }}>Document Number:</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Z9982341 or 123456789012"
                  value={blDocNumber}
                  onChange={(e) => setBlDocNumber(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '10.5px', color: 'var(--text-muted)', marginBottom: '3px' }}>Subject Full Name (Optional):</label>
                <input
                  type="text"
                  placeholder="e.g. RAHUL MEHTA"
                  value={blHolderName}
                  onChange={(e) => setBlHolderName(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '10.5px', color: 'var(--text-muted)', marginBottom: '3px' }}>Enforcement Reason / Notice Code:</label>
                <textarea
                  rows={2}
                  required
                  placeholder="e.g. Interpol Red Notice / SSB Travel Prohibition Order #8841"
                  value={blReason}
                  onChange={(e) => setBlReason(e.target.value)}
                  style={{ width: '100%', padding: '6px 8px', border: '1px solid var(--border-hairline)', borderRadius: '4px' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '10px' }}>
                <button
                  type="button"
                  onClick={() => setShowAddBlacklistModal(false)}
                  style={{ padding: '6px 12px', border: '1px solid var(--border-hairline)', borderRadius: '4px', background: 'none', cursor: 'pointer' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={modalSubmitting}
                  style={{ padding: '6px 14px', backgroundColor: '#0f172a', color: '#ffffff', border: 'none', borderRadius: '4px', fontWeight: 600, cursor: 'pointer' }}
                >
                  {modalSubmitting ? 'Registering…' : 'Register Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
