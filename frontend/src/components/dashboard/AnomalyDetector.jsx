import React, { useState } from 'react';
import { Activity, Loader2, AlertCircle, Plus, Trash2, Shuffle } from 'lucide-react';
import { detectAnomaly } from '../../services/api';
import toast from 'react-hot-toast';

const PRESETS = {
  'Normal Traffic': Array.from({ length: 20 }, () => Math.floor(Math.random() * 40 + 60)),
  'Spike Attack': [60, 62, 58, 61, 59, 63, 60, 58, 62, 61, 580, 62, 59, 61, 60, 63, 58, 62, 60, 61],
  'Gradual Escalation': Array.from({ length: 20 }, (_, i) => i * 8 + 10),
  'Bot Pattern': [100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100, 100],
};

export default function AnomalyDetector({ onResult }) {
  const [rawInput, setRawInput] = useState('');
  const [label, setLabel] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const parseData = (input) => {
    return input
      .split(/[\n,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map(Number)
      .filter((n) => !isNaN(n));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const data = parseData(rawInput);
    if (data.length < 3) {
      setError('Enter at least 3 numeric data points');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const result = await detectAnomaly(data, label || 'Dataset');
      onResult(result);
      toast.success('Anomaly detection complete');
    } catch (err) {
      setError(err.message);
      toast.error('Detection failed');
    } finally {
      setLoading(false);
    }
  };

  const loadPreset = (name) => {
    setRawInput(PRESETS[name].join(', '));
    setLabel(name);
    setError('');
  };

  const parsedCount = parseData(rawInput).length;

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3">
        {/* Label */}
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          placeholder="Dataset label (optional)..."
          className="cyber-input w-full px-4 py-2.5 rounded-xl text-sm"
        />

        {/* Data input */}
        <div className="relative">
          <textarea
            value={rawInput}
            onChange={(e) => { setRawInput(e.target.value); setError(''); }}
            placeholder="Enter numbers separated by commas, spaces, or newlines...&#10;Example: 45, 47, 46, 250, 48, 44, 46"
            rows={5}
            className="cyber-input w-full px-4 py-3 rounded-xl font-mono text-sm resize-none"
          />
          <div className="absolute bottom-3 right-3 font-mono text-xs text-cyber-muted">
            {parsedCount} points
          </div>
        </div>

        {error && (
          <div className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading || parsedCount < 3}
          className="cyber-btn w-full py-3 rounded-xl font-mono text-sm font-semibold flex items-center justify-center gap-2"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" />
              <span className="loading-dots">Detecting anomalies<span>.</span><span>.</span><span>.</span></span>
            </>
          ) : (
            <>
              <Activity className="w-4 h-4" />
              Detect Anomalies
            </>
          )}
        </button>
      </form>

      {/* Presets */}
      <div>
        <p className="text-xs text-cyber-muted mb-2 font-mono">LOAD PRESET:</p>
        <div className="grid grid-cols-2 gap-2">
          {Object.keys(PRESETS).map((name) => (
            <button
              key={name}
              onClick={() => loadPreset(name)}
              className="text-xs px-3 py-2 rounded-lg bg-cyber-surface border border-cyber-border text-cyber-muted hover:text-cyber-accent hover:border-cyber-accent/30 transition-colors text-left"
            >
              <Shuffle className="w-3 h-3 inline mr-1.5 opacity-60" />
              {name}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
