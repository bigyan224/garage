/* GarageKhata Field Leads — core: data, state, helpers, import/export (vanilla JS, no backend) */

const LEADS = Array.isArray(window.GARAGE_LEADS) ? window.GARAGE_LEADS : [];
const META = window.GARAGE_LEADS_META || {};
const LEAD_MAP = new Map(LEADS.map(function (l) { return [l.id, l]; }));

const CAT_SHORT = META.category_short || {
  moto: 'Bike / scooter', car: 'Car / auto', brand: 'Brand service', tyre: 'Tyre / wheel',
  body: 'Dent / paint', wash: 'Wash / detailing', ev: 'E-rickshaw / EV', general: 'Garage (unconfirmed)'
};
const CAT_LABEL = META.category_labels || CAT_SHORT;
const CAT_ORDER = ['moto', 'car', 'brand', 'tyre', 'body', 'wash', 'ev', 'general'];
const CAT_COLORS = { moto: '#3b82f6', car: '#7c3aed', brand: '#0d9488', tyre: '#64748b', body: '#d97706', wash: '#0284c7', ev: '#16a34a', general: '#94a3b8' };

const STATUSES = [
  { key: 'new', label: 'New', hint: 'Not contacted yet', color: '#64748b' },
  { key: 'no_answer', label: 'No answer', hint: 'Did not pick up', color: '#d97706' },
  { key: 'callback', label: 'Callback', hint: 'Call again later', color: '#0284c7' },
  { key: 'interested', label: 'Interested', hint: 'Wants details / pricing', color: '#1d4ed8' },
  { key: 'demo', label: 'Demo booked', hint: 'Demo scheduled', color: '#0f766e' },
  { key: 'trial', label: 'Trial started', hint: 'On the 15-day free trial', color: '#16a34a' },
  { key: 'won', label: 'Converted', hint: 'Paying customer', color: '#166534' },
  { key: 'lost', label: 'Not interested', hint: 'Declined', color: '#dc2626' },
  { key: 'invalid', label: 'Not a fit / wrong no.', hint: 'Bad number or not a garage', color: '#475569' }
];
const STATUS_LABEL = {}; const STATUS_COLOR = {}; const STATUS_BY_LABEL = {};
STATUSES.forEach(function (s) { STATUS_LABEL[s.key] = s.label; STATUS_COLOR[s.key] = s.color; STATUS_BY_LABEL[s.label.toLowerCase()] = s.key; STATUS_BY_LABEL[s.key] = s.key; });
const TERMINAL = new Set(['won', 'lost', 'invalid']);
const ACTIVE_ST = new Set(['callback', 'interested', 'demo', 'trial']);

const OUTCOMES = [
  { key: 'no_answer', status: 'no_answer', label: 'No answer', hint: 'Rings / not picked up', cls: '', days: 1 },
  { key: 'callback', status: 'callback', label: 'Callback later', hint: 'Call again', cls: '', days: 2 },
  { key: 'interested', status: 'interested', label: 'Interested', hint: 'Wants details', cls: 'good', days: 2 },
  { key: 'demo', status: 'demo', label: 'Demo booked', hint: 'Walkthrough scheduled', cls: 'good', days: 3 },
  { key: 'trial', status: 'trial', label: 'Trial started', hint: 'On 15-day free trial', cls: 'good', days: 7 },
  { key: 'won', status: 'won', label: 'Converted', hint: 'Customer!', cls: 'good', days: 0 },
  { key: 'lost', status: 'lost', label: 'Not interested', hint: 'Said no', cls: 'bad', days: 0 },
  { key: 'invalid', status: 'invalid', label: 'Not a fit / wrong no.', hint: 'Bad lead', cls: 'skip', days: 0 }
];

