import React, { useState, useEffect } from 'react';
import {
  Users,
  MapPin,
  ShieldAlert,
  Sliders,
  Plus,
  Search,
} from 'lucide-react';
import {
  getOfficers,
  getCheckpoints,
  getBlacklistDocuments,
  addBlacklistDocument,
} from '../services/api';
import PageHeader from '../components/PageHeader';
import Button from '../components/ui/Button';
import Modal from '../components/ui/Modal';
import StatusBadge from '../components/ui/StatusBadge';
import WorkstationTable from '../components/ui/WorkstationTable';
import Panel from '../components/ui/Panel';

export default function AdminPage() {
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

  const loadData = React.useCallback(async () => {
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
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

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

  // Table column definitions
  const officerColumns = [
    {
      key: 'badge_id',
      header: 'Badge ID',
      render: (o) => <span className="font-mono text-xs font-bold text-ink">{o.badge_id}</span>,
    },
    {
      key: 'full_name',
      header: 'Full Name',
      render: (o) => <span className="text-xs font-semibold text-ink">{o.full_name}</span>,
    },
    {
      key: 'role',
      header: 'Assigned Role',
      render: (o) => (
        <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-surface-alt border border-border text-accent">
          {o.role}
        </span>
      ),
    },
    {
      key: 'checkpoint',
      header: 'Assigned Unit',
      render: (o) => <span className="text-xs text-ink-secondary">{o.checkpoint_location || 'Raxaul Unit A'}</span>,
    },
    {
      key: 'status',
      header: 'Active Status',
      render: () => <StatusBadge status="verified" label="OPERATIONAL" size="sm" />,
    },
  ];

  const checkpointColumns = [
    {
      key: 'checkpoint_code',
      header: 'Terminal Code',
      render: (c) => <span className="font-mono text-xs font-bold text-ink">{c.checkpoint_code}</span>,
    },
    {
      key: 'name',
      header: 'Checkpoint Facility Name',
      render: (c) => <span className="text-xs font-semibold text-ink">{c.name}</span>,
    },
    {
      key: 'location',
      header: 'Sector / Border Area',
      render: (c) => <span className="text-xs text-ink-secondary">{c.location || 'Indo-Nepal Sector'}</span>,
    },
    {
      key: 'active_terminals',
      header: 'Active Lanes',
      render: () => <span className="font-mono text-xs text-ink font-medium">4 Workstations</span>,
    },
    {
      key: 'network_mode',
      header: 'Network Mode',
      render: () => (
        <span className="text-[10px] font-bold px-2 py-0.5 rounded-[3px] bg-success/10 text-success border border-success/30 font-mono-code">
          AIR-GAPPED OFFLINE READY
        </span>
      ),
    },
  ];

  const blacklistColumns = [
    {
      key: 'document_type',
      header: 'Document Type',
      render: (b) => <span className="text-xs font-semibold text-ink">{b.document_type}</span>,
    },
    {
      key: 'document_number',
      header: 'Watchlist Document No.',
      render: (b) => <span className="font-mono text-xs font-bold text-danger">{b.document_number}</span>,
    },
    {
      key: 'holder_name',
      header: 'Target Subject',
      render: (b) => <span className="text-xs text-ink font-medium">{b.holder_name || '—'}</span>,
    },
    {
      key: 'reason',
      header: 'Enforcement Directive / Rationale',
      render: (b) => <span className="text-xs text-ink-secondary">{b.reason}</span>,
    },
    {
      key: 'status',
      header: 'Status',
      render: () => <StatusBadge status="critical" label="ACTIVE LOOKOUT" size="sm" />,
    },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-[1600px] mx-auto min-w-0">
      <PageHeader
        title="Administration & Master Configurations"
        subtitle="Security personnel directory, checkpoint deployment topology, and law enforcement watchlist registries"
        actions={
          activeTab === 'blacklist' ? (
            <Button
              variant="primary"
              size="sm"
              icon={Plus}
              onClick={() => setShowAddBlacklistModal(true)}
            >
              Add Watchlist Record
            </Button>
          ) : null
        }
      />

      {/* Segmented Institutional Workspace Tabs */}
      <div className="flex border-b border-border mb-4 gap-1 overflow-x-auto">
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
              className={`flex items-center gap-2 px-3.5 py-2 text-xs font-medium border-b-2 whitespace-nowrap transition-colors ${
                isActive
                  ? 'border-accent text-ink font-bold bg-surface'
                  : 'border-transparent text-ink-tertiary hover:text-ink-secondary hover:bg-surface-alt'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
              {tab.count != null && (
                <span
                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded-full ${
                    isActive ? 'bg-accent-subtle text-accent font-bold' : 'bg-surface-alt text-ink-tertiary'
                  }`}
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
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 bg-surface border border-border rounded px-2.5 py-1.5 w-full sm:w-80">
            <Search className="w-3.5 h-3.5 text-ink-tertiary shrink-0" />
            <input
              type="text"
              placeholder={`Filter ${activeTab} records…`}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="bg-transparent border-none outline-none text-xs w-full text-ink placeholder:text-ink-tertiary"
            />
          </div>

          <span className="text-xs text-ink-tertiary">
            Showing{' '}
            <strong className="text-ink">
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

      {/* Tab 1: Officers */}
      {activeTab === 'officers' && (
        <WorkstationTable
          columns={officerColumns}
          data={filteredOfficers}
          keyExtractor={(item) => item.badge_id || item.id}
          loading={loading}
          emptyMessage="No security personnel found matching criteria."
          density="compact"
          className="border border-border rounded-md overflow-hidden"
        />
      )}

      {/* Tab 2: Checkpoints */}
      {activeTab === 'checkpoints' && (
        <WorkstationTable
          columns={checkpointColumns}
          data={filteredCheckpoints}
          keyExtractor={(item) => item.checkpoint_code || item.id}
          loading={loading}
          emptyMessage="No checkpoint deployment facilities found."
          density="compact"
          className="border border-border rounded-md overflow-hidden"
        />
      )}

      {/* Tab 3: Watchlist / Blacklist */}
      {activeTab === 'blacklist' && (
        <WorkstationTable
          columns={blacklistColumns}
          data={filteredBlacklist}
          keyExtractor={(item) => item.document_number || item.id}
          loading={loading}
          emptyMessage="No active lookout / watchlist records in registry."
          density="compact"
          className="border border-border rounded-md overflow-hidden"
        />
      )}

      {/* Tab 4: Screening Rules & Thresholds */}
      {activeTab === 'rules' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Panel variant="bordered" density="normal" className="bg-surface">
            <div className="text-xs font-bold text-ink uppercase tracking-wider mb-1">
              Error Level Analysis (ELA) Tampering Threshold
            </div>
            <div className="text-xs text-ink-tertiary mb-3">
              Trigger value for localized digital alteration and resave compression artifacts.
            </div>
            <div className="flex justify-between items-center text-xs py-1.5 border-t border-border">
              <span className="text-ink-tertiary">Nominal Anomaly Threshold:</span>
              <span className="font-mono font-bold text-ink">&ge; 40 / 100</span>
            </div>
          </Panel>

          <Panel variant="bordered" density="normal" className="bg-surface">
            <div className="text-xs font-bold text-ink uppercase tracking-wider mb-1">
              Facial Biometric Match Threshold
            </div>
            <div className="text-xs text-ink-tertiary mb-3">
              Cosine vector similarity cutoff between document reference and live traveler capture.
            </div>
            <div className="flex justify-between items-center text-xs py-1.5 border-t border-border">
              <span className="text-ink-tertiary">Pass Verification Cutoff:</span>
              <span className="font-mono font-bold text-ink">&ge; 70.0% Similarity</span>
            </div>
          </Panel>

          <Panel variant="bordered" density="normal" className="bg-surface">
            <div className="text-xs font-bold text-ink uppercase tracking-wider mb-1">
              Aadhaar Verhoeff Checksum Enforcement
            </div>
            <div className="text-xs text-ink-tertiary mb-3">
              Dihedral D5 mathematical check digit algorithm to catch single-digit typos and transpositions.
            </div>
            <div className="flex justify-between items-center text-xs py-1.5 border-t border-border">
              <span className="text-ink-tertiary">Enforcement Mode:</span>
              <span className="font-bold text-success">STRICT / REJECT ON MISMATCH</span>
            </div>
          </Panel>

          <Panel variant="bordered" density="normal" className="bg-surface">
            <div className="text-xs font-bold text-ink uppercase tracking-wider mb-1">
              ICAO Doc 9303 MRZ Checksum Validation
            </div>
            <div className="text-xs text-ink-tertiary mb-3">
              Check digits on document number, birth date, expiry, and composite checksum (7-3-1 weight).
            </div>
            <div className="flex justify-between items-center text-xs py-1.5 border-t border-border">
              <span className="text-ink-tertiary">Compliance Standard:</span>
              <span className="font-mono font-bold text-ink">ICAO TD1, TD2, TD3 Mandated</span>
            </div>
          </Panel>

          <Panel variant="bordered" density="normal" className="bg-surface">
            <div className="text-xs font-bold text-ink uppercase tracking-wider mb-1">
              High-Risk Escalation Threshold
            </div>
            <div className="text-xs text-ink-tertiary mb-3">
              Score above which automated hold or supervisor notification is mandated.
            </div>
            <div className="flex justify-between items-center text-xs py-1.5 border-t border-border">
              <span className="text-ink-tertiary">Critical Escalation Score:</span>
              <span className="font-mono font-bold text-danger">&ge; 65 / 100</span>
            </div>
          </Panel>

          <Panel variant="bordered" density="normal" className="bg-surface">
            <div className="text-xs font-bold text-ink uppercase tracking-wider mb-1">
              Air-Gapped Offline Operational Engine
            </div>
            <div className="text-xs text-ink-tertiary mb-3">
              Local spatial gradient pipeline for low-connectivity border outposts.
            </div>
            <div className="flex justify-between items-center text-xs py-1.5 border-t border-border">
              <span className="text-ink-tertiary">Engine Status:</span>
              <span className="font-bold text-success">Local Fallback Active (Zero Cloud Dependency)</span>
            </div>
          </Panel>
        </div>
      )}

      {/* Add Blacklist Modal */}
      <Modal
        isOpen={showAddBlacklistModal}
        onClose={() => setShowAddBlacklistModal(false)}
        title="Add Law Enforcement Watchlist Record"
        size="md"
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddBlacklistModal(false)}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={modalSubmitting}
              onClick={handleAddBlacklistSubmit}
            >
              Register Record
            </Button>
          </>
        }
      >
        {modalError && (
          <div className="p-2.5 bg-danger/10 border border-danger/30 rounded-[4px] text-xs text-danger mb-3">
            {modalError}
          </div>
        )}

        <form onSubmit={handleAddBlacklistSubmit} className="flex flex-col gap-3 text-xs">
          <div>
            <label className="block text-[11px] font-medium text-ink-tertiary mb-1">
              Document Type:
            </label>
            <select
              value={blDocType}
              onChange={(e) => setBlDocType(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface text-ink outline-none focus:border-accent"
            >
              <option value="PASSPORT">Passport</option>
              <option value="AADHAAR">Aadhaar Card</option>
              <option value="DRIVING_LICENCE">Driving Licence</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-ink-tertiary mb-1">
              Document Number:
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Z9982341 or 123456789012"
              value={blDocNumber}
              onChange={(e) => setBlDocNumber(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface text-ink outline-none focus:border-accent font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-ink-tertiary mb-1">
              Subject Full Name (Optional):
            </label>
            <input
              type="text"
              placeholder="e.g. RAHUL MEHTA"
              value={blHolderName}
              onChange={(e) => setBlHolderName(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface text-ink outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-ink-tertiary mb-1">
              Enforcement Reason / Notice Code:
            </label>
            <textarea
              rows={2}
              required
              placeholder="e.g. Interpol Red Notice / SSB Travel Prohibition Order #8841"
              value={blReason}
              onChange={(e) => setBlReason(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface text-ink outline-none focus:border-accent"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
