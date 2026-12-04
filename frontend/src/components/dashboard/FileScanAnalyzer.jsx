import React, { useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useDropzone } from 'react-dropzone';
import { Upload, FileText, Loader2, AlertCircle, Shield, X, File, CheckCircle2 } from 'lucide-react';
import { scanFile } from '../../services/api';
import toast from 'react-hot-toast';

const MAX_SIZE_MB = 32;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

const formatBytes = (bytes) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1048576).toFixed(1)} MB`;
};

const getRiskColor = (level) => {
  if (level === 'MALICIOUS') return '#ef4444';
  if (level === 'SUSPICIOUS') return '#f59e0b';
  return '#10b981';
};

const SCAN_STEPS = [
  'Reading file structure...',
  'Checking magic bytes...',
  'Analyzing entropy...',
  'Scanning for malicious patterns...',
  'Running signature checks...',
  'Generating report...',
];

export default function FileScanAnalyzer({ onResult }) {
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [progress, setProgress] = useState(0);
  const [progressStep, setProgressStep] = useState('');

  const onDrop = useCallback((accepted, rejected) => {
    setError('');
    if (rejected.length > 0) {
      const reason = rejected[0].errors[0]?.message || 'File rejected';
      setError(reason);
      return;
    }
    if (accepted.length > 0) {
      setFile(accepted[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxSize: MAX_SIZE_BYTES,
    multiple: false,
  });

  const simulateProgress = () => {
    let step = 0;
    const interval = setInterval(() => {
      if (step < SCAN_STEPS.length) {
        setProgressStep(SCAN_STEPS[step]);
        setProgress(Math.round(((step + 1) / SCAN_STEPS.length) * 85));
        step++;
      } else {
        clearInterval(interval);
      }
    }, 500);
    return interval;
  };

  const handleScan = async () => {
    if (!file) return;
    setError('');
    setLoading(true);
    setProgress(5);

    const progressInterval = simulateProgress();

    try {
      const result = await scanFile(file);
      clearInterval(progressInterval);
      setProgress(100);
      setProgressStep('Scan complete!');

      setTimeout(() => {
        onResult(result);
        setProgress(0);
        setProgressStep('');
        const color = result.riskLevel === 'MALICIOUS' ? '🔴' : result.riskLevel === 'SUSPICIOUS' ? '🟡' : '🟢';
        toast.success(`${color} File scan complete — ${result.riskLevel}`);
      }, 400);
    } catch (err) {
      clearInterval(progressInterval);
      setProgress(0);
      setProgressStep('');
      setError(err.message);
      toast.error('File scan failed');
    } finally {
      setLoading(false);
    }
  };

  const removeFile = () => {
    setFile(null);
    setError('');
    setProgress(0);
  };

  return (
    <div className="space-y-4">
      {/* Drop zone */}
      {!file ? (
        <div
          {...getRootProps()}
          className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
            isDragActive
              ? 'border-cyber-accent bg-cyber-accent/5'
              : 'border-cyber-border hover:border-cyber-accent/50 hover:bg-cyber-surface/50'
          }`}
        >
          <input {...getInputProps()} />
          <Upload className={`w-10 h-10 mx-auto mb-3 ${isDragActive ? 'text-cyber-accent' : 'text-cyber-muted'}`} />
          <p className="text-sm font-medium text-cyber-text">
            {isDragActive ? 'Drop file to scan...' : 'Drag & drop any file here'}
          </p>
          <p className="text-xs text-cyber-muted mt-1">
            PDF, EXE, DOC, ZIP, JS, PY, SH and more — max {MAX_SIZE_MB}MB
          </p>
          <button
            type="button"
            className="mt-3 px-4 py-2 rounded-lg bg-cyber-surface border border-cyber-border text-cyber-muted hover:text-cyber-accent hover:border-cyber-accent/30 font-mono text-xs transition-colors"
          >
            Browse Files
          </button>
        </div>
      ) : (
        // File selected preview
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex items-center gap-3 p-4 rounded-xl bg-cyber-surface border border-cyber-border"
        >
          <div className="w-10 h-10 rounded-lg bg-cyber-accent/10 border border-cyber-accent/20 flex items-center justify-center flex-shrink-0">
            <File className="w-5 h-5 text-cyber-accent" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">{file.name}</p>
            <p className="font-mono text-xs text-cyber-muted">{formatBytes(file.size)} · {file.type || 'unknown type'}</p>
          </div>
          {!loading && (
            <button onClick={removeFile} className="text-cyber-muted hover:text-red-400 transition-colors">
              <X className="w-4 h-4" />
            </button>
          )}
        </motion.div>
      )}

      {/* Error */}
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
              <span className="font-mono text-xs text-cyber-muted">{progressStep}</span>
              <span className="font-mono text-xs text-cyber-accent">{progress}%</span>
            </div>
            <div className="h-1.5 bg-cyber-surface rounded-full overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-gradient-to-r from-cyber-accent to-cyber-accent2"
                animate={{ width: `${progress}%` }}
                transition={{ duration: 0.4 }}
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Scan button */}
      <button
        onClick={handleScan}
        disabled={!file || loading}
        className="cyber-btn w-full py-3 rounded-xl font-mono text-sm font-semibold flex items-center justify-center gap-2"
      >
        {loading ? (
          <><Loader2 className="w-4 h-4 animate-spin" /> Scanning File...</>
        ) : (
          <><Shield className="w-4 h-4" /> Scan File for Threats</>
        )}
      </button>

      {/* Info */}
      <div className="text-xs text-cyber-muted font-mono space-y-0.5">
        <p>✓ Magic byte verification · Entropy analysis · String scanning</p>
        <p>✓ PDF/Office macro detection · ClamAV (if installed)</p>
      </div>
    </div>
  );
}