const FLAG_INFO = {
  phone_missing: 'No phone found — visit in person',
  hours_unconfirmed: 'Hours not confirmed — ask on call',
  pin_uncertain: 'Map pin uncertain — confirm location',
  address_conflict: 'Directory & map address differ — confirm',
  phone_conflict: 'Phone shared with another listing — verify',
  duplicate_listing_merged: 'Duplicate listings merged'
};

const STORAGE = { state: 'gk_field_leads_state_v1', ui: 'gk_field_leads_ui_v1' };
const DEFAULT_UI = {
  q: '', area: 'All', cat: 'All', status: 'All', priority: 'All', confidence: 'All', phone: 'any',
  source: 'All', rating: 'any', loc: 'All', due: 'any', sort: 'smart', view: 'cards', actFilter: 'all'
};
const FILTER_KEYS = ['q', 'area', 'cat', 'status', 'priority', 'confidence', 'phone', 'source', 'rating', 'loc', 'due'];
const CSV_COLS = ['id', 'name', 'area', 'ward_or_area', 'locality', 'category', 'priority', 'confidence', 'rating', 'reviews',
  'primary_phone', 'all_phones', 'whatsapp_number', 'hours', 'address', 'google_maps_url', 'website', 'contact_person',
  'status', 'assigned', 'next_follow_up', 'attempts', 'do_not_call', 'last_called_at', 'latest_note', 'notes_log', 'call_log_count'];

/* ---------- tiny DOM + format helpers ---------- */
function $(sel) { return document.querySelector(sel); }
function esc(v) {
  return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}
function uid() { return 'x' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
function pad2(n) { return n < 10 ? '0' + n : '' + n; }
function todayISO() { const d = new Date(); return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
function addDaysISO(days, fromISO) {
  const base = fromISO ? new Date(fromISO + 'T00:00:00') : new Date();
  base.setDate(base.getDate() + Number(days));
  return base.getFullYear() + '-' + pad2(base.getMonth() + 1) + '-' + pad2(base.getDate());
}
function nowISO() { return new Date().toISOString(); }
function fmtDate(iso) {
  if (!iso) return '';
  const d = new Date(String(iso).slice(0, 10) + 'T00:00:00');
  if (isNaN(d.getTime())) return String(iso);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}
function fmtDateTime(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  if (isNaN(d.getTime())) return String(ts);
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
}
function timeAgo(ts) {
  const t = new Date(ts).getTime(); if (isNaN(t)) return '';
  const s = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (s < 60) return 'just now';
  if (s < 3600) return Math.round(s / 60) + 'm ago';
  if (s < 86400) return Math.round(s / 3600) + 'h ago';
  if (s < 86400 * 7) return Math.round(s / 86400) + 'd ago';
  return fmtDate(ts.slice(0, 10));
}
function initials(name) {
  const words = String(name || '').replace(/[^\p{L}\p{N}\s]/gu, ' ').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return 'GK';
  return words.slice(0, 2).map(function (w) { return Array.from(w)[0]; }).join('').toUpperCase();
}
function pct(n, d) { return d ? Math.round((n / d) * 100) : 0; }

/* ---------- inline SVG icons ---------- */
const ICONS = {
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  phone: '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>',
  book: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
  activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
  database: '<ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
  pin: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  chat: '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/>',
  map: '<polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6"/><line x1="8" y1="2" x2="8" y2="18"/><line x1="16" y1="6" x2="16" y2="22"/>',
  calendar: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  note: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4z"/>',
  trash: '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  arrowRight: '<line x1="5" y1="12" x2="19" y2="12"/><polyline points="12 5 19 12 12 19"/>',
  info: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  alert: '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  globe: '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  mail: '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  external: '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
  checkCircle: '<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>',
  play: '<polygon points="5 3 19 12 5 21 5 3"/>',
  paste: '<path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/>',
  refresh: '<polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/>',
  filter: '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>'
};
function ic(name, size) {
  const s = size || 16;
  return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICONS[name] || '') + '</svg>';
}

/* ---------- app state ---------- */
let state = loadState();
let ui = loadUI();
let view = 'dashboard';
let drawerId = null;
let callCtx = null;
let importResult = null;
let queueLimit = 20;
let actLimit = 60;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE.state);
    if (raw) {
      const p = JSON.parse(raw);
      if (p && p.leads && typeof p.leads === 'object') return { version: 1, leads: p.leads };
    }
  } catch (e) { /* storage blocked or corrupt */ }
  return { version: 1, leads: {} };
}
function saveState() {
  try { localStorage.setItem(STORAGE.state, JSON.stringify(state)); }
  catch (e) { toast('Could not save — browser storage may be blocked or full', 'warn'); }
}
function loadUI() {
  const out = Object.assign({}, DEFAULT_UI);
  try {
    const raw = localStorage.getItem(STORAGE.ui);
    if (raw) {
      const p = JSON.parse(raw);
      Object.keys(DEFAULT_UI).forEach(function (k) { if (p && p[k] !== undefined && p[k] !== null) out[k] = p[k]; });
    }
  } catch (e) { /* ignore */ }
  return out;
}
function persistUI() {
  try { localStorage.setItem(STORAGE.ui, JSON.stringify(ui)); } catch (e) { /* ignore */ }
}

