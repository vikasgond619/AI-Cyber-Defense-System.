import axios from 'axios';

const getApiBase = () => {
  if (process.env.REACT_APP_API_URL) return process.env.REACT_APP_API_URL;
  if (typeof window !== 'undefined') {
    const customBackend = localStorage.getItem('cyber_backend_url');
    if (customBackend) return `${customBackend.replace(/\/$/, '')}/api`;
  }
  // Default to localhost:5000/api so local backend works seamlessly with Vercel frontend
  return 'http://localhost:5000/api';
};

const API_BASE = getApiBase();

const api = axios.create({
  baseURL: API_BASE,
  timeout: 60000,
  headers: {
    'x-session-id': sessionStorage.getItem('sessionId') || generateSessionId(),
  },
});

function generateSessionId() {
  const id = Math.random().toString(36).substring(2) + Date.now().toString(36);
  sessionStorage.setItem('sessionId', id);
  return id;
}

// Attach JWT token to every request if present
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('cyber_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Response interceptor for error handling
api.interceptors.response.use(
  (res) => res.data,
  (err) => {
    if (err.response?.status === 405) {
      return Promise.reject(new Error('Backend endpoint not connected. Please ensure Node.js backend is running on port 5000 or configure REACT_APP_API_URL in Vercel settings.'));
    }
    const message = err.response?.data?.error || err.message || 'Network error';
    return Promise.reject(new Error(message));
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────
export const authRegister = (data) => api.post('/auth/register', data);
export const authLogin = (data) => api.post('/auth/login', data);

// ── Analysis ──────────────────────────────────────────────────────────────────
export const analyzeUrl = (url) => api.post('/analyze-url', { url });
export const analyzeText = (text) => api.post('/analyze-text', { text });

export const analyzeMedia = (file, onProgress) => {
  const formData = new FormData();
  formData.append('media', file);
  return api.post('/analyze-media', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => onProgress && onProgress(Math.round((e.loaded * 100) / e.total)),
  });
};

export const detectAnomaly = (data, label) => api.post('/detect-anomaly', { data, label });

// File vulnerability scan
export const scanFile = (file, onProgress) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/scan-file', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
    onUploadProgress: (e) => onProgress && onProgress(Math.round((e.loaded * 100) / e.total)),
  });
};

// ── History ───────────────────────────────────────────────────────────────────
export const getHistory = (params) => api.get('/history', { params });
export const getStats = () => api.get('/history/stats');
export const getThreatById = (id) => api.get(`/history/${id}`);
export const deleteHistory = (ids) => api.delete('/history', { data: { ids } });

// ── Alerts ────────────────────────────────────────────────────────────────────
export const getAlerts = () => api.get('/alerts');
export const acknowledgeAlert = (id) => api.patch(`/alerts/${id}/acknowledge`);
export const acknowledgeAllAlerts = () => api.patch('/alerts/acknowledge-all');

export const checkHealth = () =>
  axios.get(`${API_BASE.replace('/api', '')}/health`).then((r) => r.data);

export default api;
