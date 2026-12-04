import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Link2, Loader2, Shield, AlertCircle,
  Clock, Wifi, Database, AlertTriangle, Layers,
} from 'lucide-react';
import { analyzeUrl } from '../../services/api';
import { useApp } from '../../App';
import toast from 'react-hot-toast';

// ── Step 2: URL extraction ────────────────────────────────────────────────────
const URL_EXTRACT_REGEX = /(https?:\/\/[^\s"'<>[\]()]+)/gi;

function extractUrls(raw) {
  const matches = raw.match(URL_EXTRACT_REGEX) || [];
  return matches.map((u) => u.replace(/[.,;:!?)"']+$/, ''));
}

function validateInput(raw) {
  if (!raw || raw.trim().length === 0) return { error: 'Please enter a URL' };
  if (raw.trim().length > 5000) return { error: 'Input is too long (max 5000 characters)' };

  const found = extractUrls(raw.trim());
  if (found.length > 0) return { urls: found };

  // Bare domain fallback
  const withScheme = `https://${raw.trim()}`;
  try {
    new URL(withScheme);
    return { urls: [withScheme] };
  } catch {
    return { error: 'No valid URL found — please include http:// or https://' };
  }
}

// ── Step 4: Source status badge ───────────────────────────────────────────────
const STATUS_META = {
  ok:                 { label: 'OK',           color: 'text-green-400 border-green-500/30 bg-green-500/10' },
  cache_hit:          { label: 'CACHED',       color: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10' },
  pending_first_scan: { label: 'PENDING VT',   color: 'text-yellow-400 border-yellow-500/30 bg-yellow-500/10' },
  rate_limited:       { label: 'RATE LIMITED', color: 'text-orange-400 border-orange-500/30 bg-orange-500/10' },
  not_configured:     { label: 'NOT SET',      color: 'text-gray-400 border-gray-500/30 bg-gray-500/10' },
  error:              { label: 'ERROR',        color: 'text-red-400 border-red-500/30 bg-red-500/10' },
};

function SourceBadge({ label, status }) {
  const meta = STATUS_META[status] || STATUS_META.not_configured;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border font-mono text-[10px] tracking-wider ${meta.color}`}>
      {label}: {meta.label}
    </span>
  );
}

const SCAN_STEPS = [
  'Parsing URL structure...',
  'Running heuristic analysis...',
  'Checking domain patterns...',
  'Querying threat databases...',
  'Computing risk score...',
  'Generating AI explanation...',
];

const getSocketUrl = () => {
  if (process.env.REACT_APP_SOCKET_URL) return process.env.REACT_APP_SOCKET_URL;
  if (typeof window !== 'undefined') {
    const customBackend = localStorage.getItem('cyber_backend_url');
    if (customBackend) return customBackend.replace(/\/$/, '');
  }
  return 'http://localhost:5000';
};

const SOCKET_URL = getSocketUrl();

export default function UrlAnalyzer({ onResult }) {
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [awaitingBackground, setAwaitingBackground] = useState(false);
  const [error, setError] = useState('');
  const [extractedUrls, setExtractedUrls] = useState([]);
  const [progress, setProgress] = useState(0);
  const [progressStep, setProgressStep] = useState('');
  const [sourceStatuses, setSourceStatuses] = useState(null);

  // Use the existing socket from AppContext (avoids creating a duplicate connection)
  // We keep a local ref as fallback if context socket isn't available
  const localSocketRef = useRef(null);
  const progressIntervalRef = useRef(null);

  // Get the app-level socket context (may be undefined on first render)
  let appContext = {};
  try {
    appContext = useApp() || {};
  } catch (e) {
    // fallback if context not available
  }

  // ── Step 1: Ensure we have a socket (reuse app-level or create local) ────────
  useEffect(() => {
    // Only create a local socket if the app context doesn't expose one
    if (!localSocketRef.current) {
      const { io } = require('socket.io-client');
      localSocketRef.current = io(SOCKET_URL, {
        transports: ['websocket', 'polling'],
        reconnectionAttempts: 5,
      });
    }
    return () => {
      if (localSocketRef.current) {
        localSocketRef.current.disconnect();
        localSocketRef.current = null;
      }
    };
  }, []);

  // ── Step 1: Subscribe to a per-scan room ─────────────────────────────────────
  const subscribeScanRoom = useCallback((scanId) => {
    const socket = localSocketRef.current;
    if (!socket) return;

    socket.emit('join-scan-room', scanId);

    const handler = (result) => {
      // Only handle result for THIS scan
      if (result.scanId !== scanId) return;

      clearInterval(progressIntervalRef.current);
      setProgress(100);
      setProgressStep('Analysis complete!');

      setTimeout(() => {
        setLoading(false);
        setAwaitingBackground(false);
        setProgress(0);
        setProgressStep('');
        setSourceStatuses(null);

        if (result.success) {
          onResult(result);
          toast.success(`Scan complete — ${result.threatType || result.riskLevel || 'Done'}`);
        } else {
          setError(result.error || 'Background analysis failed');
          toast.error('Scan failed');
        }
      }, 300);

      socket.off('url-scan-complete', handler);
    };

    socket.on('url-scan-complete', handler);
  }, [onResult]);

  const simulateProgress = () => {
    let step = 0;
    progressIntervalRef.current = setInterval(() => {
      if (step < SCAN_STEPS.length) {
        setProgressStep(SCAN_STEPS[step]);
        setProgress(Math.round(((step + 1) / SCAN_STEPS.length) * 85));
        step++;
      }
    }, 600);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const validation = validateInput(url);
    if (validation.error) {
      setError(validation.error);
      return;
    }

    setError('');
    setExtractedUrls(validation.urls || []);
    setLoading(true);
    setProgress(5);
    simulateProgress();

    try {
      const response = await analyzeUrl(url.trim());

      // ── Step 1: Queued async response ────────────────────────────────────────
      if (response.scanId) {
        clearInterval(progressIntervalRef.current);
        setProgressStep('Heuristic scan done — awaiting full analysis...');
        setProgress(50);
        setAwaitingBackground(true);

        // Step 4: show source statuses immediately
        if (response.apiSources) setSourceStatuses(response.apiSources);

        if (response.multi && Array.isArray(response.scans)) {
          // Multiple URLs
          response.scans.forEach((scan) => subscribeScanRoom(scan.scanId));
          toast.success(`${response.scans.length} URLs queued — results arriving live`);
          onResult({ multi: true, scans: response.scans, preliminary: true });
          setLoading(false);
          setAwaitingBackground(false);
          setProgress(0);
          setProgressStep('');
        } else {
          // Single URL — subscribe and show heuristic preview
          subscribeScanRoom(response.scanId);
          if (response.heuristicRiskScore !== undefined) {
            onResult({
              ...response,
              riskScore: response.heuristicRiskScore,
              indicators: response.heuristicIndicators,
              preliminary: true,
            });
          }
        }
      } else {
        // Synchronous fallback
        clearInterval(progressIntervalRef.current);
        setProgress(100);
        setProgressStep('Analysis complete!');
        setTimeout(() => {
          onResult(response);
          setProgress(0);
          setProgressStep('');
          toast.success(`Scan complete — ${response.threatType || response.riskLevel}`);
        }, 300);
        setLoading(false);
      }
    } catch (err) {
      clearInterval(progressIntervalRef.current);
      setProgress(0);
      setProgressStep('');
      setAwaitingBackground(false);
      setError(err.message || 'Network error — make sure the backend is running on port 5000');
      toast.error('Scan failed');
      setLoading(false);
    }
  };

  const handleChange = (e) => {
    const val = e.target.value;
    setUrl(val);
    if (error) setError('');
    const found = extractUrls(val);
    setExtractedUrls(found.length > 1 ? found : []);
  };

  // Allow Enter to submit from the input field directly
  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!loading && url.trim()) handleSubmit(e);
    }
  };

  const examples = [
    { label: '🔴 Phishing', url: 'http://paypal-secure-login.tk/verify-account' },
    { label: '🟡 Embedded', url: 'Check out https://evil-phish.xyz/login - free prize!' },
    { label: '🟢 Safe', url: 'https://github.com' },
  ];

  return (
    <div className="space-y-4">
      <form onSubmit={handleSubmit} className="space-y-3">

        {/* URL input — standard input, Enter submits */}
        <div className="relative">
          <Link2 className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-cyber-muted" />
          <input
            type="text"
            value={url}
            onChange={handleChange}
            onKeyDown={handleKeyDown}
            placeholder="https://example.com — or paste text containing a URL"
            className={`cyber-input w-full pl-11 pr-4 py-3 rounded-xl font-mono text-sm transition-all ${
              error ? 'border-red-500/60 focus:border-red-500' : ''
            }`}
            disabled={loading}
            autoComplete="off"
            spellCheck={false}
          />
        </div>

        {/* Step 2: Multi-URL extraction notice */}
        <AnimatePresence>
          {extractedUrls.length > 1 && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-start gap-2 text-cyan-400 text-sm bg-cyan-500/10 border border-cyan-500/20 rounded-lg px-4 py-2"
            >
              <Layers className="w-4 h-4 flex-shrink-0 mt-0.5" />
              <span className="font-mono text-xs">
                {extractedUrls.length} URLs detected — each will be scanned separately
              </span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Validation error */}
        <AnimatePresence>
          {error && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-2 text-red-400 text-sm bg-red-500/10 border border-red-500/20 rounded-lg px-4 py-2"
            >
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Progress */}
        <AnimatePresence>
          {loading && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              className="space-y-2"
            >
              <div className="flex justify-between items-center">
                <span className="font-mono text-xs text-cyber-muted flex items-center gap-1.5">
                  {awaitingBackground && <Clock className="w-3 h-3 text-yellow-400 animate-pulse" />}
                  {progressStep}
                </span>
                <span className="font-mono text-xs text-cyber-accent">{progress}%</span>
              </div>
              <div className="h-1.5 bg-cyber-surface rounded-full overflow-hidden">
                <motion.div
                  className={`h-full rounded-full bg-gradient-to-r ${
                    awaitingBackground
                      ? 'from-yellow-500 to-orange-500'
                      : 'from-cyber-accent to-cyber-accent2'
                  }`}
                  animate={{ width: `${progress}%` }}
                  transition={{ duration: 0.4 }}
                />
              </div>

              {/* Step 4: Source status badges */}
              {awaitingBackground && sourceStatuses && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  <SourceBadge label="VT" status={sourceStatuses.virusTotal?.status} />
                  <SourceBadge label="GSB" status={sourceStatuses.googleSafeBrowsing?.status} />
                  {sourceStatuses.virusTotal?.status === 'pending_first_scan' && (
                    <span className="font-mono text-[10px] text-yellow-400 flex items-center gap-1">
                      <Wifi className="w-3 h-3" /> Waiting for VirusTotal...
                    </span>
                  )}
                  {sourceStatuses.virusTotal?.status === 'cache_hit' && (
                    <span className="font-mono text-[10px] text-cyan-400 flex items-center gap-1">
                      <Database className="w-3 h-3" /> VT result from cache
                    </span>
                  )}
                  {sourceStatuses.virusTotal?.status === 'rate_limited' && (
                    <span className="font-mono text-[10px] text-orange-400 flex items-center gap-1">
                      <AlertTriangle className="w-3 h-3" /> VT rate limited
                    </span>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <button
          type="submit"
          disabled={loading || !url.trim()}
          className="cyber-btn w-full py-3 rounded-xl font-mono text-sm font-semibold flex items-center justify-center gap-2 transition-all"
        >
          {loading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> {awaitingBackground ? 'Awaiting full analysis...' : 'Scanning...'}</>
          ) : (
            <><Shield className="w-4 h-4" /> Analyze URL</>
          )}
        </button>
      </form>

      {/* Quick examples */}
      <div>
        <p className="text-xs text-cyber-muted mb-2 font-mono">QUICK TEST EXAMPLES:</p>
        <div className="flex flex-wrap gap-2">
          {examples.map((ex) => (
            <button
              key={ex.url}
              onClick={() => { setUrl(ex.url); setError(''); setExtractedUrls([]); }}
              disabled={loading}
              className="text-xs font-mono px-2.5 py-1.5 rounded-lg bg-cyber-surface border border-cyber-border text-cyber-muted hover:text-cyber-accent hover:border-cyber-accent/30 transition-colors disabled:opacity-40"
              title={ex.url}
            >
              {ex.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
