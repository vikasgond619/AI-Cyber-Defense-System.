export const getRiskColor = (score) => {
  if (score >= 80) return '#ef4444';
  if (score >= 60) return '#f97316';
  if (score >= 40) return '#f59e0b';
  if (score >= 20) return '#84cc16';
  return '#10b981';
};

export const getRiskLevel = (score) => {
  if (score >= 80) return 'CRITICAL';
  if (score >= 60) return 'HIGH';
  if (score >= 40) return 'MEDIUM';
  if (score >= 20) return 'LOW';
  return 'SAFE';
};

export const getRiskBadgeClass = (level) => {
  const map = {
    SAFE: 'risk-badge-safe',
    LOW: 'risk-badge-low',
    MEDIUM: 'risk-badge-medium',
    HIGH: 'risk-badge-high',
    CRITICAL: 'risk-badge-critical',
  };
  return map[level] || 'risk-badge-safe';
};

export const formatDate = (dateStr) => {
  const d = new Date(dateStr);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
};

export const formatBytes = (bytes) => {
  if (bytes < 1024) return bytes + ' B';
  if (bytes < 1048576) return (bytes / 1024).toFixed(1) + ' KB';
  return (bytes / 1048576).toFixed(1) + ' MB';
};

export const typeIcons = {
  URL: '🔗',
  TEXT: '📝',
  MEDIA: '🎭',
  ANOMALY: '📊',
};

export const typeLabels = {
  URL: 'URL Analysis',
  TEXT: 'Prompt Injection',
  MEDIA: 'Deepfake Detection',
  ANOMALY: 'Anomaly Detection',
};

export const clsx = (...classes) => classes.filter(Boolean).join(' ');
