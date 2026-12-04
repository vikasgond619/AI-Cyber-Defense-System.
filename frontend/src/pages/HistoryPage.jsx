import React, { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  History, Filter, ChevronLeft, ChevronRight, Trash2, RefreshCw,
  ChevronDown, ChevronUp, ExternalLink, Clock, Database, Shield, Search
} from 'lucide-react';
import { getHistory, deleteHistory } from '../services/api';
import { getRiskBadgeClass, getRiskColor, formatDate, typeIcons, typeLabels } from '../utils/helpers';
import toast from 'react-hot-toast';

const TYPE_OPTIONS  = ['ALL', 'URL', 'TEXT', 'MEDIA', 'ANOMALY', 'FILE'];
const LEVEL_OPTIONS = ['ALL', 'SAFE', 'LOW', 'MEDIUM', 'HIGH', 'CRITICAL'];

const TYPE_COLORS = {
  URL: '#22d3ee', TEXT: '#a78bfa', MEDIA: '#f472b6',
  ANOMALY: '#fbbf24', FILE: '#34d399',
};

function RiskCircle({ score }) {
  const color = getRiskColor(score);
  return (
    <div
      className="w-9 h-9 rounded-full flex items-center justify-center font-mono text-xs font-bold flex-shrink-0 tabular-nums"
      style={{
        background: `${color}18`,
        color,
        border: `1px solid ${color}40`,
        boxShadow: score >= 70 ? `0 0 8px ${color}30` : 'none',
      }}
    >
      {score}
    </div>
  );
}