/* ---------- tracking helpers ---------- */
function defTrack() {
  return { status: 'new', priority: null, assigned: '', nextFollowUp: '', doNotCall: false, attempts: 0, lastCalledAt: '', notes: [], callLog: [], createdAt: '', updatedAt: '' };
}
function track(lead) {
  const r = state.leads[lead.id];
  return Object.assign(defTrack(), r || {});
}
function ensureTrack(id) {
  if (!state.leads[id]) state.leads[id] = Object.assign(defTrack(), { createdAt: nowISO(), updatedAt: nowISO() });
  const t = state.leads[id];
  if (!Array.isArray(t.notes)) t.notes = [];
  if (!Array.isArray(t.callLog)) t.callLog = [];
  return t;
}
function patchTrack(id, patch) {
  const t = ensureTrack(id);
  Object.assign(t, patch, { updatedAt: nowISO() });
  saveState();
  return t;
}
function effPriority(l) { const t = track(l); return t.priority || l.priority || 'C'; }
function primaryPhone(l) { return l.phones.find(function (p) { return p.label === 'Primary'; }) || l.phones[0] || null; }
function firstMobile(l) { return l.phones.find(function (p) { return p.kind === 'mobile'; }) || null; }
function mapsUrl(l) {
  if (l.google_maps_url) return l.google_maps_url;
  if (l.lat != null && l.lng != null) return 'https://www.google.com/maps/search/?api=1&query=' + l.lat + ',' + l.lng;
  return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(l.name + ', ' + (l.locality ? l.locality + ', ' : '') + l.area + ', Rupandehi, Nepal');
}
function altNames(l) {
  const list = [];
  if (l.name_local) list.push(l.name_local);
  (l.alt_names || []).forEach(function (a) { if (a) list.push(a); });
  return list.filter(function (a, i, arr) { return a !== l.name && arr.indexOf(a) === i; });
}
function placeShort(l) {
  if (l.area === 'Nearby') return 'Nearby · ' + (l.nearby_area || 'Tilottama area');
  return l.ward_label || 'Ward not confirmed';
}
function placeText(l) {
  const parts = [placeShort(l)];
  if (l.locality) parts.push(l.locality);
  if (l.area === 'Nearby' && l.nearby_dist_km != null) parts.push(l.nearby_dist_km + ' km from Butwal');
  return parts.join(' · ');
}
function sourceKeyOf(name) {
  if (/^Google Maps/.test(name)) return 'Google Maps';
  if (/NADA/.test(name)) return 'NADA';
  if (/AutoYas/.test(name)) return 'AutoYas';
  if (/A Biking World/.test(name)) return 'A Biking World';
  return 'Web / other';
}
function sourceKeys(l) {
  const s = new Set();
  (l.sources || []).forEach(function (x) { s.add(sourceKeyOf(x.name)); });
  return Array.from(s);
}
function locKey(l) {
  if (l.area === 'Nearby') return 'Nearby|' + (l.nearby_area || 'Other nearby');
  return l.area + '|' + (l.ward_label || 'Ward not confirmed');
}
function dueState(t) {
  if (!t.nextFollowUp || TERMINAL.has(t.status) || t.doNotCall) return null;
  const today = todayISO();
  if (t.nextFollowUp < today) return 'overdue';
  if (t.nextFollowUp === today) return 'today';
  return 'soon';
}

