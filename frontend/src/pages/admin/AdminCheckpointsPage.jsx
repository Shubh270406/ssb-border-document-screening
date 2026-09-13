import React, { useState, useEffect, useCallback } from 'react';
import {
  MapPin,
  Search,
  Plus,
  Filter,
  CheckCircle2,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { getCheckpoints, createCheckpoint } from '../../services/api';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminCheckpointsPage() {
  const { t } = useLanguage();
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Deploy Checkpoint Modal
  const [showDeployModal, setShowDeployModal] = useState(false);
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [state, setState] = useState('Bihar');
  const [district, setDistrict] = useState('');
  const [status, setStatus] = useState('ACTIVE');
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getCheckpoints();
      setCheckpoints(data || []);
    } catch (err) {
      console.warn('Failed loading checkpoints:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleDeploySubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!code.trim() || !name.trim() || !location.trim() || !district.trim()) {
      setModalError('All checkpoint deployment fields are required.');
      return;
    }

    setModalSubmitting(true);
    try {
      await createCheckpoint({
        checkpoint_code: code.trim().toUpperCase(),
        name: name.trim(),
        location: location.trim(),
        state: state.trim(),
        district: district.trim(),
        status: status.toUpperCase(),
      });
      setShowDeployModal(false);
      setCode('');
      setName('');
      setLocation('');
      setDistrict('');
      await loadData();
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to deploy checkpoint unit.');
    } finally {
      setModalSubmitting(false);
    }
  };

  const filtered = checkpoints.filter((c) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !search ||
      (c.checkpoint_code || '').toLowerCase().includes(q) ||
      (c.name || '').toLowerCase().includes(q) ||
      (c.location || '').toLowerCase().includes(q) ||
      (c.state || '').toLowerCase().includes(q) ||
      (c.district || '').toLowerCase().includes(q);

    const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-accent font-semibold mb-1">
            <MapPin className="w-4 h-4" />
            <span>FRONTIER TOPOLOGY // BORDER CONTROL POSTS</span>
          </div>
          <h1 className="text-xl font-bold text-ink tracking-tight">
            {t('admin.checkpoints_title', 'Border Checkpoint Facilities')}
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            {t('admin.checkpoints_subtitle', 'Physical screening terminals, land customs ports, and transit inspection units across border frontiers')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="p-2 text-ink-secondary hover:text-ink rounded border border-border hover:bg-surface-alt transition-colors"
            title={t('common.refresh', 'Refresh checkpoints list')}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => setShowDeployModal(true)}
          >
            {t('admin.register_checkpoint', 'Deploy Checkpoint Unit')}
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface border border-border rounded-lg p-3">
        <div className="flex items-center gap-2 bg-surface-alt border border-border rounded px-2.5 py-1.5 flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-ink-tertiary shrink-0" />
          <input
            type="text"
            placeholder="Search by terminal code, name, sector, or state…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none outline-none text-xs w-full text-ink placeholder:text-ink-tertiary"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-ink-tertiary" />
          <span className="text-[11px] uppercase font-mono text-ink-secondary">{t('common.status', 'Status')}:</span>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="bg-surface-alt border border-border rounded text-xs px-2 py-1 text-ink outline-none"
          >
            <option value="ALL">All Status</option>
            <option value="ACTIVE">{t('common.active', 'Active')}</option>
            <option value="MAINTENANCE">Maintenance</option>
            <option value="INACTIVE">Inactive</option>
          </select>
        </div>
      </div>

      {/* Checkpoints Table */}
      <div className="rounded-lg bg-surface border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-alt text-[10.5px] uppercase tracking-wider text-ink-tertiary font-mono">
                <th className="px-4 py-3 font-medium">Terminal Code</th>
                <th className="px-4 py-3 font-medium">Facility Name</th>
                <th className="px-4 py-3 font-medium">Sector & Border Area</th>
                <th className="px-4 py-3 font-medium">Jurisdiction</th>
                <th className="px-4 py-3 font-medium">{t('common.status', 'Status')}</th>
                <th className="px-4 py-3 font-medium">Network Architecture</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-tertiary">
                    Loading checkpoint facilities…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-tertiary">
                    {t('common.no_records', 'No checkpoint facilities found matching criteria.')}
                  </td>
                </tr>
              ) : (
                filtered.map((cp) => {
                  const isActive = cp.status === 'ACTIVE';
                  return (
                    <tr key={cp.id || cp.checkpoint_code} className="hover:bg-surface-alt transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-ink whitespace-nowrap">
                        {cp.checkpoint_code}
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink">
                        {cp.name}
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        {cp.location}
                      </td>
                      <td className="px-4 py-3 text-ink-tertiary whitespace-nowrap">
                        {cp.district ? `${cp.district}, ` : ''}{cp.state}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-[10px] px-2 py-0.5 rounded font-semibold ${
                            isActive
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <AlertTriangle className="w-3 h-3 text-amber-500" />
                          )}
                          <span>{cp.status}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-surface-alt text-ink-secondary border border-border">
                          AIR-GAP OFFLINE READY
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Deploy Checkpoint Modal */}
      <Modal
        isOpen={showDeployModal}
        onClose={() => setShowDeployModal(false)}
        title={t('admin.register_checkpoint', 'Deploy New Border Screening Checkpoint')}
        size="md"
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowDeployModal(false)}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={modalSubmitting}
              onClick={handleDeploySubmit}
            >
              Deploy Terminal
            </Button>
          </>
        }
      >
        {modalError && (
          <div className="p-2.5 bg-danger-subtle border border-danger/30 rounded text-xs text-danger mb-3">
            {modalError}
          </div>
        )}

        <form onSubmit={handleDeploySubmit} className="flex flex-col gap-3 text-xs text-ink">
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Terminal Identifier Code (Unique)
            </label>
            <input
              type="text"
              required
              placeholder="e.g. CP-SONAULI-02"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface-alt text-ink font-mono outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Facility Display Name
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Sonauli Terminal Unit B"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Border Sector / Geographic Location
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Sonauli Transit Point, Indo-Nepal Border"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                State
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Uttar Pradesh"
                value={state}
                onChange={(e) => setState(e.target.value)}
                className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                District
              </label>
              <input
                type="text"
                required
                placeholder="e.g. Maharajganj"
                value={district}
                onChange={(e) => setDistrict(e.target.value)}
                className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Operational Status
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent"
            >
              <option value="ACTIVE">ACTIVE — Full Operational Screening</option>
              <option value="MAINTENANCE">MAINTENANCE — Terminal Standby</option>
              <option value="INACTIVE">INACTIVE — Decommissioned</option>
            </select>
          </div>
        </form>
      </Modal>
    </div>
  );
}
