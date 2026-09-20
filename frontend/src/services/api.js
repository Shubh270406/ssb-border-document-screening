import axios from 'axios';

// Production backend fallback for Android Capacitor APK
const PROD_BACKEND_ORIGIN = 'https://ssb-border-document-screening.vercel.app';

// Detect if running inside Capacitor Android WebView
const isCapacitorNative = () => {
  if (typeof window === 'undefined') return false;
  return (
    !!window.Capacitor?.isNativePlatform?.() ||
    window.location.protocol === 'capacitor:' ||
    (window.location.protocol === 'http:' && window.location.hostname === 'localhost' && window.location.port === '')
  );
};

// Dynamically resolve API URL:
// 1. Explicit Vite environment variable VITE_API_BASE_URL (if provided)
// 2. Local Vite standalone dev server (default port 5173 -> backend at :8000)
// 3. Android Capacitor native environment -> deployed production API
// 4. Same-origin relative path /api/v1 (production web app on Vercel/Docker)
const getApiBaseUrl = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    const base = import.meta.env.VITE_API_BASE_URL.replace(/\/+$/, '');
    return base.endsWith('/api/v1') ? base : `${base}/api/v1`;
  }
  // Standalone dev server
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return 'http://localhost:8000/api/v1';
  }
  // Native Android Capacitor WebView (must not call localhost)
  if (isCapacitorNative()) {
    return `${PROD_BACKEND_ORIGIN}/api/v1`;
  }
  return '/api/v1';
};

export const API_BASE_URL = getApiBaseUrl();

// Helper to resolve backend origin for static assets (uploads, sample documents, heatmaps)
export const getBackendOrigin = () => {
  if (import.meta.env.VITE_API_BASE_URL) {
    return import.meta.env.VITE_API_BASE_URL.replace(/\/api\/v1\/?$/, '').replace(/\/+$/, '');
  }
  if (typeof window !== 'undefined' && window.location.port === '5173') {
    return 'http://localhost:8000';
  }
  if (isCapacitorNative()) {
    return PROD_BACKEND_ORIGIN;
  }
  return '';
};

export const resolveAssetUrl = (url) => {
  if (!url) return '';
  if (url.startsWith('http://') || url.startsWith('https://') || url.startsWith('blob:') || url.startsWith('data:')) {
    return url;
  }
  const origin = getBackendOrigin();
  if (origin) {
    return `${origin}${url.startsWith('/') ? '' : '/'}${url}`;
  }
  return url;
};

export const api = axios.create({
  baseURL: API_BASE_URL,
});

// Attach Authorization Bearer token to all outgoing authenticated requests
api.interceptors.request.use(
  (config) => {
    try {
      const token = localStorage.getItem('ssb_token');
      if (token) {
        if (config.headers && typeof config.headers.set === 'function') {
          if (!config.headers.has('Authorization')) {
            config.headers.set('Authorization', `Bearer ${token}`);
          }
        } else {
          config.headers = config.headers || {};
          if (!config.headers.Authorization && !config.headers.authorization) {
            config.headers.Authorization = `Bearer ${token}`;
          }
        }
      }
    } catch {
      // Graceful fallback if localStorage is disabled
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Centralized Response Interceptor: 401 unauthenticated session handling
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      const reqUrl = error.config?.url || '';
      const isLoginRequest = reqUrl.includes('/auth/login');

      if (!isLoginRequest) {
        try {
          localStorage.removeItem('ssb_token');
          localStorage.removeItem('ssb_officer');
        } catch {}
        if (typeof window !== 'undefined') {
          const currentPath = window.location.pathname;
          if (currentPath.startsWith('/admin') && !currentPath.startsWith('/admin/login')) {
            window.location.href = '/admin/login';
          } else if (!currentPath.startsWith('/login') && !currentPath.startsWith('/admin/login')) {
            window.location.href = '/login';
          }
        }
      }
    }
    return Promise.reject(error);
  }
);

export const loginOfficer = async (badgeId, password) => {
  const response = await api.post('/auth/login', { badge_id: badgeId, password });
  return response.data;
};

