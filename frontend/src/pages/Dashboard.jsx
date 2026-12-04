import React, { useState, useEffect } from 'react';
import { Link2, FileText, Film, Activity, FolderSearch, Cpu, Shield, Terminal, ChevronRight } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { getStats } from '../services/api';
import StatsCards from '../components/dashboard/StatsCards';
import UrlAnalyzer from '../components/dashboard/UrlAnalyzer';
import TextAnalyzer from '../components/dashboard/TextAnalyzer';
import MediaAnalyzer from '../components/dashboard/MediaAnalyzer';
import AnomalyDetector from '../components/dashboard/AnomalyDetector';
import FileScanAnalyzer from '../components/dashboard/FileScanAnalyzer';
import ExplanationPanel from '../components/panels/ExplanationPanel';
import TrendChart from '../components/charts/TrendChart';
import AlertPopup from '../components/ui/AlertPopup';

const TABS = [
  { id: 'url',      label: 'URL Scan',        icon: Link2,        color: 'text-cyan-400',   bg: 'from-cyan-500/10',   accent: '#22d3ee' },
  { id: 'text',     label: 'Prompt Injection', icon: FileText,     color: 'text-violet-400', bg: 'from-violet-500/10', accent: '#a78bfa' },
  { id: 'file',     label: 'File Scan',        icon: FolderSearch, color: 'text-emerald-400',bg: 'from-emerald-500/10',accent: '#34d399' },
  { id: 'media',    label: 'Deepfake',         icon: Film,         color: 'text-pink-400',   bg: 'from-pink-500/10',   accent: '#f472b6' },
  { id: 'anomaly',  label: 'Anomaly',          icon: Activity,     color: 'text-amber-400',  bg: 'from-amber-500/10',  accent: '#fbbf24' },
];

function LiveTicker() {
  const [msg, setMsg] = useState(0);
  const msgs = [
    'SENTINEL AI v2.0 — Real-time threat analysis active',
    'ML models loaded — Naive Bayes · XAI engine online',
    'WebSocket monitoring active — 0ms latency',
    'ClamAV integration ready — File scan engine standby',
  ];
  useEffect(() => {
    const t = setInterval(() => setMsg(m => (m + 1) % msgs.length), 3500);
    return () => clearInterval(t);
  }, []);
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-cyber-surface/80 border border-cyber-border overflow-hidden">
      <div className="w-1.5 h-1.5 rounded-full bg-cyber-accent animate-pulse flex-shrink-0" />
      <AnimatePresence mode="wait">
        <motion.span
          key={msg}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.3 }}
          className="font-mono text-[10px] text-cyber-muted truncate"
        >
          {msgs[msg]}
        </motion.span>
      </AnimatePresence>
    </div>
  );
}

