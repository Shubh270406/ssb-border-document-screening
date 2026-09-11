import React, { useState, useEffect, useCallback } from 'react';
import {
  Database,
  Search,
  Filter,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { getReferenceDocuments } from '../../services/api';

export default function AdminReferenceDataPage() {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-800">
        <div>
          <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-blue-400 font-semibold mb-1">
            <Database className="w-4 h-4" />
            <span>REFERENCE DATABASE // BENCHMARK IDENTITY REPOSITORY</span>
          </div>
          <h1 className="text-xl font-bold text-white tracking-tight">
            Reference Document Registry
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Calibrated benchmark documents, expired identity profiles, and cross-border verification datasets
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="self-start sm:self-auto flex items-center gap-2 px-3 py-1.5 text-xs rounded-md bg-slate-900 border border-slate-700 text-slate-300 hover:text-white hover:bg-slate-800 transition-colors disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Records</span>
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
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-slate-900 border border-slate-800 rounded-lg p-3">
        <div className="flex items-center gap-2 bg-slate-950 border border-slate-800 rounded px-2.5 py-1.5 flex-1 max-w-md">
          <Search className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          <input
            type="text"
            placeholder="Search by document number, subject name, or reason…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="bg-transparent border-none outline-none text-xs w-full text-white placeholder:text-slate-500 font-sans"
          />
        </div>

        <div className="flex items-center gap-3 overflow-x-auto">
          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <Filter className="w-3.5 h-3.5 text-slate-500" />
            <span className="text-[11px] uppercase font-mono">Type:</span>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded text-xs px-2 py-1 text-slate-200 outline-none"
            >
              <option value="ALL">All Types</option>
              <option value="PASSPORT">Passport</option>
              <option value="AADHAAR">Aadhaar</option>
              <option value="DRIVING_LICENCE">Driving Licence</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-400">
            <span className="text-[11px] uppercase font-mono">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-slate-950 border border-slate-800 rounded text-xs px-2 py-1 text-slate-200 outline-none"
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
      <div className="rounded-lg bg-slate-900 border border-slate-800 overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-slate-950/60 text-[10.5px] uppercase tracking-wider text-slate-500 font-mono">
                <th className="px-4 py-3 font-medium">Type</th>
                <th className="px-4 py-3 font-medium">Document Number</th>
                <th className="px-4 py-3 font-medium">Target Subject</th>
                <th className="px-4 py-3 font-medium">Classification Status</th>
                <th className="px-4 py-3 font-medium">Flag Reason / Benchmark Purpose</th>
                <th className="px-4 py-3 font-medium">Source / Provenance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    Loading reference records…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center text-slate-500">
                    No reference document records found matching specified filters.
                  </td>
                </tr>
              ) : (
                filtered.map((doc) => (
                  <tr key={doc.id || doc.document_number} className="hover:bg-slate-800/40 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-300 whitespace-nowrap">
                      {doc.document_type}
                    </td>
                    <td className="px-4 py-3 font-mono font-bold text-white whitespace-nowrap">
                      {doc.document_number}
                    </td>
                    <td className="px-4 py-3 text-slate-200 whitespace-nowrap">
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
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {doc.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400 max-w-sm">
                      {doc.reason}
                    </td>
                    <td className="px-4 py-3 font-mono text-[10.5px] text-slate-500 whitespace-nowrap">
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
