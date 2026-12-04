/**
 * RiskProgressBar.jsx — Animated risk score bar (green → yellow → red)
 * Shows score 0-100 with color coding and threat type badge
 */
import React from 'react';

const getBarColor = (score) => {
  if (score >= 70) return { bar: '#ef4444', glow: 'rgba(239,68,68,0.4)', label: 'text-red-400' };
  if (score >= 35) return { bar: '#f59e0b', glow: 'rgba(245,158,11,0.4)', label: 'text-amber-400' };
  return { bar: '#10b981', glow: 'rgba(16,185,129,0.4)', label: 'text-emerald-400' };
};

export default function RiskProgressBar({ score = 0, threatType = 'Safe', showLabel = true }) {
  const { bar, glow, label } = getBarColor(score);
  const pct = Math.min(score, 100);

  return (
    <div className="space-y-2">
      {showLabel && (
        <div className="flex items-center justify-between">
          <span className="font-mono text-xs text-cyber-muted">RISK SCORE</span>
          <div className="flex items-center gap-2">
            <span className={`font-mono text-sm font-bold ${label}`}>{score}/100</span>
            <span
              className="px-2 py-0.5 rounded-full text-xs font-mono font-semibold"
              style={{
                background: `${bar}20`,
                color: bar,
                border: `1px solid ${bar}40`,
              }}
            >
              {threatType}
            </span>
          </div>
        </div>
      )}

      {/* Track */}
      <div className="relative h-3 rounded-full bg-cyber-surface border border-cyber-border overflow-hidden">
        {/* Animated fill */}
        <div
          className="h-full rounded-full transition-all duration-700 ease-out"
          style={{
            width: `${pct}%`,
            background: `linear-gradient(90deg, ${bar}80, ${bar})`,
            boxShadow: pct > 10 ? `0 0 8px ${glow}` : 'none',
          }}
        />
        {score >= 70 && (
          <div
            className="absolute inset-0 rounded-full animate-pulse opacity-30"
            style={{ background: bar, width: `${pct}%` }}
          />
        )}
      </div>

      {/* Scale markers */}
      <div className="flex justify-between font-mono text-xs text-cyber-muted/50">
        <span>0</span>
        <span className="text-emerald-500/50">Safe</span>
        <span className="text-amber-500/50">Suspicious</span>
        <span className="text-red-500/50">Phishing</span>
        <span>100</span>
      </div>
    </div>
  );
}
