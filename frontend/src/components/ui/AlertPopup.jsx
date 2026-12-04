import React, { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { AlertTriangle, X, ShieldAlert, Zap, Clock } from 'lucide-react';

export default function AlertPopup({ result, onClose }) {
  if (!result || result.riskScore < 60) return null;

  const color = result.riskScore >= 85 ? '#ef4444' : result.riskScore >= 70 ? '#f97316' : '#f59e0b';
  const label = result.riskScore >= 85 ? 'CRITICAL THREAT' : result.riskScore >= 70 ? 'HIGH RISK' : 'ELEVATED RISK';

  // ESC key to close
  useEffect(() => {
    const handler = (e) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md"
        onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
      >
        {/* Inset glow border */}
        <div className="absolute inset-0 pointer-events-none"
          style={{ boxShadow: `inset 0 0 80px ${color}20` }} />

        <motion.div
          initial={{ scale: 0.88, y: 24, opacity: 0 }}
          animate={{ scale: 1, y: 0, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 20 }}
          className="relative w-full max-w-lg rounded-2xl overflow-hidden"
          style={{
            background: 'linear-gradient(145deg, #0d1421, #111827)',
            border: `1.5px solid ${color}60`,
            boxShadow: `0 0 60px ${color}30, 0 0 120px ${color}10, 0 8px 40px rgba(0,0,0,0.7)`,
          }}
        >
          {/* Top accent bar */}
          <div className="h-0.5 w-full" style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }} />

          {/* Header strip */}
          <div className="flex items-center gap-3 px-6 py-4 border-b"
            style={{ borderColor: `${color}20`, background: `${color}08` }}>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ background: color }} />
              <span className="font-mono text-xs font-bold tracking-widest" style={{ color }}>
                ⚠ {label}
              </span>
            </div>
            <div className="flex-1" />
            <span className="font-mono text-[10px] text-cyber-muted flex items-center gap-1">
              <Clock className="w-3 h-3" />
              JUST NOW
            </span>
            <button
              onClick={onClose}
              className="ml-2 text-cyber-muted hover:text-white transition-colors p-1 rounded-lg hover:bg-white/5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-6 space-y-5">
            {/* Icon + name */}
            <div className="flex items-start gap-4">
              <motion.div
                animate={{ scale: [1, 1.08, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
                className="w-14 h-14 rounded-2xl flex items-center justify-center flex-shrink-0"
                style={{
                  background: `${color}15`,
                  border: `1.5px solid ${color}40`,
                  boxShadow: `0 0 20px ${color}20`,
                }}
              >
                <ShieldAlert className="w-7 h-7" style={{ color }} />
              </motion.div>
              <div className="flex-1 min-w-0">
                <p className="font-display text-lg font-bold text-white leading-snug">
                  {result.threatType || result.threatClassification}
                </p>
                <p className="font-mono text-xs text-cyber-muted mt-0.5">
                  Type: {result.type} · Score: <span style={{ color }} className="font-bold">{result.riskScore}/100</span>
                </p>
              </div>
            </div>

            {/* Risk bar */}
            <div>
              <div className="flex justify-between font-mono text-[10px] text-cyber-muted mb-1.5 tracking-widest">
                <span>RISK SCORE</span>
                <span style={{ color }} className="font-bold">{result.riskScore} / 100</span>
              </div>
              <div className="h-2.5 rounded-full bg-cyber-surface border border-cyber-border overflow-hidden">
                <motion.div
                  initial={{ width: 0 }}
                  animate={{ width: `${result.riskScore}%` }}
                  transition={{ duration: 0.8, ease: 'easeOut' }}
                  className="h-full rounded-full"
                  style={{
                    background: `linear-gradient(90deg, ${color}70, ${color})`,
                    boxShadow: `0 0 10px ${color}60`,
                  }}
                />
              </div>
              <div className="flex justify-between font-mono text-[9px] text-cyber-muted/40 mt-1">
                <span>Safe</span><span>Low</span><span>Medium</span><span>High</span><span>Critical</span>
              </div>
            </div>

            {/* Reasons */}
            {result.reasons?.length > 0 && (
              <div>
                <p className="font-mono text-[10px] text-cyber-muted tracking-widest mb-2">WHY IS THIS RISKY:</p>
                <div className="space-y-2">
                  {result.reasons.slice(0, 3).map((r, i) => (
                    <div key={i} className="flex items-start gap-2.5 px-3 py-2 rounded-lg bg-cyber-surface border border-cyber-border">
                      <AlertTriangle className="w-3.5 h-3.5 mt-0.5 flex-shrink-0" style={{ color }} />
                      <span className="text-xs text-cyber-text leading-relaxed">{r}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Actions */}
            <div className="flex gap-3 pt-1">
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl font-mono text-sm font-semibold text-cyber-muted border border-cyber-border hover:text-white hover:border-cyber-muted/60 transition-all"
              >
                Dismiss
              </button>
              <button
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl font-mono text-sm font-semibold flex items-center justify-center gap-2 transition-all"
                style={{
                  background: `${color}18`,
                  border: `1px solid ${color}50`,
                  color,
                }}
              >
                <Zap className="w-4 h-4" />
                View Report
              </button>
            </div>
          </div>

          {/* Bottom accent bar */}
          <div className="h-px w-full" style={{ background: `linear-gradient(90deg, transparent, ${color}40, transparent)` }} />
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
}
