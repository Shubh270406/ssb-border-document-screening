import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  Search,
  Filter,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { getReferenceDocuments } from '../../services/api';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminReferenceDataPage() {
  const { t } = useLanguage();
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await getReferenceDocuments({ limit: 100 });
      setDocuments(data || []);
    } catch (err) {
      console.warn('Failed loading reference documents:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filtered = documents.filter((doc) => {
    const q = search.toLowerCase();
    const matchesSearch =
      !search ||
      (doc.document_number || '').toLowerCase().includes(q) ||
      (doc.holder_name || '').toLowerCase().includes(q) ||
      (doc.reason || '').toLowerCase().includes(q);

    const matchesType = typeFilter === 'ALL' || doc.document_type === typeFilter;
    const matchesStatus = statusFilter === 'ALL' || doc.status === statusFilter;

    return matchesSearch && matchesType && matchesStatus;
  });

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-border">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-accent font-semibold mb-1">
            <Database className="w-4 h-4" />
            <span>REFERENCE DATABASE // BENCHMARK IDENTITY REPOSITORY</span>
          </div>
          <h1 className="text-xl font-bold text-ink tracking-tight">
            {t('admin.reference_title', 'Reference Document Registry')}
          </h1>
          <p className="text-xs text-ink-secondary mt-0.5">
            {t('admin.reference_subtitle', 'Calibrated benchmark documents, expired identity profiles, and cross-border verification datasets')}
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-2 px-3 py-1.5 text-xs rounded-md bg-surface border border-border text-ink-secondary hover:text-ink hover:bg-surface-alt transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{t('common.refresh', 'Refresh Records')}</span>
        </button>
      </div>

      {/* Prominent Synthetic / Demo Labeling Banner */}
      <div className="p-3.5 rounded-lg bg-amber-950/40 border border-amber-800/60 text-xs text-amber-200 flex items-start gap-3">
        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
        <div className="leading-relaxed">
          <strong className="text-white font-mono uppercase tracking-wider">DEMO / SYNTHETIC DATA NOTICE: </strong>
          All records listed in this reference database are synthetic benchmark test fixtures created specifically for algorithm calibration, scenario reproduction, and hackathon evaluation. No real citizen or government identity records are stored.
        </div>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-surface border border-border rounded-lg p-3">
        <div className="flex items-center gap-2 bg-surface-alt border border-border rounded px-2.5 py-1.5 flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-ink-tertiary shrink-0" />
          <input
            type="text"
            placeholder="Search by document number, subject name, or reason…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none outline-none text-xs w-full text-ink placeholder:text-ink-tertiary font-sans"
          />
        </div>

        <div className="flex items-center gap-3 overflow-x-auto">
          <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <Filter className="w-3.5 h-3.5 text-ink-tertiary" />
            <span className="text-[11px] uppercase font-mono">{t('common.type', 'Type')}:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-surface-alt border border-border rounded text-xs px-2 py-1 text-ink outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="PASSPORT">Passport</option>
              <option value="AADHAAR">Aadhaar</option>
              <option value="DRIVING_LICENCE">Driving Licence</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-ink-secondary">
            <span className="text-[11px] uppercase font-mono">{t('common.status', 'Status')}:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-surface-alt border border-border rounded text-xs px-2 py-1 text-ink outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="BLACKLISTED">Blacklisted</option>
              <option value="SUSPICIOUS">Suspicious</option>
              <option value="REVOKED">Revoked</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>
        </div>
      </div>

      {/* Reference Table */}
      <div className="rounded-lg bg-surface border border-border overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border bg-surface-alt text-[10.5px] uppercase tracking-wider text-ink-tertiary font-mono">
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Document Number</th>
                <th className="px-4 py-3 font-medium">Target Subject</th>
                <th className="px-4 py-3 font-medium">Classification Status</th>
                <th className="px-4 py-3 font-medium">Flag Reason / Benchmark Purpose</th>
                <th className="px-4 py-3 font-medium">Source / Provenance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-tertiary">
                    {t('common.loading', 'Loading reference records…')}
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-ink-tertiary">
                    {t('common.no_records', 'No reference document records found matching specified filters.')}
                  </td>
                </tr>
              ) : (
                filtered.map((doc) => (
                  <tr key={doc.id || doc.document_number} className="hover:bg-surface-alt/50 transition-colors">
                    <td className="px-4 py-3 font-semibold text-ink-secondary whitespace-nowrap">
                      {doc.document_type}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-ink whitespace-nowrap">
                      {doc.document_number}
                    </td>
                    <td className="px-4 py-3 text-ink whitespace-nowrap">
                      {doc.holder_name || '—'}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`font-mono text-[10px] px-2 py-0.5 rounded font-semibold border ${
                          doc.status === 'BLACKLISTED'
                            ? 'bg-red-950 text-red-300 border-red-800'
                            : doc.status === 'SUSPICIOUS'
                            ? 'bg-amber-950 text-amber-300 border-amber-800'
                            : doc.status === 'REVOKED'
                            ? 'bg-purple-950 text-purple-300 border-purple-800'
                            : 'bg-surface-alt text-ink-secondary border-border'
                        }`}
                      >
                        {doc.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-ink-secondary max-w-sm">
                      {doc.reason}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10.5px] text-ink-tertiary whitespace-nowrap">
                      {doc.source_type || 'SYNTHETIC_BENCHMARK'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
