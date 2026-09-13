import React, { useState, useEffect, useCallback } from 'react';
import {
  Users,
  Search,
  Plus,
  Filter,
  CheckCircle2,
  AlertOctagon,
  RefreshCw,
} from 'lucide-react';
import { getOfficers, getCheckpoints, updateOfficer, createOfficer } from '../../services/api';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminOfficersPage() {
  const { t } = useLanguage();
  const [officers, setOfficers] = useState([]);
  const [checkpoints, setCheckpoints] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  // Register Officer Modal state
  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [newBadgeId, setNewBadgeId] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newRole, setNewRole] = useState('OFFICER');
  const [newCheckpointId, setNewCheckpointId] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [modalSubmitting, setModalSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  // Status toggle confirmation
  const [updatingId, setUpdatingId] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [offData, cpData] = await Promise.all([
        getOfficers().catch(() => []),
        getCheckpoints().catch(() => []),
      ]);
      setOfficers(offData || []);
      setCheckpoints(cpData || []);
      if (cpData && cpData.length > 0 && !newCheckpointId) {
        setNewCheckpointId(cpData[0].id);
      }
    } catch (err) {
      console.warn('Failed loading officers:', err);
    } finally {
      setLoading(false);
    }
  }, [newCheckpointId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleStatus = async (officer) => {
    const nextStatus = officer.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE';
    const confirmMsg = `Confirm changing status for ${officer.full_name} (${officer.badge_id}) to ${nextStatus}?`;
    if (!window.confirm(confirmMsg)) return;

    setUpdatingId(officer.id);
    try {
      await updateOfficer(officer.id, { status: nextStatus });
      await loadData();
    } catch (err) {
      alert(err.response?.data?.detail || 'Failed updating personnel status.');
    } finally {
      setUpdatingId(null);
    }
  };

  const handleRegisterSubmit = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!newBadgeId.trim() || !newFullName.trim() || !newPassword) {
      setModalError('Badge ID, Full Name, and Initial Password are required.');
      return;
    }

    setModalSubmitting(true);
    try {
      const selectedCp = checkpoints.find((c) => c.id === newCheckpointId);
      await createOfficer({
        badge_id: newBadgeId.trim().toUpperCase(),
        full_name: newFullName.trim(),
        role: newRole,
        checkpoint_id: newCheckpointId || null,
        checkpoint_location: selectedCp?.name || 'Assigned Terminal',
        password: newPassword,
        status: 'ACTIVE',
      });
      setShowRegisterModal(false);
      setNewBadgeId('');
      setNewFullName('');
      setNewPassword('');
      await loadData();
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to register officer.');
    } finally {
      setModalSubmitting(false);
    }
  };

  const filteredOfficers = officers.filter((o) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !search ||
      (o.badge_id || '').toLowerCase().includes(q) ||
      (o.full_name || '').toLowerCase().includes(q) ||
      (o.checkpoint_location || '').toLowerCase().includes(q);

    const matchesRole = roleFilter === 'ALL' || o.role === roleFilter;
    const matchesStatus = statusFilter === 'ALL' || o.status === statusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-accent font-semibold mb-1">
            <Users className="w-4 h-4" />
            <span>PERSONNEL REGISTRY // COMMAND AUTHORITY</span>
          </div>
          <h1 className="text-xl font-bold text-ink tracking-tight">
            {t('admin.officers_title', 'Security Personnel Directory')}
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            {t('admin.officers_subtitle', 'Manage authenticated border officers, terminal supervisors, intelligence analysts, and command administrators')}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="p-2 text-ink-secondary hover:text-ink rounded border border-border hover:bg-surface-alt transition-colors"
            title={t('common.refresh', 'Refresh personnel list')}
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => setShowRegisterModal(true)}
          >
            {t('admin.register_officer', 'Register Personnel')}
          </Button>
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface border border-border rounded-lg p-3">
        <div className="flex items-center gap-2 bg-surface-alt border border-border rounded px-2.5 py-1.5 flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-ink-tertiary shrink-0" />
          <input
            type="text"
            placeholder="Search by badge, name, or checkpoint facility…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none outline-none text-xs w-full text-ink placeholder:text-ink-tertiary font-sans"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto">
          <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <Filter className="w-3.5 h-3.5 text-ink-tertiary" />
            <span className="text-[11px] uppercase font-mono">{t('common.role', 'Role')}:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-surface-alt border border-border rounded text-xs px-2 py-1 text-ink outline-none"
            >
              <option value="ALL">All Roles</option>
              <option value="OFFICER">Officer</option>
              <option value="SUPERVISOR">Supervisor</option>
              <option value="ANALYST">Analyst</option>
              <option value="ADMIN">Admin</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink-secondary ml-2">
            <span className="text-[11px] uppercase font-mono">{t('common.status', 'Status')}:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-surface-alt border border-border rounded text-xs px-2 py-1 text-ink outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">{t('common.active', 'Active')}</option>
              <option value="SUSPENDED">{t('common.suspended', 'Suspended')}</option>
            </select>
          </div>
        </div>
      </div>

      {/* Directory Table */}
      <div className="rounded-lg bg-surface border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-alt text-[10.5px] uppercase tracking-wider text-ink-tertiary font-mono">
                <th className="px-4 py-3 font-medium">{t('common.badge_id', 'Badge ID')}</th>
                <th className="px-4 py-3 font-medium">{t('common.full_name', 'Full Name')}</th>
                <th className="px-4 py-3 font-medium">{t('common.role', 'Clearance Role')}</th>
                <th className="px-4 py-3 font-medium">{t('common.checkpoint', 'Assigned Checkpoint Unit')}</th>
                <th className="px-4 py-3 font-medium">{t('common.status', 'Account Status')}</th>
                <th className="px-4 py-3 font-medium text-right">{t('common.actions', 'Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-tertiary">
                    Loading personnel records…
                  </td>
                </tr>
              ) : filteredOfficers.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-tertiary">
                    {t('common.no_records', 'No security personnel records match the specified filters.')}
                  </td>
                </tr>
              ) : (
                filteredOfficers.map((officer) => {
                  const isActive = officer.status === 'ACTIVE';
                  const isUpdating = updatingId === officer.id;

                  return (
                    <tr key={officer.id || officer.badge_id} className="hover:bg-surface-alt transition-colors">
                      <td className="px-4 py-3 font-mono font-bold text-ink whitespace-nowrap">
                        {officer.badge_id}
                      </td>
                      <td className="px-4 py-3 font-semibold text-ink whitespace-nowrap">
                        {officer.full_name}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold border ${
                            officer.role === 'ADMIN'
                              ? 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/30'
                              : officer.role === 'SUPERVISOR'
                              ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/30'
                              : officer.role === 'ANALYST'
                              ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/30'
                              : 'bg-surface-alt text-ink-secondary border-border'
                          }`}
                        >
                          {officer.role}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-ink-secondary">
                        <div>{officer.checkpoint_location || 'Multi-Terminal Assignment'}</div>
                        {Array.isArray(officer.assigned_checkpoints) && officer.assigned_checkpoints.length > 1 && (
                          <div className="text-[10px] font-mono text-ink-tertiary mt-0.5">
                            {officer.assigned_checkpoints.length} authorized facilities
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 font-mono text-[10.5px] px-2 py-0.5 rounded font-semibold ${
                            isActive
                              ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'bg-red-500/10 text-red-600 dark:text-red-400 border border-red-500/30'
                          }`}
                        >
                          {isActive ? (
                            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                          ) : (
                            <AlertOctagon className="w-3 h-3 text-red-500" />
                          )}
                          <span>{officer.status || 'ACTIVE'}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(officer)}
                          disabled={isUpdating}
                          className={`text-xs px-2.5 py-1 rounded font-medium border transition-colors cursor-pointer ${
                            isActive
                              ? 'border-border text-ink-secondary hover:text-danger hover:border-danger/40 hover:bg-danger-subtle'
                              : 'border-emerald-500/40 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10'
                          }`}
                        >
                          {isUpdating ? 'Saving…' : isActive ? 'Suspend Account' : 'Reactivate'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Register Personnel Modal */}
      <Modal
        isOpen={showRegisterModal}
        onClose={() => setShowRegisterModal(false)}
        title={t('admin.register_officer', 'Register Security Personnel Account')}
        size="md"
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowRegisterModal(false)}
            >
              {t('common.cancel', 'Cancel')}
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={modalSubmitting}
              onClick={handleRegisterSubmit}
            >
              {t('common.confirm', 'Confirm Registration')}
            </Button>
          </>
        }
      >
        {modalError && (
          <div className="p-2.5 bg-danger-subtle border border-danger/30 rounded text-xs text-danger mb-3">
            {modalError}
          </div>
        )}

        <form onSubmit={handleRegisterSubmit} className="flex flex-col gap-3 text-xs text-ink">
          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Badge Identifier (Unique)
            </label>
            <input
              type="text"
              required
              placeholder="e.g. SSB-7799"
              value={newBadgeId}
              onChange={(e) => setNewBadgeId(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface-alt text-ink font-mono outline-none focus:border-accent"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Personnel Full Name & Rank
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Inspector R. K. Sharma"
              value={newFullName}
              onChange={(e) => setNewFullName(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                Clearance Role
              </label>
              <select
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent font-mono"
              >
                <option value="OFFICER">OFFICER (Station Inspection)</option>
                <option value="SUPERVISOR">SUPERVISOR (Review Queue)</option>
                <option value="ANALYST">ANALYST (Frontier Intelligence)</option>
                <option value="ADMIN">ADMIN (Control Authority)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
                Primary Checkpoint Unit
              </label>
              <select
                value={newCheckpointId}
                onChange={(e) => setNewCheckpointId(e.target.value)}
                className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent"
              >
                {checkpoints.map((cp) => (
                  <option key={cp.id} value={cp.id}>
                    {cp.checkpoint_code} — {cp.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-ink-secondary mb-1">
              Initial Account Password (Argon2id Hashed)
            </label>
            <input
              type="password"
              required
              placeholder="Enter secure initial password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full p-2 border border-border rounded bg-surface-alt text-ink outline-none focus:border-accent font-mono"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