/* ---------- search ---------- */
const HAY_CACHE = new Map();
function leadHaystack(l) {
  if (HAY_CACHE.has(l.id)) return HAY_CACHE.get(l.id);
  const parts = [l.name, l.name_local || '', (l.alt_names || []).join(' '), l.area, l.ward || '', l.ward_label || '', l.locality || '',
    l.nearby_area || '', l.address || '', CAT_LABEL[l.category] || '', CAT_SHORT[l.category] || '', l.category, l.contact_person || '',
    l.hours || '', (l.notes || []).join(' '), (l.sources || []).map(function (s) { return s.name; }).join(' ')];
  (l.phones || []).forEach(function (p) { parts.push(p.display, p.number, p.e164); });
  const hay = parts.join(' ').toLowerCase();
  HAY_CACHE.set(l.id, hay);
  return hay;
}
function matchesQuery(l, q) {
  const query = String(q || '').trim().toLowerCase();
  if (!query) return true;
  const hay = leadHaystack(l);
  const compact = query.replace(/[\s\-()+]/g, '');
  if (compact && compact.length >= 4 && hay.indexOf(compact) !== -1) return true;
  return query.split(/\s+/).every(function (t) { return hay.indexOf(t) !== -1; });
}

/* ---------- stats & queue ---------- */
function callableCount() {
  return LEADS.filter(function (l) { const t = track(l); return l.phones.length && !t.doNotCall && !TERMINAL.has(t.status); }).length;
}
function computeStats() {
  const today = todayISO();
  const s = { total: LEADS.length, withPhone: 0, withMobile: 0, noPhone: 0, dnc: 0, attempted: 0, contacted: 0, untriedCallable: 0,
    pipeline: 0, won: 0, lost: 0, overdue: 0, dueToday: 0, upcoming: 0, statusCounts: {}, byArea: {}, byCat: {}, callsToday: 0, callsTotal: 0 };
  STATUSES.forEach(function (x) { s.statusCounts[x.key] = 0; });
  LEADS.forEach(function (l) {
    const t = track(l); const st = t.status;
    if (l.phones.length) { s.withPhone++; if (l.phones.some(function (x) { return x.kind === 'mobile'; })) s.withMobile++; } else s.noPhone++;
    if (t.doNotCall) s.dnc++;
    if (t.attempts > 0) s.attempted++;
    if (l.phones.length && t.attempts === 0 && !t.doNotCall && !TERMINAL.has(st)) s.untriedCallable++;
    if (st !== 'new') s.contacted++;
    s.statusCounts[st] = (s.statusCounts[st] || 0) + 1;
    if (st === 'interested' || st === 'demo' || st === 'trial' || st === 'won') s.pipeline++;
    if (st === 'won') s.won++;
    if (st === 'lost' || st === 'invalid') s.lost++;
    s.byArea[l.area] = (s.byArea[l.area] || 0) + 1;
    s.byCat[l.category] = (s.byCat[l.category] || 0) + 1;
    const ds = dueState(t);
    if (ds === 'overdue') s.overdue++; else if (ds === 'today') s.dueToday++; else if (ds === 'soon') s.upcoming++;
    (t.callLog || []).forEach(function (c) { s.callsTotal++; if (String(c.ts || '').slice(0, 10) === today) s.callsToday++; });
  });
  return s;
}
function queueGroup(l, today) {
  const t = track(l);
  if (t.nextFollowUp) {
    if (t.nextFollowUp < today) return 0;
    if (t.nextFollowUp === today) return 1;
    return 2;
  }
  if (ACTIVE_ST.has(t.status)) return 3;
  return 4;
}
const QUEUE_GROUPS = [
  { label: 'Overdue follow-ups', desc: 'You planned to call back — clear these first' },
  { label: 'Due today', desc: 'Follow-ups scheduled for today' },
  { label: 'Upcoming follow-ups', desc: 'Scheduled for later — call early if you have time' },
  { label: 'In conversation', desc: 'Interested / demo / trial leads without a follow-up date' },
  { label: 'Untouched leads — priority order', desc: 'Priority A (hot) first, then B, then C' }
];
function getQueue() {
  const today = todayISO();
  return LEADS.filter(function (l) {
    const t = track(l);
    return l.phones.length > 0 && !t.doNotCall && !TERMINAL.has(t.status);
  }).map(function (l) { return { l: l, t: track(l), g: queueGroup(l, today) }; })
    .sort(function (a, b) {
      if (a.g !== b.g) return a.g - b.g;
      if ((a.g <= 2) && a.t.nextFollowUp !== b.t.nextFollowUp) return a.t.nextFollowUp < b.t.nextFollowUp ? -1 : 1;
      const pa = 'ABC'.indexOf(effPriority(a.l)), pb = 'ABC'.indexOf(effPriority(b.l));
      if (pa !== pb) return pa - pb;
      const ra = a.l.rating || 0, rb = b.l.rating || 0; if (rb !== ra) return rb - ra;
      const va = a.l.reviews || 0, vb = b.l.reviews || 0; if (vb !== va) return vb - va;
      return a.l.name.localeCompare(b.l.name);
    }).map(function (x) { return x.l; });
}

