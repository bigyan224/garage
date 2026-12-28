import { supabase } from './supabase.js';

// Same Render backend + Supabase JWTs as the mobile app.
const BASE = (import.meta.env.VITE_API_BASE_URL || 'https://garage-4mt5.onrender.com/api/v1').replace(/\/$/, '');

let tokenGetter = async () => {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token || null;
};
export function setTokenGetter(fn) {
  tokenGetter = fn;
}

async function request(path, options = {}) {
  const token = options.skipAuth ? null : await tokenGetter().catch(() => null);
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method: options.method || 'GET',
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    const err = new Error('Cannot reach the server. Check your internet connection.');
    err.status = 0;
    throw err;
  }
  const body = await res.json().catch(() => null);
  if (!res.ok || !body || body.success !== true) {
    const err = new Error((body && body.message) || `Server error (${res.status})`);
    err.status = res.status;
    if (body && body.code) err.code = body.code;
    if (body && body.subscription) err.subscription = body.subscription;
    throw err;
  }
  return body.data;
}

export const api = {
  base: BASE,
  me: () => request('/auth/me'),
  health: () => request('/health', { skipAuth: true }),
  garages: () => request('/garages').then((d) => d.garages),
  renameGarage: (id, name) =>
    request(`/garages/${id}`, { method: 'PATCH', body: { name } }).then((d) => d.garage),
  graceExtend: () => request('/auth/grace-extend', { method: 'POST' }),
  acceptTerms: (version) => request('/auth/accept-terms', { method: 'POST', body: { version } }),

  syncAll: () => request('/sync/all'),
  dashboard: () => request('/stats/dashboard'),
  vehicles: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
    return request(`/vehicles${qs ? `?${qs}` : ''}`).then((d) => d.vehicles);
  },
  vehicle: (id) => request(`/vehicles/${id}`).then((d) => d.vehicle),
  createVehicle: (payload) =>
    request('/vehicles', { method: 'POST', body: payload }).then((d) => d.vehicle),
  updateVehicle: (id, payload) =>
    request(`/vehicles/${id}`, { method: 'PATCH', body: payload }).then((d) => d.vehicle),
  services: (vehicleId) =>
    request(`/vehicles/${vehicleId}/service-records`).then((d) => d.serviceRecords),
  createService: (vehicleId, payload) =>
    request(`/vehicles/${vehicleId}/service-records`, { method: 'POST', body: payload }).then(
      (d) => d.serviceRecord
    ),
  updateService: (vehicleId, recordId, payload) =>
    request(`/vehicles/${vehicleId}/service-records/${recordId}`, {
      method: 'PATCH',
      body: payload,
    }).then((d) => d.serviceRecord),
  sales: () => request('/sales').then((d) => d.sales),
  createSale: (payload) =>
    request('/sales', { method: 'POST', body: payload }).then((d) => d.sale),
  expenses: () => request('/expenses').then((d) => d.expenses),
  createExpense: (payload) =>
    request('/expenses', { method: 'POST', body: payload }).then((d) => d.expense),
  dues: () => request('/dues/pending'),
  reportCalendar: (bsYear, bsMonth) => request(`/reports/calendar?bsYear=${bsYear}&bsMonth=${bsMonth}`),
  reportSummary: (params) =>
    request(`/reports/summary?${new URLSearchParams(params).toString()}`),
  reportDay: (date) => request(`/reports/day?date=${encodeURIComponent(date)}`),
  recentServices: (limit = 20) =>
    request(`/service-records/recent?limit=${limit}`).then((d) => d.serviceRecords),
  activeServices: (limit = 5) =>
    request(`/service-records/active?limit=${limit}`).then((d) => d.serviceRecords),
  transactions: (limit = 8) =>
    request(`/transactions/recent?limit=${limit}`).then((d) => d.transactions),
  reminders: () => request('/reminders/upcoming').then((d) => d.reminders),
};
