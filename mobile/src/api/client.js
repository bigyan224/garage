// Backend base URL comes from .env.local as EXPO_PUBLIC_API_BASE_URL
// (static dot-notation reference so Expo can inline it into the bundle).
// Fallback is localhost (Android emulator / web only). On a real phone with
// Expo Go, set the dev machine's LAN IP in mobile/.env.local.
const BASE_URL =
  process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:5000/api/v1';

// Active garage (tenant) id, set by the local store at init/switch.
// Sent as x-garage-id on every request; backend falls back to the
// default garage when absent (pre-auth tenancy).
let activeGarageId = null;
let authTokenGetter = null;

export function setActiveGarageId(id) {
  activeGarageId = id || null;
}

export function getActiveGarageId() {
  return activeGarageId;
}

// Registered by the root layout: () => Promise<string|null> Clerk token.
export function setAuthTokenGetter(fn) {
  authTokenGetter = fn;
}

let connectivityProvider = null;

export function setConnectivityProvider(fn) {
  connectivityProvider = fn;
}

// store-pos pattern (api.js authHeaders): offline, cap the token fetch
// at 4s so sync fast-fails; online, wait up to 15s for the REAL token.
// A slow token must delay the request, never strip credentials into a
// 401 that looks exactly like a dead session (seen live in store-pos).
// Render's free tier can also take >10s to wake, so requests get 45s;
// token acquisition and the HTTP call are timed separately.
const REQUEST_TIMEOUT_MS = 45000;

async function resolveAuthToken() {
  if (!authTokenGetter) return null;
  const offline = connectivityProvider ? connectivityProvider() === false : false;
  try {
    const tokenPromise = Promise.resolve().then(() => authTokenGetter());
    if (offline) {
      return await Promise.race([
        tokenPromise,
        new Promise((resolve) => setTimeout(() => resolve(null), 4000)),
      ]);
    }
    return await Promise.race([
      tokenPromise,
      new Promise((resolve) => setTimeout(() => resolve(null), 15000)),
    ]);
  } catch {
    return null;
  }
}

async function request(path, options = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (activeGarageId) headers['x-garage-id'] = activeGarageId;
  if (authTokenGetter) {
    try {
      const token = await resolveAuthToken();
      if (token) headers.Authorization = `Bearer ${token}`;
    } catch {
      // signed out / offline Clerk: header tenant path still works
    }
  }
  let res;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT_MS);
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      headers,
      signal: controller.signal,
      ...options,
    });
  } catch {
    const err = new Error(
      `Cannot reach the server at ${BASE_URL}. Check phone and PC are on the same Wi-Fi and the backend is running (npm run dev in backend/).`
    );
    err.status = 0; // network fault (retryable)
    throw err;
  } finally {
    clearTimeout(timer);
  }

  const body = await res.json().catch(() => null);
  if (!res.ok || !body || body.success !== true) {
    const err = new Error((body && body.message) || `Server error (${res.status})`);
    err.status = res.status;
    // Subscription-lock (402) payloads ride along so the local store can
    // flip the app into its locked state without another round trip.
    if (body && body.code) err.code = body.code;
    if (body && body.subscription) err.subscription = body.subscription;
    throw err;
  }
  return body.data;
}

export function searchVehicles(q, type) {
  const parts = [];
  if (q) parts.push(`q=${encodeURIComponent(q)}`);
  if (type && type !== 'all') parts.push(`type=${encodeURIComponent(type)}`);
  const qs = parts.join('&');
  return request(`/vehicles${qs ? `?${qs}` : ''}`).then((d) => d.vehicles);
}

export function getVehicle(id) {
  return request(`/vehicles/${id}`).then((d) => d.vehicle);
}

