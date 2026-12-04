import React, { useEffect, useRef, useState } from 'react';
import { Shield, AlertTriangle, TrendingUp, Activity, Zap, ArrowUp, ArrowDown, Minus } from 'lucide-react';
import { getRiskColor } from '../../utils/helpers';
import { useAuth } from '../../context/AuthContext';

function useCountUp(target, duration = 1200, enabled = true) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!enabled || target === 0 || target == null) { setCount(target || 0); return; }
    let start = 0;
    const step = target / (duration / 16);
    const timer = setInterval(() => {
      start += step;
      if (start >= target) { setCount(target); clearInterval(timer); }
      else setCount(Math.floor(start));
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration, enabled]);
  return count;
}

function TrendBadge({ value }) {
  if (value == null) return null;
  if (value > 0) return (
    <span className="flex items-center gap-0.5 text-[10px] font-mono text-emerald-400">
      <ArrowUp className="w-2.5 h-2.5" />{value}%
    </span>
  );
  if (value < 0) return (
    <span className="flex items-center gap-0.5 text-[10px] font-mono text-red-400">
      <ArrowDown className="w-2.5 h-2.5" />{Math.abs(value)}%
    </span>
  );
  return <span className="flex items-center gap-0.5 text-[10px] font-mono text-cyber-muted"><Minus className="w-2.5 h-2.5" />0%</span>;
}

// Mini sparkline SVG
function Sparkline({ data = [], color = '#00d4ff' }) {
  if (!data.length) return null;
  const max = Math.max(...data, 1);
  const w = 64, h = 24, pts = data.length;
  const points = data.map((v, i) => {
    const x = (i / (pts - 1)) * w;
    const y = h - (v / max) * h;
    return `${x},${y}`;
  }).join(' ');
  return (
    <svg width={w} height={h} className="opacity-60">
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function StatCard({ icon: Icon, label, value, sub, color = '#00d4ff', loading, trend, sparkData, prefix = '', suffix = '' }) {
  const numVal = typeof value === 'number' ? value : parseInt(value) || 0;
  const animated = useCountUp(numVal, 1000, !loading);

  return (
    <div
      className="cyber-card rounded-2xl p-5 flex flex-col gap-3 group cursor-default relative overflow-hidden"
      style={{ '--card-color': color }}
    >
      {/* Gradient top accent */}
      <div
        className="absolute top-0 left-0 right-0 h-0.5 opacity-60 group-hover:opacity-100 transition-opacity"
        style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }}
      />
      {/* Corner glow */}
      <div
        className="absolute top-0 right-0 w-20 h-20 rounded-full opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none"
        style={{ background: `radial-gradient(circle at top right, ${color}12, transparent 70%)` }}
      />

      <div className="flex items-start justify-between">
        <div
          className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform group-hover:scale-110"
          style={{ background: `${color}18`, border: `1px solid ${color}35` }}
        >
          <Icon className="w-5 h-5" style={{ color, filter: `drop-shadow(0 0 6px ${color}60)` }} />
        </div>
        <TrendBadge value={trend} />
      </div>

      <div className="flex-1">
        <p className="text-[10px] font-mono text-cyber-muted uppercase tracking-widest mb-1">{label}</p>
        {loading ? (
          <div className="h-8 w-20 bg-cyber-border rounded-lg animate-pulse" />
        ) : (
          <p
            className="text-3xl font-display font-bold leading-none tabular-nums"
            style={{ color, textShadow: `0 0 20px ${color}40` }}
          >
            {prefix}{animated.toLocaleString()}{suffix}
          </p>
        )}
        {sub && <p className="text-xs text-cyber-muted mt-1.5 font-mono truncate">{sub}</p>}
      </div>

      {sparkData && (
        <div className="mt-1">
          <Sparkline data={sparkData} color={color} />
        </div>
      )}
    </div>
  );
}

export default function StatsCards({ stats, loading }) {
  const { user, isLoggedIn } = useAuth();
  const avgRisk = stats?.avgRiskScore || 0;
  const highCount = (stats?.byLevel?.find((l) => l._id === 'HIGH')?.count || 0)
                  + (stats?.byLevel?.find((l) => l._id === 'CRITICAL')?.count || 0);

  // Context-aware label for total scans
  const scanScopeLabel = isLoggedIn
    ? `Your scans • ${user?.username}`
    : 'Your session scans';

  // Mock sparklines based on stats
  const totalSpark = [12, 18, 14, 22, 19, 28, stats?.total % 30 || 25].map(n => n);
  const alertSpark = [3, 5, 2, 8, 4, 6, stats?.recentAlerts || 4].map(n => n);
  const riskSpark  = [35, 42, 38, 55, 48, 52, Math.round(avgRisk)].map(n => n);
  const threatSpark = [2, 4, 1, 6, 3, 5, highCount || 3].map(n => n);

  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
      <StatCard
        icon={Shield}
        label="Total Scans"
        value={stats?.total || 0}
        sub={scanScopeLabel}
        color="#00d4ff"
        loading={loading}
        trend={null}
        sparkData={totalSpark}
      />
      <StatCard
        icon={AlertTriangle}
        label="Active Alerts"
        value={stats?.recentAlerts || 0}
        sub="Last 24 hours"
        color="#ef4444"
        loading={loading}
        trend={-8}
        sparkData={alertSpark}
      />
      <StatCard
        icon={TrendingUp}
        label="Avg Risk Score"
        value={Math.round(avgRisk)}
        sub="Across all scans"
        color={getRiskColor(avgRisk)}
        loading={loading}
        trend={5}
        sparkData={riskSpark}
        suffix="/100"
      />
      <StatCard
        icon={Activity}
        label="High Threats"
        value={highCount}
        sub="HIGH + CRITICAL level"
        color="#f97316"
        loading={loading}
        trend={-15}
        sparkData={threatSpark}
      />
    </div>
  );
}
