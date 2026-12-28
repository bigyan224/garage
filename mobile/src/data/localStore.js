// Offline-first local store: the phone database the UI reads, plus a
// pending-operations queue synced to the server when connectivity returns.
// Creates carry client-generated ids + idempotency keys (clientId) so a
// retry after a lost response never duplicates a record.
import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import * as api from '../api/client';
import { normalizePlate } from '../utils/normalizePlate';
import { normalizeNepalPhone } from '../utils/phone';
import { isTmpId } from './selectors';

const KEY = 'garage.local.v1';

const emptyState = () => ({
  garages: [],
  activeGarageId: null,
  customers: [],
  vehicles: [],
  services: [],
  sales: [],
  expenses: [],
  pendingOps: [],
  lastSyncedAt: null,
  lastSyncError: null,
  // Server-computed plan state for this account's garage (trial/active/
  // expired). Persisted per partition so a known-expired garage stays
  // locked even offline; null until first online contact.
  subscription: null,
});

let state = emptyState();
let loaded = false;
let syncPromise = null;
let activeAccountKey = null;
const listeners = new Set();

// Per-account partitions (store-pos pattern): each signed-in account gets
// its own local database + pending queue, keyed by Clerk user id. The
// signed-out/device partition is key '__device__'. Switching accounts
// swaps partitions wholesale â€” account 1's unsynced work can never leak
// into account 2's data or sync payloads.
const DEVICE_ACCOUNT = '__device__';

function storageKeyFor(accountKey) {
  return `garage.local.${accountKey}.v1`;
}

function snapshotOf(accountKey, s) {
  return {
    accountKey,
    savedAt: new Date().toISOString(),
    customers: s.customers,
    vehicles: s.vehicles,
    services: s.services,
    sales: s.sales,
    expenses: s.expenses,
    pendingOps: s.pendingOps,
    garageId: s.activeGarageId,
    garages: s.garages,
    subscription: s.subscription || null,
    lastSyncedAt: s.lastSyncedAt,
  };
}

async function savePartition(accountKey, s) {
  try {
    await AsyncStorage.setItem(storageKeyFor(accountKey), JSON.stringify(snapshotOf(accountKey, s)));
  } catch {}
}

async function loadPartition(accountKey) {
  try {
    const raw = await AsyncStorage.getItem(storageKeyFor(accountKey));
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return {
      garages: parsed.garages || [],
      activeGarageId: parsed.garageId || null,
      customers: parsed.customers || [],
      vehicles: parsed.vehicles || [],
      services: parsed.services || [],
      sales: parsed.sales || [],
      expenses: parsed.expenses || [],
      pendingOps: parsed.pendingOps || [],
      subscription: parsed.subscription || null,
      lastSyncedAt: parsed.lastSyncedAt || null,
      lastSyncError: null,
    };
  } catch {
    return null;
  }
}

function genId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function notify() {
  listeners.forEach((fn) => fn(state));
}

async function persist() {
  if (!activeAccountKey) {
    notify();
    return;
  }
  await savePartition(activeAccountKey, state);
  notify();
}

export function getLocalState() {
  return state;
}

// Offline boot memory (from store-pos): who last signed in on this phone,
// kept outside sync state so it survives garage switches. Clerk's live
// state needs the network; this lets the app boot signed-in offline
// instead of spinnering on isLoaded or treating passive expiry as sign-out.
const LAST_USER_KEY = 'garage.lastUserId';
let lastUserIdCache = null;

export async function readLastUserId() {
  if (lastUserIdCache) return lastUserIdCache;
  try {
    lastUserIdCache = await AsyncStorage.getItem(LAST_USER_KEY);
  } catch {
    lastUserIdCache = null;
  }
  return lastUserIdCache;
}

export async function persistLastUserId(clerkId) {
  if (!clerkId) return;
  lastUserIdCache = clerkId;
  try {
    await AsyncStorage.setItem(LAST_USER_KEY, clerkId);
  } catch {}
}

export async function clearLastUserId() {
  lastUserIdCache = null;
  try {
    await AsyncStorage.removeItem(LAST_USER_KEY);
  } catch {}
}

export function isStoreLoaded() {
  return loaded;
}

function resolveVehicleId(idOrClientId) {
  const v = state.vehicles.find((x) => x._id === idOrClientId || x.clientId === idOrClientId);
  return v ? v._id : idOrClientId;
}

function resolveService(recordId) {
  return state.services.find((s) => s._id === recordId || s.clientId === recordId);
}

function resolveVehicle(vehicleIdParam) {
  return state.vehicles.find((v) => v._id === vehicleIdParam || v.clientId === vehicleIdParam);
}

function resolveCustomer(customerIdParam) {
  return state.customers.find((c) => c._id === customerIdParam);
}