export function updateVehicle(id, payload) {
  return request(`/vehicles/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((d) => d.vehicle);
}

export function updateCustomer(id, payload) {
  return request(`/customers/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((d) => d.customer);
}

export function getServiceRecords(id) {
  return request(`/vehicles/${id}/service-records`).then((d) => d.serviceRecords);
}

export function registerVehicle(payload) {
  return request('/vehicles', {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((d) => d.vehicle);
}

export const API_BASE_URL = BASE_URL;

export function getDashboardStats() {
  return request('/stats/dashboard');
}

export function getRecentServices(limit = 20) {
  return request(`/service-records/recent?limit=${limit}`).then((d) => d.serviceRecords);
}

export function getHealth() {
  return request('/health');
}

// Device presence ping (admin panel: which phone / last login / online).
// Best-effort: callers swallow errors (offline phones simply go stale).
export function sendHeartbeat(payload) {
  return request('/auth/heartbeat', { method: 'POST', body: JSON.stringify(payload) });
}

export function getActiveServices(limit = 5) {
  return request(`/service-records/active?limit=${limit}`).then((d) => d.serviceRecords);
}

export function getRecentTransactions(limit = 8) {
  return request(`/transactions/recent?limit=${limit}`).then((d) => d.transactions);
}

export function getUpcomingReminders() {
  return request('/reminders/upcoming').then((d) => d.reminders);
}

export function createSale(payload) {
  return request('/sales', { method: 'POST', body: JSON.stringify(payload) }).then((d) => d.sale);
}

export function createExpense(payload) {
  return request('/expenses', { method: 'POST', body: JSON.stringify(payload) }).then((d) => d.expense);
}

export function updateServiceRecord(vehicleId, recordId, payload) {
  return request(`/vehicles/${vehicleId}/service-records/${recordId}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((d) => d.serviceRecord);
}

export function getReportCalendar(bsYear, bsMonth) {
  return request(`/reports/calendar?bsYear=${bsYear}&bsMonth=${bsMonth}`);
}

export function getReportSummary(params) {
  const qs = Object.entries(params)
    .map(([k, v]) => `${k}=${encodeURIComponent(v)}`)
    .join('&');
  return request(`/reports/summary?${qs}`);
}

export function getReportDay(dateStr) {
  return request(`/reports/day?date=${encodeURIComponent(dateStr)}`);
}

// Short-timeout reachability probe for the header status button.
export async function pingBackend(timeoutMs = 4000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE_URL}/health`, { signal: controller.signal });
    return res.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export function getGarages() {
  return request('/garages').then((d) => d.garages);
}

export function renameGarage(garageId, name) {
  return request(`/garages/${garageId}`, {
    method: 'PATCH',
    body: JSON.stringify({ name }),
  }).then((d) => d.garage);
}

export function getAuthMe() {
  return request('/auth/me');
}

// Lock-screen "+1 day": server grants one grace day (capped, never
// for suspended garages) and returns the fresh subscription payload.
export function graceExtend() {
  return request('/auth/grace-extend', { method: 'POST' });
}

// First-run terms acceptance (checkbox gate). Server records the
// version; the local store also caches it for offline decisions.
export function acceptTerms(version) {
  return request('/auth/accept-terms', { method: 'POST', body: JSON.stringify({ version }) });
}

export function pullSyncAll() {
  return request('/sync/all');
}

export function getPendingDues() {
  return request('/dues/pending');
}

export function updateSale(id, payload) {
  return request(`/sales/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(payload),
  }).then((d) => d.sale);
}

export function getServiceRecord(vehicleId, recordId) {
  return request(`/vehicles/${vehicleId}/service-records/${recordId}`).then(
    (d) => d.serviceRecord
  );
}

export function deleteServiceRecord(vehicleId, recordId) {
  return request(`/vehicles/${vehicleId}/service-records/${recordId}`, {
    method: 'DELETE',
  });
}

export function createServiceRecord(vehicleId, payload) {
  return request(`/vehicles/${vehicleId}/service-records`, {
    method: 'POST',
    body: JSON.stringify(payload),
  }).then((d) => d.serviceRecord);
}
