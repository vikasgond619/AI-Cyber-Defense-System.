import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Bell, BellOff, CheckCheck, AlertTriangle, RefreshCw, Zap,
  Shield, Clock, Tag, ChevronDown, ChevronUp, Filter, X
} from 'lucide-react';
import { getAlerts, acknowledgeAlert, acknowledgeAllAlerts } from '../services/api';
import { getRiskColor, getRiskBadgeClass, formatDate, typeIcons } from '../utils/helpers';
import { useApp } from '../App';
import toast from 'react-hot-toast';

const SEVERITY_CONFIG = {
  CRITICAL: { cls: 'bg-red-500/15 border-red-500/40 text-red-400', dot: 'bg-red-400', ring: '#ef4444' },
  HIGH:     { cls: 'bg-orange-500/15 border-orange-500/40 text-orange-400', dot: 'bg-orange-400', ring: '#f97316' },
  MEDIUM:   { cls: 'bg-amber-500/15 border-amber-500/40 text-amber-400', dot: 'bg-amber-400', ring: '#f59e0b' },
  LOW:      { cls: 'bg-lime-500/15 border-lime-500/40 text-lime-400', dot: 'bg-lime-400', ring: '#84cc16' },
  SAFE:     { cls: 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400', dot: 'bg-emerald-400', ring: '#10b981' },
};

function RiskDonut({ score }) {
  const color = getRiskColor(score);
  const r = 22, circ = 2 * Math.PI * r;
  const dash = (score / 100) * circ;
  return (
    <svg width="56" height="56" viewBox="0 0 56 56" className="flex-shrink-0">
      <circle cx="28" cy="28" r={r} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="4" />
      <circle
        cx="28" cy="28" r={r}
        fill="none"
        stroke={color}
        strokeWidth="4"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 28 28)"
        style={{ filter: `drop-shadow(0 0 4px ${color}80)` }}
      />
      <text x="28" y="33" textAnchor="middle" fill={color} fontSize="11" fontFamily="monospace" fontWeight="700">
        {score}
      </text>
    </svg>
  );
}