export function subscribeLocal(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useLocalState() {
  const [, setTick] = useState(0);
  useEffect(() => subscribeLocal(() => setTick((t) => t + 1)), []);
  return state;
}

let initializing = false;

export async function initLocalStore() {
  if (loaded || initializing) return state;
  initializing = true;
  // One-time migration: old single-partition data becomes the device partition.
  try {
    const legacy = await AsyncStorage.getItem(KEY);
    if (legacy) {
      const parsed = JSON.parse(legacy);
      const migrated = {
        garages: parsed.garages || [],
        activeGarageId: parsed.activeGarageId || null,
        customers: parsed.customers || [],
        vehicles: parsed.vehicles || [],
        services: parsed.services || [],
        sales: parsed.sales || [],
        expenses: parsed.expenses || [],
        pendingOps: parsed.pendingOps || [],
        subscription: parsed.subscription || null,
        lastSyncedAt: parsed.lastSyncedAt || null,
        lastSyncError: null,
      };
      await savePartition(DEVICE_ACCOUNT, migrated);
      await AsyncStorage.removeItem(KEY);
    }
  } catch {}
  activeAccountKey = DEVICE_ACCOUNT;
  state = (await loadPartition(DEVICE_ACCOUNT)) || emptyState();
  loaded = true;
  api.setActiveGarageId(state.activeGarageId || null);
  notify();
  bootstrapGarages().catch(() => {});
  NetInfo.addEventListener((s) => {
    if (s.isConnected) syncNow().catch(() => {});
  });
  AppState.addEventListener('change', (st) => {
    if (st === 'active') syncNow().catch(() => {});
  });
  syncNow().catch(() => {});
  return state;
}

function kickSync() {
  syncNow().catch(() => {});
}

function serviceTotalOf(s) {
  // Name-only parts flow: the explicit total amount is the bill total.
  if (s.totalAmount !== undefined && s.totalAmount !== null) {
    return Math.round(Number(s.totalAmount) * 100) / 100;
  }
  const parts = (s.partsUsed || []).reduce(
    (sum, p) => sum + (Number(p.quantity) || 0) * (Number(p.unitPrice) || 0),
    0
  );
  return Math.round((parts + (Number(s.labourCharge) || 0)) * 100) / 100;
}

function saleTotalOf(s) {
  return Math.round((Number(s.quantity) || 0) * (Number(s.unitPrice) || 0) * 100) / 100;
}

// ---------- account partitions (store-pos pattern) ----------

// Switch the active local partition to `accountKey` (Clerk user id, or
// '__device__' when signed out). The previous partition is persisted
// as-is â€” including its pending queue â€” and restored untouched when
// that account signs back in. Returns the newly active partition.
export async function activateAccount(accountKey) {
  const key = accountKey || DEVICE_ACCOUNT;
  if (key === activeAccountKey) return state;
  if (activeAccountKey) await savePartition(activeAccountKey, state);
  activeAccountKey = key;
  needsFreshPull = true;
  state = (await loadPartition(key)) || emptyState();
  api.setActiveGarageId(state.activeGarageId || null);
  notify();
  // Callers (auth bridge / cold boot) await activation before any sync
  // trigger can fire request work for the previous account.
  await bootstrapGarages().catch(() => {});
  return state;
}

export function getActiveAccountKey() {
  return activeAccountKey;
}

// Explicit sign-out entry point: move to the device partition without
// touching the account partition on disk (it returns intact on re-login).
export async function switchToDevicePartition() {
  if (activeAccountKey === DEVICE_ACCOUNT) return;
  await activateAccount(DEVICE_ACCOUNT);
}

export function isDevicePartition() {
  return activeAccountKey === DEVICE_ACCOUNT;
}

// Sync gate: while signed out (device partition) the client must NOT
// push anything â€” there is no authenticated tenant to write to, and
// the pre-auth header fallback would drop device work into whatever
// garage was last active. Device data stays local until sign-in.
export function canSyncNow() {
  return activeAccountKey !== DEVICE_ACCOUNT;
}

// ---------- subscription (trial/plan) state ----------

// Prefer the server-computed payload from /auth/me; fall back to
// deriving from the garage fields for older responses.
function normalizeSubscription(me) {
  if (me?.subscription) {
    // Older backend payloads lack terms fields — fall back to the
    // garage record when present.
    return {
      ...me.subscription,
      termsAcceptedVersion:
        me.subscription.termsAcceptedVersion ?? me.garage?.termsAcceptedVersion ?? null,
    };
  }
  const g = me?.garage;
  if (!g) return null;
  const endsAt = g.subscriptionEndsAt || g.trialEndsAt || null;
  const locked =
    g.suspended === true || (Boolean(endsAt) && new Date(endsAt) <= new Date());
  const graceDaysUsed = Math.max(0, Number(g.graceDaysUsed) || 0);
  return {
    plan: locked ? 'expired' : g.subscriptionEndsAt ? 'active' : 'trial',
    locked,
    suspended: Boolean(g.suspended),
    onGrace: !locked && graceDaysUsed > 0 && Boolean(g.subscriptionEndsAt),
    graceDaysUsed,
    graceRemaining: Math.max(3 - graceDaysUsed, 0),
    trialEndsAt: g.trialEndsAt || null,
    subscriptionEndsAt: g.subscriptionEndsAt || null,
    planEndsAt: endsAt,
    daysLeft: endsAt ? Math.ceil((new Date(endsAt) - Date.now()) / 86400000) : null,
    isAdmin: Boolean(g.isAdmin),
  };
}

function adoptSubscription(me) {
  const sub = normalizeSubscription(me);
  if (sub) state.subscription = sub;
  return state.subscription;
}

export function isSubscriptionLockedError(e) {
  return Boolean(e && (e.code === 'SUBSCRIPTION_LOCKED' || e.status === 402));
}

// Record a lock from a 402 payload (idempotent; never quarantines work â€”
// pending ops simply wait until the plan is extended again).
async function applyLockedError(e) {
  if (e?.subscription) state.subscription = e.subscription;
  state.lastSyncError = e?.message || 'Subscription expired';
  await persist();
}

export function isLocked() {
  return Boolean(state.subscription?.locked && !state.subscription?.isAdmin);
}

// ---------- terms acceptance (legal gate) ----------

// Offline cache of the accepted terms version for the active account.
// Server record is authoritative online; this only covers offline
// boots so an already-accepted user is never re-gated without network.
const TERMS_KEY = 'garage.termsAccepted'; // per-account key suffix
let termsCache = {};

function termsStorageKey() {
  return `${TERMS_KEY}.${activeAccountKey || DEVICE_ACCOUNT}`;
}

export async function readLocalTermsVersion() {
  try {
    const raw = await AsyncStorage.getItem(termsStorageKey());
    termsCache[activeAccountKey] = Number(raw) || 0;
  } catch {
    termsCache[activeAccountKey] = 0;
  }
  return termsCache[activeAccountKey] || 0;
}

export async function writeLocalTermsVersion(version) {
  termsCache[activeAccountKey] = Number(version) || 0;
  try {
    await AsyncStorage.setItem(termsStorageKey(), String(termsCache[activeAccountKey]));
  } catch {}
}

export function localTermsVersion() {
  return termsCache[activeAccountKey] || 0;
}

// Has the active garage accepted the current terms (server payload or
// offline cache)? Device (signed-out) partition has no garage -> true.
export function hasAcceptedTerms(currentVersion) {
  if (isDevicePartition()) return true;
  const serverVersion = Number(state.subscription?.termsAcceptedVersion) || 0;
  if (serverVersion >= currentVersion) return true;
  return localTermsVersion() >= currentVersion;
}

// ---------- garage (tenant) selection ----------

// Ensures the phone knows its garage: asks the server who the signed-in
// user is (/auth/me provisions their unique garage on first call and
// returns it â€” token identity, never a shared default), adopts it as
// active when needed, then syncs data. Device partition stays local.
export async function bootstrapGarages() {
  if (!canSyncNow()) return state;
  try {
    const me = await api.getAuthMe();
    const garages = me?.garage ? [me.garage] : [];
    state.garages = garages;
    adoptSubscription(me);
    if (me?.garage && me.garage._id !== state.activeGarageId) {
      state.activeGarageId = me.garage._id;
      api.setActiveGarageId(me.garage._id);
      needsFreshPull = true;
    }
    await persist();
  } catch {
    // Offline first-run: keep last known garage; mutations still work
    // locally and queue for sync once connectivity returns.
  }
  return syncNow();
}

export async function refreshGarages() {
  if (!canSyncNow()) return state.garages;
  const me = await api.getAuthMe();
  const garages = me?.garage ? [me.garage] : [];
  state.garages = garages;
  adoptSubscription(me);
  if (me?.garage && !state.activeGarageId) {
    state.activeGarageId = me.garage._id;
    api.setActiveGarageId(me.garage._id);
  }
  await persist();
  return state.garages;
}

// Lock-screen "+1 day": asks the server for one grace day, adopts the
// returned subscription (which clears the lock), and resumes syncing
// queued work. Server enforces the cap and the no-suspended rule.
export async function extendGraceDay() {
  const data = await api.graceExtend();
  if (data?.garage) {
    state.garages = [data.garage];
    if (data.garage._id && data.garage._id !== state.activeGarageId) {
      state.activeGarageId = data.garage._id;
      api.setActiveGarageId(data.garage._id);
    }
  }
  adoptSubscription(data);
  needsFreshPull = true;
  await persist();
  kickSync();
  return state.subscription;
}

// Terms gate "Agree": records acceptance server-side and caches it
// locally so the gate never re-appears on this device (even offline).
export async function acceptCurrentTerms(version) {
  const data = await api.acceptTerms(version);
  if (data?.garage) {
    state.garages = [data.garage];
    if (data.garage._id && data.garage._id !== state.activeGarageId) {
      state.activeGarageId = data.garage._id;
      api.setActiveGarageId(data.garage._id);
    }
  }
  adoptSubscription(data);
  await writeLocalTermsVersion(version);
  await persist();
  return state.subscription;
}

// Retained for future multi-garage-per-account support; the current
// UI is rename-only (one garage per signed-in account).
export async function switchGarage(garageId) {
  if (!garageId || garageId === state.activeGarageId) return;
  state.activeGarageId = garageId;
  api.setActiveGarageId(garageId);
  // Local data belongs to the previous garage â€” clear it so another
  // shop's vehicles/bills never show. Unsynced changes for the old
  // garage should be synced first; Settings warns before switching
  // while changes are pending.
  state.customers = [];
  state.vehicles = [];
  state.services = [];
  state.sales = [];
  state.expenses = [];
  state.pendingOps = [];
  needsFreshPull = true;
  await persist();
  kickSync();
}

let needsFreshPull = false;

// ---------- mutations (instant locally, queued for sync) ----------

export async function createVehicleRegistration(payload) {
  const clientId = genId('cli');
  let customerId = payload.customerId || null;
  let customerInput = payload.customer || null;

  if (!customerId && customerInput) {
    customerId = genId('tmp_cust');
    state.customers.push({
      _id: customerId,
      garage: state.activeGarageId || undefined,
      name: customerInput.name,
      phone: normalizeNepalPhone(customerInput.phone) || customerInput.phone,
      address: customerInput.address || '',
      notes: customerInput.notes || '',
    });
    customerInput = {
      name: customerInput.name,
      phone: customerInput.phone,
      address: customerInput.address || '',
      notes: customerInput.notes || '',
    };
  }

  const vehicle = {
    _id: genId('tmp_veh'),
    clientId,
    garage: state.activeGarageId || undefined,
    registrationNumber: String(payload.registrationNumber || '').trim(),
    normalizedRegistration: normalizePlate(payload.registrationNumber),
    type: payload.type,
    make: payload.make || '',
    model: payload.model || '',
    color: payload.color || '',
    ...(payload.year ? { year: payload.year } : {}),
    customer: customerId,
    createdAt: new Date().toISOString(),
  };
  state.vehicles.push(vehicle);
  state.pendingOps.push({
    opId: genId('op'),
    type: 'createVehicle',
    clientId,
    tmpVehicleId: vehicle._id,
    tmpCustomerId: customerInput ? customerId : null,
    payload: {
      clientId,
      registrationNumber: vehicle.registrationNumber,
      type: vehicle.type,
      make: vehicle.make,
      model: vehicle.model,
      color: vehicle.color,
      year: payload.year,
      ...(customerId && !customerInput ? { customerId } : {}),
      ...(customerInput ? { customer: customerInput } : {}),
    },
  });
  await persist();
  kickSync();
  return vehicle;
}

export async function updateVehicleInfo(vehicleIdParam, payload = {}) {
  const vehicle = resolveVehicle(vehicleIdParam);
  if (!vehicle) throw new Error('Vehicle not found locally');

  const vehicleFields = ['registrationNumber', 'type', 'make', 'model', 'color', 'year'];
  const customerFields = {};
  for (const field of vehicleFields) {
    if (payload[field] !== undefined) vehicle[field] = payload[field];
  }
  if (payload.registrationNumber !== undefined) {
    vehicle.normalizedRegistration = normalizePlate(payload.registrationNumber);
  }
  for (const field of ['name', 'phone', 'address', 'notes']) {
    if (payload[field] !== undefined) customerFields[field] = payload[field];
  }

  const customerId =
    typeof vehicle.customer === 'object' && vehicle.customer !== null
      ? vehicle.customer._id
      : vehicle.customer;
  const customer = resolveCustomer(customerId);
  if (customer) {
    Object.assign(customer, customerFields);
    if (customerFields.phone !== undefined) {
      customer.phone = normalizeNepalPhone(customerFields.phone) || customerFields.phone;
    }
  }

  if (isTmpId(vehicle._id)) {
    const createOp = state.pendingOps.find(
      (o) => o.type === 'createVehicle' && o.clientId === vehicle.clientId
    );
    if (createOp) {
      for (const field of vehicleFields) {
        if (payload[field] !== undefined) createOp.payload[field] = payload[field];
      }
      if (createOp.payload.customer) Object.assign(createOp.payload.customer, customerFields);
      if (customerFields.phone !== undefined && createOp.payload.customer) {
        createOp.payload.customer.phone = customerFields.phone;
      }
    }
  } else {
    const serverCustomerId = customer?._id;
    const vehiclePayload = { ...payload };
    delete vehiclePayload.name;
    delete vehiclePayload.phone;
    delete vehiclePayload.address;
    delete vehiclePayload.notes;

    const existingVehicleOp = state.pendingOps.find(
      (o) => o.type === 'updateVehicle' && o.vehicleId === vehicle._id
    );
    if (existingVehicleOp) Object.assign(existingVehicleOp.payload, vehiclePayload);
    else if (Object.keys(vehiclePayload).length) {
      state.pendingOps.push({
        opId: genId('op'),
        type: 'updateVehicle',
        vehicleId: vehicle._id,
        payload: vehiclePayload,
      });
    }

    if (customer && !isTmpId(customer._id) && Object.keys(customerFields).length) {
      const customerPayload = { ...customerFields };
      if (customerPayload.phone !== undefined) {
        customerPayload.phone = normalizeNepalPhone(customerPayload.phone) || customerPayload.phone;
      }
      const existingCustomerOp = state.pendingOps.find(
        (o) => o.type === 'updateCustomer' && o.customerId === customer._id
      );
      if (existingCustomerOp) Object.assign(existingCustomerOp.payload, customerPayload);
      else {
        state.pendingOps.push({
          opId: genId('op'),
          type: 'updateCustomer',
          customerId: customer._id,
          payload: customerPayload,
        });
      }
    }
    void serverCustomerId;
  }

  await persist();
  kickSync();
  return vehicle;
}

export async function createService(vehicleIdParam, payload) {
  const vehicleId = resolveVehicleId(vehicleIdParam);
  const clientId = genId('cli');
  const entity = {
    _id: genId('tmp_svc'),
    clientId,
    garage: state.activeGarageId || undefined,
    vehicle: vehicleId,
    serviceDate: payload.serviceDate,
    odometerKm: payload.odometerKm,
    customerComplaint: '',
    workPerformed: '',
    partsUsed: payload.partsUsed || [],
    labourCharge: Number(payload.labourCharge) || 0,
    totalAmount:
      payload.totalAmount !== undefined && payload.totalAmount !== null
        ? Number(payload.totalAmount)
        : undefined,
    status: payload.status || 'in-progress',
    amountPaid: Number(payload.amountPaid) || 0,
    lastPaymentDate: Number(payload.amountPaid) > 0 ? new Date().toISOString() : null,
    notes: '',
    createdAt: new Date().toISOString(),
  };
  entity.totalCost = serviceTotalOf(entity);
  state.services.push(entity);
  state.pendingOps.push({
    opId: genId('op'),
    type: 'createService',
    clientId,
    tmpId: entity._id,
    vehicleId,
    payload: { ...payload, clientId },
  });
  await persist();
  kickSync();
  return entity;
}

export async function updateService(vehicleIdParam, recordIdParam, payload) {
  const vehicleId = resolveVehicleId(vehicleIdParam);
  const entity = resolveService(recordIdParam);
  if (!entity) throw new Error('Service record not found locally');
  const recordId = entity._id;
  Object.assign(entity, payload);
  entity.totalCost = serviceTotalOf(entity);
  if (payload.amountPaid !== undefined && Number(payload.amountPaid) > 0) {
    entity.lastPaymentDate = new Date().toISOString();
  }

  if (isTmpId(entity._id)) {
    const op = state.pendingOps.find((o) => o.type === 'createService' && o.clientId === entity.clientId);
    if (op) Object.assign(op.payload, payload);
  } else {
    const existing = state.pendingOps.find(
      (o) => o.type === 'updateService' && o.recordId === recordId
    );
    if (existing) Object.assign(existing.payload, payload);
    else {
      state.pendingOps.push({ opId: genId('op'), type: 'updateService', vehicleId, recordId, payload });
    }
    // (recordId already normalized to the resolved entity id above)
  }
  await persist();
  kickSync();
  return entity;
}

export async function deleteService(vehicleIdParam, recordIdParam) {
  const vehicleId = resolveVehicleId(vehicleIdParam);
  const entity = resolveService(recordIdParam);
  if (!entity) return;
  const recordId = entity._id;
  const idx = state.services.indexOf(entity);
  const [removed] = state.services.splice(idx, 1);
  if (isTmpId(entity._id)) {
    state.pendingOps = state.pendingOps.filter(
      (o) => !(o.type === 'createService' && o.clientId === removed.clientId)
    );
  } else {
    state.pendingOps.push({ opId: genId('op'), type: 'deleteService', vehicleId, recordId });
  }
  await persist();
  kickSync();
}

export async function createSale(payload) {
  const clientId = genId('cli');
  const entity = {
    _id: genId('tmp_sale'),
    clientId,
    garage: state.activeGarageId || undefined,
    itemName: payload.itemName || '',
    quantity: Number(payload.quantity) || 1,
    unitPrice: Number(payload.unitPrice) || 0,
    customerName: payload.customerName || '',
    customerPhone: payload.customerPhone || '',
    date: payload.date || new Date().toISOString(),
    notes: payload.notes || '',
  };
  entity.totalCost = saleTotalOf(entity);
  entity.amountPaid =
    payload.amountPaid === undefined || payload.amountPaid === null
      ? entity.totalCost
      : Number(payload.amountPaid);
  entity.lastPaymentDate = entity.amountPaid > 0 ? new Date().toISOString() : null;
  state.sales.push(entity);
  state.pendingOps.push({
    opId: genId('op'),
    type: 'createSale',
    clientId,
    tmpId: entity._id,
    payload: { ...payload, clientId },
  });
  await persist();
  kickSync();
  return entity;
}

export async function updateSalePayment(saleId, amountPaid) {
  const entity = state.sales.find((s) => s._id === saleId);
  if (!entity) throw new Error('Sale not found locally');
  entity.amountPaid = Number(amountPaid);
  entity.lastPaymentDate = new Date().toISOString();
  if (isTmpId(entity._id)) {
    const op = state.pendingOps.find((o) => o.type === 'createSale' && o.clientId === entity.clientId);
    if (op) op.payload.amountPaid = Number(amountPaid);
  } else {
    const existing = state.pendingOps.find((o) => o.type === 'updateSale' && o.saleId === saleId);
    if (existing) existing.payload.amountPaid = Number(amountPaid);
    else {
      state.pendingOps.push({
        opId: genId('op'),
        type: 'updateSale',
        saleId,
        payload: { amountPaid: Number(amountPaid) },
      });
    }
  }
  await persist();
  kickSync();
  return entity;
}

export async function createExpense(payload) {
  const clientId = genId('cli');
  const entity = {
    _id: genId('tmp_exp'),
    clientId,
    garage: state.activeGarageId || undefined,
    title: payload.title,
    category: payload.category || 'Other',
    amount: Number(payload.amount) || 0,
    date: payload.date || new Date().toISOString(),
    notes: payload.notes || '',
  };
  state.expenses.push(entity);
  state.pendingOps.push({
    opId: genId('op'),
    type: 'createExpense',
    clientId,
    tmpId: entity._id,
    payload: { ...payload, clientId },
  });
  await persist();
  kickSync();
  return entity;
}

// ---------- sync engine ----------

function replaceInArray(arr, pred, merge) {
  const i = arr.findIndex(pred);
  if (i >= 0) arr[i] = { ...arr[i], ...merge(arr[i]) };
  return i >= 0;
}

function applyVehicleMapping(op, serverVehicle) {
  const realId = serverVehicle._id;
  const realCustomerId =
    serverVehicle.customer && typeof serverVehicle.customer === 'object'
      ? serverVehicle.customer._id
      : serverVehicle.customer;

  replaceInArray(state.vehicles, (v) => v._id === op.tmpVehicleId, (v) => ({
    ...serverVehicle,
    customer: realCustomerId || v.customer,
  }));

  if (op.tmpCustomerId && realCustomerId) {
    const existingIdx = state.customers.findIndex((c) => c._id === realCustomerId);
    const tmpIdx = state.customers.findIndex((c) => c._id === op.tmpCustomerId);
    const serverCust =
      serverVehicle.customer && typeof serverVehicle.customer === 'object'
        ? serverVehicle.customer
        : null;
    if (tmpIdx >= 0) {
      if (existingIdx >= 0) state.customers.splice(tmpIdx, 1);
      else state.customers[tmpIdx] = { ...state.customers[tmpIdx], ...(serverCust || {}), _id: realCustomerId };
    }
  }

  state.services.forEach((s) => {
    if (s.vehicle === op.tmpVehicleId) s.vehicle = realId;
  });
  state.pendingOps.forEach((o) => {
    if (o.vehicleId === op.tmpVehicleId) o.vehicleId = realId;
    if (o.payload && o.payload.vehicleId === op.tmpVehicleId) o.payload.vehicleId = realId;
    if (o.payload && o.payload.customerId === op.tmpCustomerId) o.payload.customerId = realCustomerId;
  });
}

async function pushOp(op) {
  switch (op.type) {
    case 'createVehicle': {
      // Dedupe by plate first: another device may have registered it already.
      const normalized = normalizePlate(op.payload.registrationNumber);
      try {
        const found = await api.searchVehicles(op.payload.registrationNumber);
        const dupe = (found || []).find((v) => v.normalizedRegistration === normalized);
        if (dupe) {
          applyVehicleMapping(op, dupe);
          return;
        }
      } catch {
        // fall through to POST; a network failure there aborts the sync
      }
      let created;
      try {
        created = await api.registerVehicle(op.payload);
      } catch (e) {
        // Lost a race with another device registering the same plate:
        // treat the existing server vehicle as the mapping target.
        if (e.status === 409) {
          const found2 = await api.searchVehicles(op.payload.registrationNumber);
          const dupe2 = (found2 || []).find((v) => v.normalizedRegistration === normalized);
          if (dupe2) {
            applyVehicleMapping(op, dupe2);
            return;
          }
        }
        throw e;
      }
      applyVehicleMapping(op, created);
      return;
    }
    case 'createService': {
      const created = await api.createServiceRecord(op.vehicleId, op.payload);
      replaceInArray(state.services, (s) => s._id === op.tmpId, () => ({
        ...created,
        vehicle: op.vehicleId,
      }));
      return;
    }
    case 'createSale': {
      const created = await api.createSale(op.payload);
      replaceInArray(state.sales, (s) => s._id === op.tmpId, () => ({ ...created }));
      return;
    }
    case 'createExpense': {
      const created = await api.createExpense(op.payload);
      replaceInArray(state.expenses, (e) => e._id === op.tmpId, () => ({ ...created }));
      return;
    }
    case 'updateVehicle': {
      const updated = await api.updateVehicle(op.vehicleId, op.payload);
      replaceInArray(state.vehicles, (v) => v._id === op.vehicleId, (v) => ({
        ...v,
        ...updated,
        customer:
          updated.customer && typeof updated.customer === 'object'
            ? updated.customer._id
            : updated.customer || v.customer,
      }));
      return;
    }
    case 'updateCustomer': {
      const updated = await api.updateCustomer(op.customerId, op.payload);
      replaceInArray(state.customers, (c) => c._id === op.customerId, () => ({ ...updated }));
      return;
    }
    case 'updateService': {
      const updated = await api.updateServiceRecord(op.vehicleId, op.recordId, op.payload);
      replaceInArray(state.services, (s) => s._id === op.recordId, () => ({
        ...updated,
        vehicle: op.vehicleId,
      }));
      return;
    }
    case 'deleteService': {
      await api.deleteServiceRecord(op.vehicleId, op.recordId);
      return;
    }
    case 'updateSale': {
      const updated = await api.updateSale(op.saleId, op.payload);
      replaceInArray(state.sales, (s) => s._id === op.saleId, () => ({ ...updated }));
      return;
    }
    default:
      return;
  }
}

function mergePull(all) {
  const updateVehicleIds = new Set(
    state.pendingOps.filter((o) => o.type === 'updateVehicle').map((o) => o.vehicleId)
  );
  const updateCustomerIds = new Set(
    state.pendingOps.filter((o) => o.type === 'updateCustomer').map((o) => o.customerId)
  );
  const updateSvcIds = new Set(
    state.pendingOps.filter((o) => o.type === 'updateService').map((o) => o.recordId)
  );
  const deleteSvcIds = new Set(
    state.pendingOps.filter((o) => o.type === 'deleteService').map((o) => o.recordId)
  );
  const updateSaleIds = new Set(
    state.pendingOps.filter((o) => o.type === 'updateSale').map((o) => o.saleId)
  );

  const localById = (arr) => new Map(arr.map((x) => [x._id, x]));
  const keepTmpAndPending = (serverArr, localArr, pendingKeepIds) => {
    const serverIds = new Set(serverArr.map((x) => x._id));
    const locals = localById(localArr);
    const merged = serverArr.map((x) => (pendingKeepIds.has(x._id) && locals.has(x._id) ? locals.get(x._id) : x));
    for (const local of localArr) {
      if (isTmpId(local._id) && !serverIds.has(local._id)) merged.push(local);
    }
    return merged;
  };

  state.customers = keepTmpAndPending(all.customers || [], state.customers, updateCustomerIds);
  state.vehicles = keepTmpAndPending(
    (all.vehicles || []).map((v) => ({
      ...v,
      customer: typeof v.customer === 'object' && v.customer !== null ? v.customer._id : v.customer,
    })),
    state.vehicles,
    updateVehicleIds
  );
  state.services = keepTmpAndPending(all.services || [], state.services, updateSvcIds).filter(
    (s) => !deleteSvcIds.has(s._id)
  );
  state.sales = keepTmpAndPending(all.sales || [], state.sales, updateSaleIds);
  state.expenses = keepTmpAndPending(all.expenses || [], state.expenses, new Set());
}

const RETRY_DELAYS_MS = [15000, 30000, 60000, 120000];
let retryTimer = null;
let retryAttempt = 0;

function scheduleRetry() {
  if (retryTimer) return;
  const delay = RETRY_DELAYS_MS[Math.min(retryAttempt, RETRY_DELAYS_MS.length - 1)];
  retryAttempt += 1;
  retryTimer = setTimeout(() => {
    retryTimer = null;
    syncNow().catch(() => {});
  }, delay);
}

function clearRetry() {
  if (retryTimer) {
    clearTimeout(retryTimer);
    retryTimer = null;
  }
  retryAttempt = 0;
}

export async function resetQuarantinedOps() {
  let count = 0;
  state.pendingOps.forEach((o) => {
    if (o.quarantined) {
      o.quarantined = false;
      o.failCount = 0;
      count += 1;
    }
  });
  await persist();
  if (count > 0) kickSync();
  return count;
}

export function syncNow() {
  if (syncPromise) return syncPromise;
  syncPromise = (async () => {
    // Signed-out gate: never push/pull in the device partition.
    if (!canSyncNow()) return;
    // Locked gate: an expired/suspended garage does no sync work at all
    // (the server would 402 anyway). Pending ops wait untouched.
    if (isLocked()) return;
    // Adopt this account's garage from /auth/me if we lost it (identity
    // comes from the signed-in user, never a shared default).
    if (!state.activeGarageId) {
      try {
        const me = await api.getAuthMe();
        if (me?.garage) {
          state.activeGarageId = me.garage._id;
          api.setActiveGarageId(me.garage._id);
          state.garages = [me.garage];
          adoptSubscription(me);
          needsFreshPull = true;
        }
      } catch {
        // offline: proceed with local-only operation
      }
    }
    if (needsFreshPull) {
      needsFreshPull = false;
      try {
        const all = await api.pullSyncAll();
        mergePull(all);
        state.lastSyncedAt = new Date().toISOString();
        state.lastSyncError = null;
      } catch (e) {
        if (isSubscriptionLockedError(e)) {
          state.lastSyncError = e.message;
          if (e.subscription) state.subscription = e.subscription;
          needsFreshPull = true;
        } else {
          state.lastSyncError = e.message;
          needsFreshPull = true;
        }
      }
      await persist();
      return;
    }
    // Offline fast-fail: don't burn request timeouts when there is no network.
    try {
      const net = await NetInfo.fetch();
      if (net.isConnected === false || net.isInternetReachable === false) return;
    } catch {
      // NetInfo unavailable: fall through and let the requests decide.
    }
    clearRetry();

    let pushed = true;
    while (true) {
      const op = state.pendingOps.find((o) => !o.quarantined);
      if (!op) break;
      try {
        await pushOp(op);
      } catch (e) {
        // Plan ended mid-sync: lock now, keep every pending op queued
        // untouched (no fail counts, no quarantine) until renewal.
        if (isSubscriptionLockedError(e)) {
          await applyLockedError(e);
          return;
        }
        const status = e.status || 0;
        const isClientError = status >= 400 && status < 500;

        // Record already gone on the server: drop the op (and local copy
        // for updates) instead of retrying forever.
        if (status === 404 && op.type === 'updateService') {
          state.services = state.services.filter((s) => s._id !== op.recordId);
          state.pendingOps = state.pendingOps.filter((o) => o !== op);
          await persist();
          continue;
        }
        if (status === 404 && (op.type === 'deleteService' || op.type === 'updateSale')) {
          state.pendingOps = state.pendingOps.filter((o) => o !== op);
          await persist();
          continue;
        }

        op.failCount = (op.failCount || 0) + 1;
        op.lastError = e.message;
        state.lastSyncError = e.message;

        // Poison-op quarantine: after 3 client-error failures, skip this op
        // (visible in Settings with a manual retry) and continue with the
        // rest of the queue instead of blocking it forever.
        if (isClientError && op.failCount >= 3) {
          op.quarantined = true;
          await persist();
          continue;
        }

        await persist();
        scheduleRetry();
        pushed = false;
        break;
      }
      state.pendingOps = state.pendingOps.filter((o) => o !== op);
      await persist();
    }
    if (!pushed) return;
    try {
      const all = await api.pullSyncAll();
      mergePull(all);
      state.lastSyncedAt = new Date().toISOString();
      state.lastSyncError = null;
      clearRetry();
    } catch (e) {
      if (isSubscriptionLockedError(e)) {
        await applyLockedError(e);
        return;
      }
      state.lastSyncError = e.message;
      scheduleRetry();
    }
    await persist();
  })().finally(() => {
    syncPromise = null;
  });
  return syncPromise;
}