export const getCurrentUser = async () => {
  const response = await api.get('/auth/me');
  return response.data;
};

export const switchCheckpoint = async (checkpointId, badgeId) => {
  const response = await api.post('/auth/checkpoint', {
    checkpoint_id: checkpointId,
    badge_id: badgeId,
  });
  return response.data;
};

export const logoutOfficer = async () => {
  try {
    await api.post('/auth/logout');
  } catch (e) {
    console.warn('Backend logout recording failed:', e);
  } finally {
    try {
      localStorage.removeItem('ssb_token');
      localStorage.removeItem('ssb_officer');
    } catch {}
  }
};

export const getSystemStatus = async () => {
  const response = await api.get('/system/status');
  return response.data;
};

export const getSystemHealth = async () => {
  const response = await api.get('/system/health');
  return response.data;
};

export const getCheckpoints = async (params = {}) => {
  const response = await api.get('/checkpoints', { params });
  return response.data;
};

export const getOfficers = async (params = {}) => {
  const response = await api.get('/officers', { params });
  return response.data;
};

export const uploadDocument = async (formData) => {
  const response = await api.post('/screening/upload-document', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const analyzeForensics = async (formData) => {
  const response = await api.post('/screening/analyze-forensics', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const verifyFace = async (formData) => {
  const response = await api.post('/screening/verify-face', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const evaluateRisk = async (payload) => {
  const response = await api.post('/screening/evaluate-risk', payload);
  return response.data;
};

export const recordDecision = async (screeningId, decision, notes) => {
  const response = await api.post('/screening/record-decision', {
    screening_id: screeningId,
    officer_decision: decision,
    officer_notes: notes,
  });
  return response.data;
};

export const submitDecision = recordDecision;

export const getCalibratedScenarios = async () => {
  const response = await api.get('/screening/scenarios');
  return response.data;
};

export const getScenarioSampleBlob = async (scenarioKey, sampleType) => {
  const response = await api.get(`/screening/scenarios/${encodeURIComponent(scenarioKey)}/sample/${encodeURIComponent(sampleType)}`, {
    responseType: 'blob',
  });
  return response.data;
};

export const scanDocument = async (formData) => {
  const response = await api.post('/screening/scan', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data;
};

export const getAuditLogs = async (params = {}) => {
  const response = await api.get('/audit/logs', { params });
  return response.data;
};

export const getAuditLogById = async (logId) => {
  const response = await api.get(`/audit/logs/${logId}`);
  return response.data;
};

export const getScreeningHistory = async (screeningId) => {
  const response = await api.get(`/screening/history/${screeningId}`);
  return response.data;
};

export const verifyAuditChain = async () => {
  const response = await api.get('/audit/verify-chain');
  return response.data;
};

export const exportAuditLogsCsv = async (params = {}) => {
  const response = await api.get('/audit/export', {
    params,
    responseType: 'blob',
  });
  const blob = new Blob([response.data], { type: 'text/csv;charset=utf-8;' });
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  link.setAttribute('download', `ssb_audit_logs_${timestamp}.csv`);
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
};

export const getBlacklistDocuments = async (params = {}) => {
  const response = await api.get('/reference/blacklist', { params });
  return response.data;
};

export const addBlacklistDocument = async (payload) => {
  const response = await api.post('/reference/blacklist', payload);
  return response.data;
};

export const createOfficer = async (payload) => {
  const response = await api.post('/officers', payload);
  return response.data;
};

export const createCheckpoint = async (payload) => {
  const response = await api.post('/checkpoints', payload);
  return response.data;
};

export const updateOfficer = async (officerId, payload) => {
  const response = await api.patch(`/officers/${officerId}`, payload);
  return response.data;
};

export const getSecurityEvents = async (params = {}) => {
  const response = await api.get('/auth/security-events', { params });
  return response.data;
};

export const getReferenceDocuments = async (params = {}) => {
  const response = await api.get('/reference/documents', { params });
  return response.data;
};