/* ---------- filtering ---------- */
function filteredLeads() {
  const today = todayISO();
  const weekEnd = addDaysISO(7);
  const list = LEADS.filter(function (l) {
    const t = track(l); const st = t.status;
    if (!matchesQuery(l, ui.q)) return false;
    if (ui.area !== 'All' && l.area !== ui.area) return false;
    if (ui.cat !== 'All' && l.category !== ui.cat) return false;
    if (ui.status !== 'All' && st !== ui.status) return false;
    if (ui.priority !== 'All' && effPriority(l) !== ui.priority) return false;
    if (ui.confidence !== 'All' && l.confidence !== ui.confidence) return false;
    if (ui.phone === 'has' && !l.phones.length) return false;
    if (ui.phone === 'mobile' && !l.phones.some(function (p) { return p.kind === 'mobile'; })) return false;
    if (ui.phone === 'none' && l.phones.length) return false;
    if (ui.source !== 'All' && sourceKeys(l).indexOf(ui.source) === -1) return false;
    if (ui.rating !== 'any') {
      if (ui.rating === 'none') { if (l.rating) return false; }
      else if (!l.rating || l.rating < parseFloat(ui.rating)) return false;
    }
    if (ui.loc !== 'All' && locKey(l) !== ui.loc) return false;
    if (ui.due !== 'any') {
      const active = !TERMINAL.has(st) && !t.doNotCall; const d = t.nextFollowUp;
      if (ui.due === 'has') { if (!d) return false; }
      else if (ui.due === 'overdue') { if (!(active && d && d < today)) return false; }
      else if (ui.due === 'today') { if (!(active && d && d === today)) return false; }
      else if (ui.due === 'week') { if (!(active && d && d >= today && d <= weekEnd)) return false; }
      else if (ui.due === 'none') { if (d) return false; }
    }
    return true;
  });
  const pi = function (p) { return 'ABC'.indexOf(p); };
  list.sort(function (a, b) {
    const ta = track(a), tb = track(b);
    switch (ui.sort) {
      case 'rating': return (b.rating || 0) - (a.rating || 0) || (b.reviews || 0) - (a.reviews || 0) || a.name.localeCompare(b.name);
      case 'reviews': return (b.reviews || 0) - (a.reviews || 0) || (b.rating || 0) - (a.rating || 0) || a.name.localeCompare(b.name);
      case 'name': return a.name.localeCompare(b.name);
      case 'updated': return String(tb.updatedAt || '').localeCompare(String(ta.updatedAt || '')) || a.name.localeCompare(b.name);
      case 'followup': {
        const da = ta.nextFollowUp || '9999-99-99', db = tb.nextFollowUp || '9999-99-99';
        return da.localeCompare(db) || pi(effPriority(a)) - pi(effPriority(b)) || a.name.localeCompare(b.name);
      }
      default: return pi(effPriority(a)) - pi(effPriority(b)) || (b.reviews || 0) - (a.reviews || 0) || (b.rating || 0) - (a.rating || 0) || a.name.localeCompare(b.name);
    }
  });
  return list;
}
function activeFilterCount() {
  let n = 0;
  FILTER_KEYS.forEach(function (k) { if (String(ui[k]) !== String(DEFAULT_UI[k])) n++; });
  return n;
}

