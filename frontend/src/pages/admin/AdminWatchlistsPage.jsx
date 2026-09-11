import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldAlert,
  Search,
  Plus,
  Filter,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { getBlacklistDocuments, addBlacklistDocument } from '../../services/api';
import Modal from '../../components/ui/Modal';
import Button from '../../components/ui/Button';

export default function AdminWatchlistsPage() {
  const [blacklist, setBlacklist] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');

  // Add Watchlist Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [docType, setDocType] = useState('PASSPORT');
  const [docNumber, setDocNumber] = useState('');
  const [holderName, setHolderName] = useState('');
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getBlacklistDocuments({ limit: 100 });
      setBlacklist(data || []);
    } catch (err) {
      console.warn('Failed loading watchlists:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleAddSubmit = async (e) => {
    e.preventDefault();
    setModalError('');

    if (!docNumber.trim() || !reason.trim()) {
      setModalError('Document Number and Enforcement Rationale are required.');
      return;
    }

    setSubmitting(true);
    try {
      await addBlacklistDocument({
        document_type: docType,
        document_number: docNumber.trim(),
        holder_name: holderName.trim() || null,
        reason: reason.trim(),
      });
      setShowAddModal(false);
      setDocNumber('');
      setHolderName('');
      setReason('');
      await loadData();
    } catch (err) {
      setModalError(err.response?.data?.detail || 'Failed to add watchlist entry.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = blacklist.filter((b) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !search ||
      (b.document_number || '').toLowerCase().includes(q) ||
      (b.holder_name || '').toLowerCase().includes(q) ||
      (b.reason || '').toLowerCase().includes(q);

    const matchesType = typeFilter === 'ALL' || b.document_type === typeFilter;

    return matchesSearch && matchesType;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-red-400 font-semibold mb-1">
            <ShieldAlert className="w-4 h-4" />
            <span>LOOKOUT CIRCULAR REGISTRY // ENFORCEMENT WATCHLIST</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Law Enforcement Watchlists
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Active lookout circulars, stolen travel documents, revoked licenses, and border travel prohibition directives
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="p-2 text-slate-400 hover:text-white rounded border border-slate-700 hover:bg-slate-800 transition-colors"
            title="Refresh watchlist records"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
          <Button
            variant="primary"
            size="sm"
            icon={Plus}
            onClick={() => setShowAddModal(true)}
            className="bg-red-600 hover:bg-red-500 text-white"
          >
            Add Watchlist Entry
          </Button>
        </div>
      </div>

      {/* Prominent Synthetic / Demo Labeling Banner */}
      <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-white font-mono uppercase tracking-wider">DEMO / SYNTHETIC DATA NOTICE: </strong>
          All records in this lookout registry are synthetic benchmark fixtures used to demonstrate automated watchlist matching and lookout circular detection during border screening simulations.
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-lg p-3">
        <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <input
            type="text"
            placeholder="Search by watchlist document number, subject, or reason…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none outline-none text-xs w-full text-white placeholder:text-slate-500"
          />
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-slate-500" />
          <span className="text-[11px] uppercase font-mono text-slate-400">Document Type:</span>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="bg-slate-950 border border-slate-800 rounded text-xs px-2 py-1 text-slate-200 outline-none"
          >
            <option value="ALL">All Documents</option>
            <option value="PASSPORT">Passport</option>
            <option value="AADHAAR">Aadhaar Card</option>
            <option value="DRIVING_LICENCE">Driving Licence</option>
          </select>
        </div>
      </div>

      {/* Watchlist Table */}
      <div className="rounded-lg bg-slate-900 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-[10.5px] uppercase tracking-wider text-slate-500 font-mono">
                <th className="px-4 py-3 font-medium">Document Type</th>
                <th className="px-4 py-3 font-medium">Flagged Identifier No.</th>
                <th className="px-4 py-3 font-medium">Target Subject</th>
                <th className="px-4 py-3 font-medium">Enforcement Directive / Rationale</th>
                <th className="px-4 py-3 font-medium">Lookout Status</th>
                <th className="px-4 py-3 font-medium">Registration Time</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    Loading lookout circulars…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No active lookout circulars found in registry matching criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id || item.document_number} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-300 whitespace-nowrap">
                      {item.document_type}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-red-400 whitespace-nowrap">
                      {item.document_number}
                    </td>
                    <td className="px-4 py-3 text-slate-200 whitespace-nowrap">
                      {item.holder_name || '—'}
                    </td>
                    <td className="px-4 py-3 text-slate-300 max-w-md">
                      {item.reason}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded font-bold bg-red-950/80 text-red-400 border border-red-800/60">
                        ACTIVE LOOKOUT
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-[10.5px] text-slate-500 whitespace-nowrap">
                      {item.flagged_at ? new Date(item.flagged_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Watchlist Record Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        title="Add Law Enforcement Watchlist Entry"
        size="md"
        actions={
          <>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowAddModal(false)}
              className="bg-slate-800 text-slate-200 border-slate-700"
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={submitting}
              onClick={handleAddSubmit}
              className="bg-red-600 hover:bg-red-500 text-white"
            >
              Register Lookout
            </Button>
          </>
        }
      >
        {modalError && (
          <div className="p-2.5 bg-red-950/60 border border-red-800 rounded text-xs text-red-300 mb-3">
            {modalError}
          </div>
        )}

        <form onSubmit={handleAddSubmit} className="flex flex-col gap-3 text-xs text-slate-300">
          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Document Classification
            </label>
            <select
              value={docType}
              onChange={(e) => setDocType(e.target.value)}
              className="w-full p-2 border border-slate-700 rounded bg-slate-950 text-white outline-none focus:border-red-500"
            >
              <option value="PASSPORT">Passport (ICAO Doc 9303)</option>
              <option value="AADHAAR">Aadhaar Card (UIDAI 12-Digit)</option>
              <option value="DRIVING_LICENCE">Driving Licence (Parivahan Sarathi)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Document Number
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Z9982341 or 123456789012"
              value={docNumber}
              onChange={(e) => setDocNumber(e.target.value)}
              className="w-full p-2 border border-slate-700 rounded bg-slate-950 text-white outline-none focus:border-red-500 font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Target Subject Full Name (Optional)
            </label>
            <input
              type="text"
              placeholder="e.g. VIKRAM CHOUDHARY"
              value={holderName}
              onChange={(e) => setHolderName(e.target.value)}
              className="w-full p-2 border border-slate-700 rounded bg-slate-950 text-white outline-none focus:border-red-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-400 mb-1">
              Enforcement Directive / Rationale
            </label>
            <textarea
              rows={3}
              required
              placeholder="e.g. Interpol Red Notice / MHA Lookout Circular #8841 (Stolen Passport Alert)"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="w-full p-2 border border-slate-700 rounded bg-slate-950 text-white outline-none focus:border-red-500"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