function AlertCard({ alert, onAck, isLive = false, index = 0 }) {
  const [expanded, setExpanded] = useState(false);
  const color = getRiskColor(alert.riskScore);
  const level = (alert.riskLevel || 'MEDIUM').toUpperCase();
  const sevCfg = SEVERITY_CONFIG[level] || SEVERITY_CONFIG.MEDIUM;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, x: -20, scale: 0.96 }}
      transition={{ delay: index * 0.05, duration: 0.3 }}
      className={`
        cyber-card rounded-2xl overflow-hidden transition-all duration-300
        ${isLive ? 'alert-card-live border-red-500/30' : ''}
      `}
      style={{ borderLeftWidth: '3px', borderLeftColor: color }}
    >
      {/* Top strip */}
      {isLive && (
        <div className="flex items-center gap-2 px-5 py-2 bg-red-500/10 border-b border-red-500/20">
          <span className="w-1.5 h-1.5 rounded-full bg-red-400 animate-pulse" />
          <span className="font-mono text-[10px] text-red-400 tracking-widest">LIVE THREAT — REAL-TIME DETECTION</span>
        </div>
      )}

      <div className="p-5">
        <div className="flex items-start gap-4">
          {/* Donut */}
          <RiskDonut score={alert.riskScore} />

          {/* Content */}
          <div className="flex-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {/* Type badge */}
              <span className="inline-flex items-center gap-1 font-mono text-[10px] px-2 py-0.5 rounded-md bg-cyber-surface border border-cyber-border text-cyber-muted">
                {typeIcons[alert.type]} {alert.type}
              </span>
              {/* Risk level badge */}
              <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${sevCfg.cls}`}>
                <span className={`w-1.5 h-1.5 rounded-full ${sevCfg.dot}`} />
                {level}
              </span>
            </div>

            <h3 className="font-display font-semibold text-white text-sm leading-snug mb-1">
              {alert.threatClassification}
            </h3>

            {alert.summary && (
              <p className="text-xs text-cyber-muted line-clamp-2 font-mono leading-relaxed">
                {alert.summary}
              </p>
            )}

            <div className="flex items-center gap-3 mt-3">
              <span className="flex items-center gap-1 text-[10px] font-mono text-cyber-muted">
                <Clock className="w-3 h-3" />
                {formatDate(alert.timestamp)}
              </span>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-col gap-2 flex-shrink-0">
            <button
              onClick={() => onAck(alert.id)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-400 text-xs font-mono hover:bg-emerald-500/20 hover:border-emerald-500/40 transition-all group"
            >
              <CheckCheck className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" />
              ACK
            </button>
            {(alert.suggestedActions?.length > 0 || alert.summary) && (
              <button
                onClick={() => setExpanded(!expanded)}
                className="flex items-center gap-1 px-3 py-2 rounded-xl bg-cyber-surface border border-cyber-border text-cyber-muted text-xs font-mono hover:text-white hover:border-cyber-muted/60 transition-all"
              >
                {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                {expanded ? 'Less' : 'More'}
              </button>
            )}
          </div>
        </div>

        {/* Expanded actions */}
        <AnimatePresence>
          {expanded && alert.suggestedActions?.length > 0 && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.25 }}
              className="overflow-hidden"
            >
              <div className="mt-4 pt-4 border-t border-cyber-border">
                <p className="text-[10px] font-mono text-cyber-muted mb-2 tracking-widest">SUGGESTED ACTIONS:</p>
                <div className="flex flex-wrap gap-2">
                  {alert.suggestedActions.map((a, i) => (
                    <span key={i} className="text-xs px-2.5 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 font-mono">
                      {a}
                    </span>
                  ))}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}

export default function AlertsPage() {
  const [dbAlerts, setDbAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterLevel, setFilterLevel] = useState('ALL');
  const { liveAlerts, clearAlerts } = useApp();

  useEffect(() => { fetchAlerts(); }, []);

  const fetchAlerts = async () => {
    setLoading(true);
    try {
      const data = await getAlerts();
      setDbAlerts(data.alerts || []);
    } catch {
      toast.error('Failed to load alerts');
    } finally {
      setLoading(false);
    }
  };

  const handleAck = async (id) => {
    try {
      await acknowledgeAlert(id);
      setDbAlerts((prev) => prev.filter((a) => a._id !== id && a.id !== id));
      toast.success('Alert acknowledged');
    } catch {
      toast.error('Failed to acknowledge alert');
    }
  };

  const handleAckAll = async () => {
    try {
      const data = await acknowledgeAllAlerts();
      setDbAlerts([]);
      clearAlerts();
      toast.success(`Acknowledged ${data.acknowledged} alerts`);
    } catch {
      toast.error('Failed to acknowledge alerts');
    }
  };

  const totalActive = dbAlerts.length + liveAlerts.length;

  // Stats summary
  const criticalCount = dbAlerts.filter(a => a.riskLevel === 'CRITICAL').length;
  const highCount     = dbAlerts.filter(a => a.riskLevel === 'HIGH').length;

  // Filter
  const LEVELS = ['ALL', 'CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];
  const filteredDb = filterLevel === 'ALL' ? dbAlerts
    : dbAlerts.filter(a => (a.riskLevel || '').toUpperCase() === filterLevel);

  return (
    <div className="p-6 space-y-6 max-w-screen-xl mx-auto">

      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Bell className="w-4 h-4 text-red-400" />
            <span className="font-mono text-xs text-cyber-muted tracking-widest uppercase">Security Operations</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-white flex items-center gap-3">
            Active Alerts
            {totalActive > 0 && (
              <span className="px-2.5 py-0.5 rounded-full bg-red-500/20 border border-red-500/35 text-red-400 font-mono text-sm">
                {totalActive}
              </span>
            )}
          </h1>
          <p className="text-cyber-muted text-sm mt-1">
            Threats exceeding risk threshold of 70/100
          </p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={fetchAlerts}
            className="p-2.5 rounded-xl border border-cyber-border text-cyber-muted hover:text-white hover:border-cyber-muted transition-colors"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          {totalActive > 0 && (
            <button
              onClick={handleAckAll}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-sm font-mono hover:bg-emerald-500/20 transition-all"
            >
              <CheckCheck className="w-4 h-4" />
              Acknowledge All
            </button>
          )}
        </div>
      </div>

      {/* Summary stats row */}
      {totalActive > 0 && (
        <div className="grid grid-cols-3 gap-4">
          {[
            { label: 'Total Active', value: totalActive, color: '#ef4444', icon: Bell },
            { label: 'Critical', value: criticalCount, color: '#ef4444', icon: AlertTriangle },
            { label: 'High', value: highCount, color: '#f97316', icon: Shield },
          ].map(({ label, value, color, icon: Icon }) => (
            <div key={label} className="cyber-card rounded-xl p-4 flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{ background: `${color}15`, border: `1px solid ${color}30` }}>
                <Icon className="w-4 h-4" style={{ color }} />
              </div>
              <div>
                <p className="text-[10px] font-mono text-cyber-muted uppercase tracking-wider">{label}</p>
                <p className="text-xl font-display font-bold" style={{ color }}>{value}</p>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Filter bar */}
      {dbAlerts.length > 0 && (
        <div className="cyber-card rounded-xl p-3 flex items-center gap-3">
          <Filter className="w-3.5 h-3.5 text-cyber-muted flex-shrink-0" />
          <span className="text-[10px] font-mono text-cyber-muted tracking-widest flex-shrink-0">FILTER:</span>
          <div className="flex gap-1.5 flex-wrap">
            {LEVELS.map(l => (
              <button
                key={l}
                onClick={() => setFilterLevel(l)}
                className={`px-3 py-1 rounded-lg text-[10px] font-mono font-semibold transition-all ${
                  filterLevel === l
                    ? 'bg-cyber-accent/20 border border-cyber-accent/40 text-cyber-accent'
                    : 'border border-cyber-border text-cyber-muted hover:text-white hover:border-cyber-muted/50'
                }`}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live alerts section */}
      <AnimatePresence>
        {liveAlerts.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="space-y-3"
          >
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-red-400 animate-pulse" />
                <h2 className="font-mono text-sm font-bold text-red-400 tracking-widest">LIVE THREATS</h2>
              </div>
              <div className="flex-1 h-px bg-red-500/20" />
              <span className="font-mono text-xs text-cyber-muted">Real-time via WebSocket</span>
            </div>
            {liveAlerts.map((alert, i) => (
              <AlertCard
                key={alert.id + '-live'}
                alert={{ ...alert, summary: alert.summary }}
                onAck={handleAck}
                isLive={true}
                index={i}
              />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* DB alerts section */}
      <div className="space-y-3">
        {filteredDb.length > 0 && (
          <div className="flex items-center gap-3 mb-2">
            <h2 className="font-mono text-xs font-semibold text-cyber-muted tracking-widest">
              {liveAlerts.length > 0 ? 'HISTORICAL UNACKNOWLEDGED' : 'UNACKNOWLEDGED ALERTS'}
            </h2>
            <div className="flex-1 h-px bg-cyber-border" />
          </div>
        )}

        {loading ? (
          Array.from({ length: 3 }).map((_, i) => (
            <div key={i} className="cyber-card rounded-2xl p-5 animate-pulse">
              <div className="flex gap-4">
                <div className="w-14 h-14 rounded-full bg-cyber-border flex-shrink-0" />
                <div className="flex-1 space-y-3">
                  <div className="h-4 bg-cyber-border rounded w-3/4" />
                  <div className="h-3 bg-cyber-border rounded w-1/2" />
                  <div className="h-3 bg-cyber-border rounded w-1/3" />
                </div>
              </div>
            </div>
          ))
        ) : filteredDb.length === 0 && liveAlerts.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="cyber-card rounded-2xl p-16 flex flex-col items-center justify-center text-center"
          >
            <div
              className="w-20 h-20 rounded-full flex items-center justify-center mb-5"
              style={{ background: 'rgba(16,185,129,0.08)', border: '1px solid rgba(16,185,129,0.2)' }}
            >
              <BellOff className="w-9 h-9 text-emerald-400" />
            </div>
            <h3 className="font-display text-xl font-bold text-white mb-2">All Clear</h3>
            <p className="text-cyber-muted text-sm max-w-xs">
              No active security alerts. The system is operating within normal parameters.
            </p>
            <div className="flex items-center gap-2 mt-4 px-4 py-2 rounded-full bg-emerald-500/10 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
              <span className="font-mono text-xs text-emerald-400">SYSTEM NOMINAL</span>
            </div>
          </motion.div>
        ) : (
          <AnimatePresence>
            {filteredDb.map((alert, i) => (
              <AlertCard
                key={alert._id}
                index={i}
                alert={{
                  id: alert._id,
                  type: alert.type,
                  riskScore: alert.riskScore,
                  riskLevel: alert.riskLevel,
                  threatClassification: alert.threatClassification,
                  summary: alert.explanation?.summary,
                  suggestedActions: alert.suggestedActions,
                  timestamp: alert.createdAt,
                }}
                onAck={handleAck}
              />
            ))}
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}