export default function Dashboard() {
  const [activeTab, setActiveTab] = useState('url');
  const [result, setResult] = useState(null);
  const [stats, setStats] = useState(null);
  const [trend, setTrend] = useState([]);
  const [statsLoading, setStatsLoading] = useState(true);
  const [showAlert, setShowAlert] = useState(false);

  useEffect(() => { fetchStats(); }, []);

  const fetchStats = async () => {
    setStatsLoading(true);
    try {
      const data = await getStats();
      setStats(data.stats);
      setTrend(data.trend || []);
    } catch (e) {
      console.error('Stats fetch failed:', e);
    } finally {
      setStatsLoading(false);
    }
  };

  const handleResult = (data) => {
    setResult(data);
    if (data?.riskScore >= 60) setShowAlert(true);
    fetchStats();
  };

  const activeTabConfig = TABS.find((t) => t.id === activeTab);

  return (
    <div className="p-6 space-y-6 max-w-screen-2xl mx-auto">
      {showAlert && (
        <AlertPopup result={result} onClose={() => setShowAlert(false)} />
      )}

      {/* Page header */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Terminal className="w-4 h-4 text-cyber-accent" />
            <span className="font-mono text-xs text-cyber-muted tracking-widest uppercase">Threat Intelligence</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            Command Dashboard
          </h1>
          <p className="text-cyber-muted text-sm mt-1">
            AI-powered cyber defense with explainable threat analysis
          </p>
        </div>
        <div className="hidden lg:block w-80">
          <LiveTicker />
        </div>
      </div>

      {/* Stats */}
      <StatsCards stats={stats} loading={statsLoading} />

      {/* Main grid */}
      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6">

        {/* Left: Analysis tools (3 cols) */}
        <div className="xl:col-span-3 space-y-5">

          {/* Tab selector — pill style */}
          <div className="cyber-card rounded-2xl p-1.5 flex gap-1 overflow-x-auto scrollbar-none">
            {TABS.map(({ id, label, icon: Icon, color, bg, accent }) => (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`
                  relative flex-shrink-0 flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl
                  font-mono text-xs font-medium transition-all duration-200
                  ${activeTab === id
                    ? `bg-gradient-to-r ${bg} to-transparent border border-cyber-border text-white`
                    : 'text-cyber-muted hover:text-white hover:bg-cyber-surface/50'
                  }
                `}
              >
                {activeTab === id && (
                  <motion.span
                    layoutId="tab-indicator"
                    className="absolute inset-0 rounded-xl"
                    style={{ boxShadow: `inset 0 0 0 1px ${accent}40` }}
                    transition={{ type: 'spring', bounce: 0.2, duration: 0.4 }}
                  />
                )}
                <Icon className={`w-3.5 h-3.5 ${activeTab === id ? color : ''} transition-colors`} />
                <span className="hidden sm:inline">{label}</span>
                {activeTab === id && (
                  <span
                    className="hidden sm:block w-1 h-1 rounded-full animate-pulse"
                    style={{ background: accent }}
                  />
                )}
              </button>
            ))}
          </div>

          {/* Analyzer panel */}
          <div className="cyber-card rounded-2xl p-6">
            <div className="flex items-center gap-2 mb-5 pb-4 border-b border-cyber-border">
              <div
                className="w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0"
                style={{
                  background: `${activeTabConfig.accent}15`,
                  border: `1px solid ${activeTabConfig.accent}30`
                }}
              >
                {React.createElement(activeTabConfig.icon, {
                  className: `w-4 h-4 ${activeTabConfig.color}`,
                })}
              </div>
              <div>
                <h2 className="font-display font-semibold text-white text-sm">{activeTabConfig.label}</h2>
                <p className="text-cyber-muted text-xs font-mono">Analysis module active</p>
              </div>
              <div className="ml-auto flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-mono text-[10px] text-emerald-400">READY</span>
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.2 }}
              >
                {activeTab === 'url'     && <UrlAnalyzer onResult={handleResult} />}
                {activeTab === 'text'    && <TextAnalyzer onResult={handleResult} />}
                {activeTab === 'file'    && <FileScanAnalyzer onResult={handleResult} />}
                {activeTab === 'media'   && <MediaAnalyzer onResult={handleResult} />}
                {activeTab === 'anomaly' && <AnomalyDetector onResult={handleResult} />}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Trend chart */}
          <div className="cyber-card rounded-2xl p-6">
            <div className="flex items-center justify-between mb-5">
              <h2 className="font-display font-semibold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-cyber-accent" />
                7-Day Scan Trend
              </h2>
              <span className="font-mono text-[10px] text-cyber-muted px-2 py-1 rounded-md bg-cyber-surface border border-cyber-border">
                LAST 7 DAYS
              </span>
            </div>
            <TrendChart data={trend} />
            <div className="flex gap-5 mt-4 justify-center">
              <div className="flex items-center gap-1.5 text-xs text-cyber-muted font-mono">
                <div className="w-3 h-1 rounded-full bg-cyber-accent" />
                Scans
              </div>
              <div className="flex items-center gap-1.5 text-xs text-cyber-muted font-mono">
                <div className="w-3 h-1 rounded-full bg-orange-400" />
                Avg Risk
              </div>
            </div>
          </div>
        </div>

        {/* Right: AI Analysis Report (2 cols) */}
        <div className="xl:col-span-2 space-y-4">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-cyber-accent" />
            <h2 className="font-display font-semibold text-white">AI Analysis Report</h2>
            {result && (
              <span className="ml-auto flex items-center gap-1.5 text-[10px] font-mono text-emerald-400">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                COMPLETE
              </span>
            )}
          </div>
          <ExplanationPanel result={result} />
        </div>
      </div>
    </div>
  );
}
