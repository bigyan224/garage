// GarageKhata admin API client. Base URL comes from VITE_API_BASE_URL
// (set on Vercel); defaults to the live Render backend.
const BASE = (import.meta.env.VITE_API_BASE_URL || 'https://garage-4mt5.onrender.com/api/v1').replace(/\/$/, '');

let token = localStorage.getItem('gk_admin_token') || '';
let onUnauthorized = null;

export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}
export function getToken() {
  return token;
}
export function setToken(next) {
  token = next || '';
  if (token) localStorage.setItem('gk_admin_token', token);
  else localStorage.removeItem('gk_admin_token');
}

async function request(path, options = {}) {
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const body = await res.json().catch(() => null);
  if (res.status === 401 && onUnauthorized) onUnauthorized();
  if (!res.ok || !body || body.success !== true) {
    const err = new Error((body && body.message) || `Server error (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return body.data;
}

const qs = (params = {}) => {
  const clean = Object.entries(params).filter(([, v]) => v !== undefined && v !== null && v !== '');
  const s = new URLSearchParams(clean).toString();
  return s ? `?${s}` : '';
};

export const api = {
  base: BASE,
  login: (email, password) => request('/admin/login', { method: 'POST', body: { email, password } }),
  me: () => request('/admin/me'),
  overview: () => request('/admin/overview'),
  renewals: (withinDays) => request(`/admin/renewals${qs({ withinDays })}`),
  daily: (days = 14, garageId) => request(`/admin/analytics/daily${qs({ days, garageId })}`),
  garages: ({ q = '', status = 'all' } = {}) => request(`/admin/garages${qs({ q, status })}`),
  garage: (id) => request(`/admin/garages/${id}`),
  updatePlan: (id, action, extra = {}) =>
    request(`/admin/garages/${id}/plan`, { method: 'PATCH', body: { action, ...extra } }),
  updateGarage: (id, info) => request(`/admin/garages/${id}`, { method: 'PATCH', body: info }),
  deleteGarage: (id) => request(`/admin/garages/${id}`, { method: 'DELETE' }),
  records: (id, type, params = {}) =>
    request(`/admin/garages/${id}/records${qs({ type, ...params })}`),
  payments: (params = {}) => request(`/admin/payments${qs(params)}`),
  recordPayment: (data) => request('/admin/payments', { method: 'POST', body: data }),
  deletePayment: (id) => request(`/admin/payments/${id}`, { method: 'DELETE' }),
};

export default api;