function ExpandedRow({ item }) {
  return (
    <motion.tr
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
    >
      <td colSpan={7} className="px-0 py-0 border-b border-cyber-border/50">
        <div className="bg-cyber-surface/30 px-6 py-5 space-y-4">
          {/* Summary */}
          {item.explanation?.summary && (
            <div className="flex items-start gap-3 p-4 rounded-xl bg-cyber-bg/60 border border-cyber-border">
              <Shield className="w-4 h-4 text-cyber-accent mt-0.5 flex-shrink-0" />
              <p className="text-sm text-cyber-text leading-relaxed">{item.explanation.summary}</p>
            </div>
          )}

          {/* Actions + Meta grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Suggested actions */}
            {item.suggestedActions?.length > 0 && (
              <div>
                <p className="text-[10px] font-mono text-cyber-muted uppercase tracking-widest mb-2">Suggested Actions</p>
                <div className="flex flex-wrap gap-2">
                  {item.suggestedActions.map((a, i) => (
                    <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 font-mono">
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Technical details */}
            {item.explanation?.technicalFindings?.length > 0 && (
              <div>
                <p className="text-[10px] font-mono text-cyber-muted uppercase tracking-widest mb-2">Technical Findings</p>
                <div className="space-y-1">
                  {item.explanation.technicalFindings.slice(0, 3).map((f, i) => (
                    <div key={i} className="font-mono text-xs text-cyber-muted bg-cyber-bg/40 rounded-lg px-3 py-1.5 border border-cyber-border">
                      {f}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Input details */}
          {(item.input?.url || item.input?.textPreview) && (
            <div className="flex items-start gap-2 font-mono text-xs text-cyber-muted">
              <span className="text-cyber-accent flex-shrink-0">{'>'}</span>
              <span className="break-all">{item.input.url || item.input.textPreview}</span>
              {item.input.url && (
                <a
                  href={item.input.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={e => e.stopPropagation()}
                  className="ml-auto text-cyber-accent hover:underline flex-shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          )}
        </div>
      </td>
    </motion.tr>
  );
}

export default function HistoryPage() {
  const [items, setItems]           = useState([]);
  const [loading, setLoading]       = useState(true);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [filters, setFilters]       = useState({ type: 'ALL', riskLevel: 'ALL', page: 1, limit: 15 });
  const [selected, setSelected]     = useState([]);
  const [expanded, setExpanded]     = useState(null);
  const [search, setSearch]         = useState('');

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params = { page: filters.page, limit: filters.limit };
      if (filters.type     !== 'ALL') params.type      = filters.type;
      if (filters.riskLevel !== 'ALL') params.riskLevel = filters.riskLevel;
      const data = await getHistory(params);
      setItems(data.data || []);
      setPagination(data.pagination || {});
    } catch {
      toast.error('Failed to load history');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const handleDelete = async () => {
    if (!selected.length) return;
    if (!window.confirm(`Delete ${selected.length} record(s)?`)) return;
    try {
      await deleteHistory(selected);
      setSelected([]);
      toast.success(`Deleted ${selected.length} record(s)`);
      fetchHistory();
    } catch {
      toast.error('Delete failed');
    }
  };

  const toggleSelect = (id) =>
    setSelected(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);
  const toggleAll    = () =>
    setSelected(selected.length === items.length ? [] : items.map(i => i._id));

  return (
    <div className="p-6 space-y-6 max-w-screen-2xl mx-auto">

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Database className="w-4 h-4 text-cyan-400" />
            <span className="font-mono text-xs text-cyber-muted tracking-widest uppercase">Scan Records</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-3">
            Scan History
            <span className="font-mono text-sm text-cyber-muted font-normal">
              ({pagination.total?.toLocaleString() || 0})
            </span>
          </h1>
          <p className="text-cyber-muted text-sm mt-1">
            Full audit trail of all AI-powered threat analyses
          </p>
        </div>
        <div className="flex gap-2">
          <AnimatePresence>
            {selected.length > 0 && (
              <motion.button
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                onClick={handleDelete}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm font-mono hover:bg-red-500/20 transition-all"
              >
                <Trash2 className="w-4 h-4" />
                Delete ({selected.length})
              </motion.button>
            )}
          </AnimatePresence>
          <button
            onClick={fetchHistory}
            className="p-2.5 rounded-xl border border-cyber-border text-cyber-muted hover:text-white hover:border-cyber-muted/60 transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Filter row */}
      <div className="cyber-card rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 flex-shrink-0">
            <Filter className="w-3.5 h-3.5 text-cyber-muted" />
            <span className="text-[10px] font-mono text-cyber-muted tracking-widest">TYPE:</span>
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {TYPE_OPTIONS.map(t => (
              <button
                key={t}
                onClick={() => setFilters(f => ({ ...f, type: t, page: 1 }))}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-semibold transition-all ${
                  filters.type === t
                    ? 'bg-cyber-accent/15 border border-cyber-accent/35 text-cyber-accent'
                    : 'border border-cyber-border text-cyber-muted hover:text-white hover:border-cyber-muted/50'
                }`}
              >
                {t === 'ALL' ? 'All Types' : `${typeIcons[t] || ''} ${t}`}
              </button>
            ))}
          </div>
        </div>

        <div className="h-px bg-cyber-border" />

        <div className="flex flex-wrap items-center gap-3">
          <span className="text-[10px] font-mono text-cyber-muted tracking-widest flex-shrink-0 ml-5">RISK:</span>
          <div className="flex gap-1.5 flex-wrap">
            {LEVEL_OPTIONS.map(l => (
              <button
                key={l}
                onClick={() => setFilters(f => ({ ...f, riskLevel: l, page: 1 }))}
                className={`px-3 py-1.5 rounded-lg text-[10px] font-mono font-semibold transition-all ${
                  filters.riskLevel === l
                    ? 'bg-cyber-accent/15 border border-cyber-accent/35 text-cyber-accent'
                    : 'border border-cyber-border text-cyber-muted hover:text-white hover:border-cyber-muted/50'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="cyber-card rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-cyber-border bg-cyber-surface/60">
                <th className="w-10 px-4 py-3.5">
                  <input
                    type="checkbox"
                    checked={selected.length === items.length && items.length > 0}
                    onChange={toggleAll}
                    className="accent-cyber-accent w-3.5 h-3.5"
                  />
                </th>
                {[
                  { label: 'TYPE',           cls: 'w-28' },
                  { label: 'INPUT / TARGET', cls: 'min-w-[180px]' },
                  { label: 'RISK SCORE',     cls: 'w-36' },
                  { label: 'CLASSIFICATION', cls: 'min-w-[180px]' },
                  { label: 'TIME',           cls: 'w-36' },
                  { label: '',               cls: 'w-12' },
                ].map(col => (
                  <th key={col.label} className={`px-4 py-3.5 text-left text-[10px] font-mono text-cyber-muted tracking-widest ${col.cls}`}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i} className="border-b border-cyber-border/40">
                    {[10, 20, 48, 20, 40, 24, 12].map((w, j) => (
                      <td key={j} className="px-4 py-4">
                        <div className={`h-3.5 bg-cyber-border/60 rounded animate-pulse`} style={{ width: `${w * 4}px`, maxWidth: '100%' }} />
                      </td>
                    ))}
                  </tr>
                ))
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-20 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-14 h-14 rounded-full bg-cyber-surface border border-cyber-border flex items-center justify-center">
                        <History className="w-6 h-6 text-cyber-muted" />
                      </div>
                      <p className="text-cyber-muted text-sm">No records found.</p>
                      <p className="text-cyber-muted/60 text-xs font-mono">Run some analyses to see results here.</p>
                    </div>
                  </td>
                </tr>
              ) : (
                items.map((item, idx) => (
                  <React.Fragment key={item._id}>
                    <motion.tr
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      transition={{ delay: idx * 0.03 }}
                      className={`border-b border-cyber-border/40 cursor-pointer transition-colors ${
                        expanded === item._id
                          ? 'bg-cyber-surface/40'
                          : 'hover:bg-cyber-surface/25'
                      }`}
                      onClick={() => setExpanded(expanded === item._id ? null : item._id)}
                    >
                      {/* Checkbox */}
                      <td className="px-4 py-3.5" onClick={e => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={selected.includes(item._id)}
                          onChange={() => toggleSelect(item._id)}
                          className="accent-cyber-accent w-3.5 h-3.5"
                        />
                      </td>

                      {/* Type */}
                      <td className="px-4 py-3.5">
                        <span
                          className="inline-flex items-center gap-1.5 font-mono text-[10px] px-2.5 py-1 rounded-lg border"
                          style={{
                            background: `${TYPE_COLORS[item.type] || '#00d4ff'}10`,
                            borderColor: `${TYPE_COLORS[item.type] || '#00d4ff'}30`,
                            color: TYPE_COLORS[item.type] || '#00d4ff',
                          }}
                        >
                          {typeIcons[item.type]} {item.type}
                        </span>
                      </td>

                      {/* Input */}
                      <td className="px-4 py-3.5 max-w-[220px]">
                        <p className="text-xs text-cyber-text truncate font-mono">
                          {item.input?.url
                            || item.input?.textPreview?.substring(0, 60)
                            || item.input?.fileName
                            || `${item.input?.dataPoints || '–'} pts`}
                        </p>
                      </td>

                      {/* Risk */}
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2.5">
                          <RiskCircle score={item.riskScore} />
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold ${getRiskBadgeClass(item.riskLevel)}`}>
                            {item.riskLevel}
                          </span>
                        </div>
                      </td>

                      {/* Classification */}
                      <td className="px-4 py-3.5 max-w-[200px]">
                        <p className="text-sm text-cyber-text truncate">{item.threatClassification}</p>
                      </td>

                      {/* Time */}
                      <td className="px-4 py-3.5">
                        <span className="font-mono text-[10px] text-cyber-muted flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {formatDate(item.createdAt)}
                        </span>
                      </td>

                      {/* Expand toggle */}
                      <td className="px-4 py-3.5 text-right">
                        <span className="text-cyber-muted">
                          {expanded === item._id
                            ? <ChevronUp className="w-4 h-4" />
                            : <ChevronDown className="w-4 h-4" />}
                        </span>
                      </td>
                    </motion.tr>

                    {/* Expanded detail row */}
                    <AnimatePresence>
                      {expanded === item._id && <ExpandedRow key={`exp-${item._id}`} item={item} />}
                    </AnimatePresence>
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {!loading && pagination.pages > 1 && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-cyber-border bg-cyber-surface/30">
            <span className="font-mono text-xs text-cyber-muted">
              Page <span className="text-cyber-text">{pagination.page}</span> of{' '}
              <span className="text-cyber-text">{pagination.pages}</span>
              {' '}·{' '}
              <span className="text-cyber-text">{pagination.total}</span> records
            </span>
            <div className="flex gap-2">
              <button
                disabled={filters.page <= 1}
                onClick={() => setFilters(f => ({ ...f, page: f.page - 1 }))}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-cyber-border text-cyber-muted hover:text-white hover:border-cyber-muted/60 disabled:opacity-35 disabled:cursor-not-allowed transition-all font-mono text-xs"
              >
                <ChevronLeft className="w-3.5 h-3.5" /> Prev
              </button>
              <button
                disabled={filters.page >= pagination.pages}
                onClick={() => setFilters(f => ({ ...f, page: f.page + 1 }))}
                className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-cyber-border text-cyber-muted hover:text-white hover:border-cyber-muted/60 disabled:opacity-35 disabled:cursor-not-allowed transition-all font-mono text-xs"
              >
                Next <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