/* ---------- toast / clipboard / download ---------- */
function toast(msg, type) {
  const wrap = $('#toastWrap'); if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast ' + (type || '');
  el.textContent = msg;
  wrap.appendChild(el);
  setTimeout(function () { el.style.opacity = '0'; el.style.transition = 'opacity .25s'; setTimeout(function () { el.remove(); }, 260); }, 2800);
}
function copyText(text, okMsg) {
  const done = function () { toast(okMsg || 'Copied to clipboard', 'good'); };
  const fallback = function () {
    try {
      const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.left = '-9999px';
      document.body.appendChild(ta); ta.focus(); ta.select(); document.execCommand('copy'); ta.remove(); done();
    } catch (e) { toast('Could not copy — please select and copy manually', 'warn'); }
  };
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(done, fallback);
  else fallback();
}
function download(filename, text, mime) {
  const blob = new Blob([text], { type: mime || 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a'); a.href = url; a.download = filename; a.style.display = 'none';
  document.body.appendChild(a); a.click();
  setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 600);
}

/* ---------- CSV export ---------- */
function csvCell(v) {
  const s = v == null ? '' : String(v);
  return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function trackingOf(l) { return state.leads[l.id] || null; }
function csvRow(l) {
  const t = track(l); const ph = primaryPhone(l); const mob = firstMobile(l);
  const notes = (t.notes || []).map(function (n) { return (n.ts || '').slice(0, 10) + ': ' + n.text; }).join(' | ');
  return {
    id: l.id, name: l.name, area: l.area, ward_or_area: placeShort(l), locality: l.locality || '', category: l.category,
    priority: effPriority(l), confidence: l.confidence || '', rating: l.rating == null ? '' : l.rating, reviews: l.reviews == null ? '' : l.reviews,
    primary_phone: ph ? ph.display : '', all_phones: l.phones.map(function (p) { return p.display + ' (' + p.label + ', ' + p.source + ')'; }).join('; '),
    whatsapp_number: mob ? '+' + mob.wa : '', hours: l.hours || '', address: l.address || '', google_maps_url: l.google_maps_url || mapsUrl(l),
    website: l.website || '', contact_person: l.contact_person || '', status: t.status, assigned: t.assigned || '', next_follow_up: t.nextFollowUp || '',
    attempts: t.attempts || 0, do_not_call: t.doNotCall ? 'yes' : 'no', last_called_at: t.lastCalledAt || '',
    latest_note: (t.notes || []).length ? t.notes[t.notes.length - 1].text : '', notes_log: notes, call_log_count: (t.callLog || []).length
  };
}
function exportCSV(leads, filename) {
  const rows = [CSV_COLS.slice()];
  leads.forEach(function (l) { const r = csvRow(l); rows.push(CSV_COLS.map(function (c) { return r[c]; })); });
  const text = '\uFEFF' + rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  download(filename || ('garagekhata-leads-' + todayISO() + '.csv'), text, 'text/csv;charset=utf-8');
  toast('Exported ' + leads.length + ' leads to CSV', 'good');
}
function exportQueueCSV() {
  const q = getQueue();
  exportCSV(q, 'garagekhata-call-queue-' + todayISO() + '.csv');
}
function exportJSON() {
  const payload = { app: 'garagekhata-field-leads', version: 1, exportedAt: nowISO(), leadCount: LEADS.length, state: { version: 1, leads: state.leads } };
  download('garagekhata-leads-backup-' + todayISO() + '.json', JSON.stringify(payload, null, 1), 'application/json');
  toast('Backup downloaded (JSON)', 'good');
}

/* ---------- CSV / JSON import ---------- */
function parseCSV(text) {
  text = String(text || '').replace(/^\uFEFF/, '');
  const rows = []; let row = [], cur = '', inQ = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQ) {
      if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else inQ = false; }
      else cur += c;
    } else if (c === '"') inQ = true;
    else if (c === ',') { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); cur = ''; if (row.length > 1 || row[0] !== '') rows.push(row); row = []; }
    else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); if (row.length > 1 || row[0] !== '') rows.push(row); }
  return rows;
}
function sanitizeTrack(b) {
  const t = defTrack();
  if (!b || typeof b !== 'object') return t;
  if (STATUS_LABEL[b.status]) t.status = b.status;
  if (b.priority === 'A' || b.priority === 'B' || b.priority === 'C') t.priority = b.priority;
  t.assigned = typeof b.assigned === 'string' ? b.assigned : '';
  t.nextFollowUp = /^\d{4}-\d{2}-\d{2}$/.test(b.nextFollowUp || '') ? b.nextFollowUp : '';
  t.doNotCall = !!b.doNotCall;
  t.attempts = Math.max(0, parseInt(b.attempts, 10) || 0);
  t.lastCalledAt = typeof b.lastCalledAt === 'string' ? b.lastCalledAt : '';
  t.notes = Array.isArray(b.notes) ? b.notes.filter(function (n) { return n && typeof n.text === 'string'; }).map(function (n) { return { id: n.id || uid(), ts: n.ts || nowISO(), text: n.text }; }) : [];
  t.callLog = Array.isArray(b.callLog) ? b.callLog.filter(function (c) { return c && typeof c === 'object'; }).map(function (c) {
    return { id: c.id || uid(), ts: c.ts || nowISO(), outcome: c.outcome || '', status: STATUS_LABEL[c.status] ? c.status : 'new', note: c.note || '', phone: c.phone || '', followUp: c.followUp || '' };
  }) : [];
  t.createdAt = b.createdAt || ''; t.updatedAt = b.updatedAt || '';
  return t;
}
function unionBy(listA, listB, keyFn) {
  const out = []; const seen = new Set();
  (listA || []).concat(listB || []).forEach(function (x) {
    const k = keyFn(x); if (seen.has(k)) return; seen.add(k); out.push(x);
  });
  return out.sort(function (a, b) { return String(a.ts || '').localeCompare(String(b.ts || '')); });
}
function mergeTrack(a, b) {
  const aNewer = String(a.updatedAt || '') >= String(b.updatedAt || '');
  const newer = aNewer ? a : b;
  const base = sanitizeTrack(newer);
  base.createdAt = a.createdAt || b.createdAt || newer.updatedAt || '';
  base.notes = unionBy(a.notes, b.notes, function (n) { return n.id || (n.ts + '|' + n.text); });
  base.callLog = unionBy(a.callLog, b.callLog, function (c) { return c.id || (c.ts + '|' + (c.outcome || '') + '|' + (c.note || '')); });
  base.updatedAt = String(a.updatedAt || '') >= String(b.updatedAt || '') ? a.updatedAt : b.updatedAt;
  return base;
}
function importState(st, mode) {
  let known = 0, added = 0, merged = 0, skipped = 0;
  const next = mode === 'replace' ? {} : state.leads;
  Object.keys(st.leads || {}).forEach(function (id) {
    if (!LEAD_MAP.has(id)) { skipped++; return; }
    known++;
    const incoming = sanitizeTrack(st.leads[id]);
    if (mode === 'replace' || !next[id]) { next[id] = incoming; added++; }
    else { next[id] = mergeTrack(next[id], incoming); merged++; }
  });
  state = { version: 1, leads: next };
  saveState();
  return { ok: true, msg: (mode === 'replace' ? 'Restored backup: ' : 'Merged backup: ') + known + ' lead records (' + added + ' new, ' + merged + ' merged' + (skipped ? ', ' + skipped + ' unknown ids skipped' : '') + ').' };
}
function importCSV(text) {
  const rows = parseCSV(text);
  if (rows.length < 2) return { ok: false, msg: 'CSV looks empty — nothing to import.' };
  const head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
  const idIdx = head.indexOf('id');
  if (idIdx === -1) return { ok: false, msg: 'CSV is missing the "id" column. Use a CSV exported from this site (JSON backup is better for full restore).' };
  const col = function (name) { return head.indexOf(name); };
  let updated = 0, skipped = 0, notesAdded = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i]; const id = (r[idIdx] || '').trim();
    if (!id || !LEAD_MAP.has(id)) { skipped++; continue; }
    const t = ensureTrack(id); let touched = false;
    const stIdx = col('status');
    if (stIdx !== -1 && r[stIdx]) { const sk = STATUS_BY_LABEL[String(r[stIdx]).trim().toLowerCase()]; if (sk) { t.status = sk; touched = true; } }
    const asIdx = col('assigned'); if (asIdx !== -1 && r[asIdx]) { t.assigned = r[asIdx].trim(); touched = true; }
    const fuIdx = col('next_follow_up'); if (fuIdx !== -1) { const v = (r[fuIdx] || '').trim(); if (/^\d{4}-\d{2}-\d{2}$/.test(v) || v === '') { t.nextFollowUp = v; touched = true; } }
    const atIdx = col('attempts'); if (atIdx !== -1 && r[atIdx] !== '' && !isNaN(parseInt(r[atIdx], 10))) { t.attempts = Math.max(0, parseInt(r[atIdx], 10)); touched = true; }
    const dcIdx = col('do_not_call'); if (dcIdx !== -1 && r[dcIdx] !== '') { t.doNotCall = /^(yes|true|1|y)$/i.test(String(r[dcIdx]).trim()); touched = true; }
    const lcIdx = col('last_called_at'); if (lcIdx !== -1 && r[lcIdx]) { t.lastCalledAt = r[lcIdx].trim(); touched = true; }
    const lnIdx = col('latest_note'); if (lnIdx !== -1 && r[lnIdx] && r[lnIdx].trim()) {
      const txt = r[lnIdx].trim();
      if (!(t.notes || []).some(function (n) { return n.text === txt; })) { t.notes.push({ id: uid(), ts: nowISO(), text: txt }); notesAdded++; touched = true; }
    }
    if (touched) { t.updatedAt = nowISO(); updated++; } else skipped++;
  }
  saveState();
  return { ok: true, msg: 'CSV merged: ' + updated + ' leads updated' + (notesAdded ? ' (' + notesAdded + ' notes added)' : '') + (skipped ? ', ' + skipped + ' rows skipped' : '') + '. For full history restore, use a JSON backup.' };
}

/* ---------- reset ---------- */
function resetAllTracking() {
  state = { version: 1, leads: {} };
  saveState();
  toast('All tracking data cleared', 'warn');
  renderAll();
}
