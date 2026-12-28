// Pure selectors over the local store state. Shapes mirror the backend API
// responses so screens/components stay unchanged whether data is local,
// synced, or both.
import {
  adToBs,
  bsToAd,
  formatBs,
  kathmanduYmd,
  MONTHS_EN,
  MONTHS_NE,
} from '../utils/nepaliDate';
import { normalizePlate } from '../utils/normalizePlate';
import { normalizeNepalPhone } from '../utils/phone';

const DAY_MS = 86400000;
const KATHMANDU_OFFSET_MS = (5 * 60 + 45) * 60000;
const NEXT_SERVICE_INTERVAL_DAYS = 90;

export function isTmpId(id) {
  return typeof id === 'string' && id.startsWith('tmp_');
}

export function customerIdOf(vehicle) {
  if (!vehicle) return null;
  return typeof vehicle.customer === 'object' && vehicle.customer !== null
    ? vehicle.customer._id
    : vehicle.customer;
}

export function getCustomer(state, vehicle) {
  const cid = customerIdOf(vehicle);
  return state.customers.find((c) => c._id === cid) || vehicle?.customer || null;
}

export function joinVehicle(state, vehicle) {
  if (!vehicle) return null;
  return { ...vehicle, customer: getCustomer(state, vehicle) };
}

export function serviceTotalOf(r) {
  if (r.totalAmount !== undefined && r.totalAmount !== null) {
    return Math.round(Number(r.totalAmount) * 100) / 100;
  }
  const parts = (r.partsUsed || []).reduce(
    (s, p) => s + (Number(p.quantity) || 0) * (Number(p.unitPrice) || 0),
    0
  );
  return Math.round((parts + (Number(r.labourCharge) || 0)) * 100) / 100;
}

export function dueOf(r) {
  return Math.max(serviceTotalOf(r) - (Number(r.amountPaid) || 0), 0);
}

export function paymentStatusOf(r) {
  const due = dueOf(r);
  if (due <= 0) return 'paid';
  if (!Number(r.amountPaid)) return 'unpaid';
  return 'partial';
}

export function denormService(state, r) {
  const vehicleRaw =
    typeof r.vehicle === 'object' && r.vehicle !== null
      ? r.vehicle
      : state.vehicles.find((v) => v._id === r.vehicle);
  return {
    ...r,
    totalCost: serviceTotalOf(r),
    dueAmount: dueOf(r),
    paymentStatus: paymentStatusOf(r),
    vehicle: joinVehicle(state, vehicleRaw),
    serviceDateBS: safeFormat(r.serviceDate),
  };
}

function safeFormat(date) {
  try {
    return formatBs(new Date(date));
  } catch {
    return null;
  }
}

function latestServiceFor(state, vehicleId) {
  const list = state.services
    .filter((s) => (typeof s.vehicle === 'object' ? s.vehicle?._id : s.vehicle) === vehicleId)
    .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate));
  return list[0] || null;
}

export function enrichVehicle(state, vehicle) {
  const joined = joinVehicle(state, vehicle);
  if (!joined) return null;
  const latest = latestServiceFor(state, joined._id);
  if (!latest) {
    return { ...joined, lastOdometerKm: null, lastServiceDate: null, lastServiceBS: null, nextServiceDue: null };
  }
  const dueDate = new Date(new Date(latest.serviceDate).getTime() + NEXT_SERVICE_INTERVAL_DAYS * DAY_MS);
  const { start } = kathmanduTodayRange();
  return {
    ...joined,
    lastOdometerKm: latest.odometerKm ?? null,
    lastServiceDate: latest.serviceDate,
    lastServiceBS: safeFormat(latest.serviceDate),
    nextServiceDue: {
      date: dueDate.toISOString(),
      bs: safeFormat(dueDate),
      daysRemaining: Math.ceil((dueDate - start) / DAY_MS),
    },
  };
}

export function getVehicles(state) {
  return [...state.vehicles]
    .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
    .map((v) => enrichVehicle(state, v));
}

export function getVehicleById(state, id) {
  const v = state.vehicles.find((x) => x._id === id || x.clientId === id);
  return v ? enrichVehicle(state, v) : null;
}

export function getServicesForVehicle(state, vehicleId) {
  return state.services
    .filter((s) => (typeof s.vehicle === 'object' ? s.vehicle?._id : s.vehicle) === vehicleId)
    .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate))
    .map((r) => denormService(state, r));
}

export function getServiceById(state, recordId) {
  const r = state.services.find((x) => x._id === recordId || x.clientId === recordId);
  return r ? denormService(state, r) : null;
}

export function searchLocalVehicles(state, q, type) {
  const filter =
    type === 'motorcycle' || type === 'scooter' || type === 'car' ? { type } : {};
  const query = typeof q === 'string' ? q.trim() : '';
  let vehicles = state.vehicles.filter((v) => !filter.type || v.type === filter.type);

  if (!query) {
    return vehicles
      .sort((a, b) => new Date(b.createdAt || 0) - new Date(a.createdAt || 0))
      .map((v) => enrichVehicle(state, v))
      .slice(0, 20);
  }

  const key = normalizePlate(query);
  const joined = vehicles.map((v) => joinVehicle(state, v));

  let results = [];
  if (key) {
    const exact = joined.find((v) => v.normalizedRegistration === key);
    if (exact) return [enrichVehicle(state, exact)];
    results = joined.filter((v) => (v.normalizedRegistration || '').includes(key));
  }

  const phoneDigits = normalizeNepalPhone(query);
  const byCustomer = joined.filter((v) => {
    const c = v.customer || {};
    const nameHit = query && (c.name || '').toLowerCase().includes(query.toLowerCase());
    const phoneHit = phoneDigits.length >= 4 && String(c.phone || '').includes(phoneDigits);
    return nameHit || phoneHit;
  });

  const seen = new Set();
  const merged = [];
  for (const v of [...results, ...byCustomer]) {
    if (!seen.has(v._id)) {
      seen.add(v._id);
      merged.push(v);
    }
  }
  return merged.slice(0, 20).map((v) => enrichVehicle(state, v));
}

export function kathmanduTodayRange() {
  const { year, month, day } = kathmanduYmd(new Date());
  const startMs = Date.UTC(year, month - 1, day) - KATHMANDU_OFFSET_MS;
  return { start: new Date(startMs), end: new Date(startMs + DAY_MS) };
}

function inRange(date, start, end) {
  const t = new Date(date).getTime();
  return t >= start.getTime() && t < end.getTime();
}

export function dashboardStats(state) {
  const { start, end } = kathmanduTodayRange();
  const todayServices = state.services.filter((s) => inRange(s.serviceDate, start, end));
  const todaySales = state.sales.filter((s) => inRange(s.date, start, end));
  const todayExpenses = state.expenses.filter((e) => inRange(e.date, start, end));
  const sold = [...todayServices, ...todaySales];
  const moneyReceivedToday = sold.reduce((sum, r) => sum + (Number(r.amountPaid) || 0), 0);
  const salesToday = sold.reduce((sum, r) => sum + serviceTotalOf(r), 0);
  const allSold = [...state.services, ...state.sales];
  return {
    vehicles: state.vehicles.length,
    customers: state.customers.length,
    services: state.services.length,
    servicesToday: todayServices.length,
    activeServices: state.services.filter((s) => !s.status || s.status === 'in-progress').length,
    pendingCount: allSold.filter((r) => dueOf(r) > 0).length,
    moneyReceivedToday,
    salesToday,
    expensesToday: todayExpenses.reduce((s, e) => s + (Number(e.amount) || 0), 0),
    pendingDues: allSold.reduce((s, r) => s + dueOf(r), 0),
    todayBS: formatBs(new Date()),
  };
}

export function activeServices(state, limit = 5) {
  return state.services
    .filter((s) => !s.status || s.status === 'in-progress')
    .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate))
    .slice(0, limit)
    .map((r) => denormService(state, r));
}

export function recentTransactions(state, limit = 8) {
  const items = [
    ...state.services.map((s) => {
      const v = state.vehicles.find((x) => x._id === (typeof s.vehicle === 'object' ? s.vehicle?._id : s.vehicle));
      return {
        id: s._id,
        type: 'service',
        date: s.serviceDate,
        dateBS: safeFormat(s.serviceDate),
        label: v?.registrationNumber || 'Service',
        detail: s.customerComplaint || s.workPerformed || 'Service',
        vehicleId: v?._id || null,
        amount: serviceTotalOf(s),
        amountPaid: Number(s.amountPaid) || 0,
        dueAmount: dueOf(s),
      };
    }),
    ...state.sales.map((s) => ({
      id: s._id,
      type: 'sale',
      date: s.date,
      dateBS: safeFormat(s.date),
      label: s.itemName || 'Quick sale',
      detail: s.customerName || 'Quick sale',
      vehicleId: null,
      amount: saleTotalOf(s),
      amountPaid: Number(s.amountPaid) || 0,
      dueAmount: Math.max(saleTotalOf(s) - (Number(s.amountPaid) || 0), 0),
    })),
    ...state.expenses.map((e) => ({
      id: e._id,
      type: 'expense',
      date: e.date,
      dateBS: safeFormat(e.date),
      label: e.title,
      detail: e.category || 'Expense',
      vehicleId: null,
      amount: Number(e.amount) || 0,
      amountPaid: Number(e.amount) || 0,
      dueAmount: 0,
    })),
  ];
  return items.sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, limit);
}

export function saleTotalOf(s) {
  return Math.round((Number(s.quantity) || 0) * (Number(s.unitPrice) || 0) * 100) / 100;
}

export function upcomingReminders(state) {
  const { start } = kathmanduTodayRange();
  const horizon = new Date(start.getTime() + 30 * DAY_MS);
  const latestByVehicle = new Map();
  const sorted = [...state.services].sort(
    (a, b) => new Date(b.serviceDate) - new Date(a.serviceDate)
  );
  for (const r of sorted) {
    const vid = typeof r.vehicle === 'object' ? r.vehicle?._id : r.vehicle;
    if (!latestByVehicle.has(vid)) latestByVehicle.set(vid, r);
  }
  const out = [];
  for (const record of latestByVehicle.values()) {
    const vehicleRaw = state.vehicles.find((v) => v._id === (typeof record.vehicle === 'object' ? record.vehicle?._id : record.vehicle));
    if (!vehicleRaw) continue;
    const dueDate = new Date(new Date(record.serviceDate).getTime() + NEXT_SERVICE_INTERVAL_DAYS * DAY_MS);
    if (dueDate > horizon) continue;
    out.push({
      vehicle: joinVehicle(state, vehicleRaw),
      lastServiceDate: record.serviceDate,
      lastServiceBS: safeFormat(record.serviceDate),
      dueDate: dueDate.toISOString(),
      dueBS: safeFormat(dueDate),
      daysRemaining: Math.ceil((dueDate - start) / DAY_MS),
      lastOdometerKm: record.odometerKm,
    });
  }
  return out.sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate));
}

export function pendingDues(state) {
  const { start: todayStart } = kathmanduTodayRange();
  const items = [
    ...state.services.map((s) => {
      const v = state.vehicles.find((x) => x._id === (typeof s.vehicle === 'object' ? s.vehicle?._id : s.vehicle));
      const cust = getCustomer(state, v);
      const due = dueOf(s);
      return due > 0
        ? {
            id: s._id,
            kind: 'service',
            date: s.serviceDate,
            dateBS: safeFormat(s.serviceDate),
            ageDays: Math.floor((todayStart - new Date(s.serviceDate)) / DAY_MS),
            label: v?.registrationNumber || 'Service',
            detail: s.customerComplaint || s.workPerformed || 'Service',
            customerName: cust?.name || '',
            customerPhone: cust?.phone || '',
            vehicleId: v?._id || null,
            totalCost: serviceTotalOf(s),
            amountPaid: Number(s.amountPaid) || 0,
            dueAmount: due,
          }
        : null;
    }),
    ...state.sales.map((s) => {
      const due = Math.max(saleTotalOf(s) - (Number(s.amountPaid) || 0), 0);
      return due > 0
        ? {
            id: s._id,
            kind: 'sale',
            date: s.date,
            dateBS: safeFormat(s.date),
            ageDays: Math.floor((todayStart - new Date(s.date)) / DAY_MS),
            label: s.itemName || 'Quick sale',
            detail: s.customerName || 'Quick sale',
            customerName: s.customerName || '',
            customerPhone: s.customerPhone || '',
            vehicleId: null,
            totalCost: saleTotalOf(s),
            amountPaid: Number(s.amountPaid) || 0,
            dueAmount: due,
          }
        : null;
    }),
  ].filter(Boolean);

  items.sort((a, b) => new Date(a.date) - new Date(b.date));
  const overdueItems = items.filter((i) => i.ageDays > 30);
  return {
    totalReceivable: items.reduce((s, i) => s + i.dueAmount, 0),
    overdueCount: overdueItems.length,
    overdueTotal: overdueItems.reduce((s, i) => s + i.dueAmount, 0),
    items,
  };
}

function utcMidnightOf(date) {
  return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
}

export function calendarMonth(state, bsYear, bsMonth) {
  const start = utcMidnightOf(bsToAd(bsYear, bsMonth, 1));
  const next = bsMonth === 12 ? bsToAd(bsYear + 1, 1, 1) : bsToAd(bsYear, bsMonth + 1, 1);
  const end = utcMidnightOf(next);
  const daysInMonth = Math.round((end - start) / DAY_MS);
  const days = Array.from({ length: daysInMonth }, (_, i) => ({
    day: i + 1,
    sales: 0,
    moneyReceived: 0,
    servicesCount: 0,
    salesCount: 0,
  }));

  const bucket = (date, total, paid, isService) => {
    if (!inRange(date, start, end)) return;
    const bs = adToBs(new Date(date));
    if (bs.year !== bsYear || bs.month !== bsMonth) return;
    const d = days[bs.day - 1];
    if (!d) return;
    d.sales += total;
    d.moneyReceived += paid;
    if (isService) d.servicesCount += 1;
    else d.salesCount += 1;
  };

  state.services.forEach((s) => bucket(s.serviceDate, serviceTotalOf(s), Number(s.amountPaid) || 0, true));
  state.sales.forEach((s) => bucket(s.date, saleTotalOf(s), Number(s.amountPaid) || 0, false));

  return {
    bsYear,
    bsMonth,
    monthNameEn: MONTHS_EN[bsMonth - 1],
    monthNameNe: MONTHS_NE[bsMonth - 1],
    daysInMonth,
    maxSales: Math.max(0, ...days.map((d) => d.sales)),
    totalSales: days.reduce((s, d) => s + d.sales, 0),
    days,
  };
}

export function dayServices(state, dateStr) {
  const m = String(dateStr || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const emptySummary = {
    count: 0,
    servicesCount: 0,
    salesCount: 0,
    expensesCount: 0,
    transactions: 0,
    salesAmount: 0,
    moneyReceived: 0,
    dueAmount: 0,
    expenses: 0,
  };
  if (!m) return { services: [], sales: [], expensesList: [], entries: [], summary: emptySummary };
  const [, y, mo, d] = m.map(Number);
  const start = new Date(Date.UTC(y, mo - 1, d) - KATHMANDU_OFFSET_MS);
  const end = new Date(start.getTime() + DAY_MS);

  const services = state.services
    .filter((s) => inRange(s.serviceDate, start, end))
    .sort((a, b) => new Date(b.serviceDate) - new Date(a.serviceDate))
    .map((r) => denormService(state, r));
  const sales = state.sales
    .filter((s) => inRange(s.date, start, end))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const expenses = state.expenses
    .filter((e) => inRange(e.date, start, end))
    .sort((a, b) => new Date(b.date) - new Date(a.date));

  const summary = {
    ...emptySummary,
    count: services.length,
    servicesCount: services.length,
    salesCount: sales.length,
    expensesCount: expenses.length,
    transactions: services.length + sales.length + expenses.length,
    salesAmount:
      services.reduce((s, r) => s + r.totalCost, 0) + sales.reduce((s, r) => s + saleTotalOf(r), 0),
    moneyReceived:
      services.reduce((s, r) => s + (Number(r.amountPaid) || 0), 0) +
      sales.reduce((s, r) => s + (Number(r.amountPaid) || 0), 0),
    dueAmount:
      services.reduce((s, r) => s + r.dueAmount, 0) +
      sales.reduce((s, r) => s + Math.max(saleTotalOf(r) - (Number(r.amountPaid) || 0), 0), 0),
    expenses: expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0),
  };

  const entries = [
    ...services.map((r) => ({
      id: r._id,
      type: 'service',
      date: r.serviceDate,
      title: r.vehicle?.registrationNumber || 'Service',
      detail: r.customerComplaint || r.workPerformed || 'Service',
      subtitle: [
        r.vehicle?.customer?.name,
        typeof r.odometerKm === 'number' ? `${r.odometerKm.toLocaleString('en-IN')} km` : '',
      ]
        .filter(Boolean)
        .join(' · '),
      customerName: r.vehicle?.customer?.name || '',
      vehicleId: r.vehicle?._id || null,
      vehicle: r.vehicle || null,
      totalCost: r.totalCost,
      amountPaid: Number(r.amountPaid) || 0,
      dueAmount: r.dueAmount,
      service: r,
    })),
    ...sales.map((s) => ({
      id: s._id,
      type: 'sale',
      date: s.date,
      title: s.itemName || 'Quick sale',
      detail: s.customerName || 'Quick sale',
      subtitle: [
        `${s.quantity || 1} × Rs ${(Number(s.unitPrice) || 0).toLocaleString('en-IN')}`,
        s.customerPhone || '',
      ]
        .filter(Boolean)
        .join(' · '),
      customerName: s.customerName || '',
      vehicleId: null,
      vehicle: null,
      totalCost: saleTotalOf(s),
      amountPaid: Number(s.amountPaid) || 0,
      dueAmount: Math.max(saleTotalOf(s) - (Number(s.amountPaid) || 0), 0),
      sale: s,
    })),
    ...expenses.map((e) => ({
      id: e._id,
      type: 'expense',
      date: e.date,
      title: e.title || 'Expense',
      detail: e.category || 'Expense',
      subtitle: e.notes || '',
      customerName: '',
      vehicleId: null,
      vehicle: null,
      totalCost: Number(e.amount) || 0,
      amountPaid: Number(e.amount) || 0,
      dueAmount: 0,
      expense: e,
    })),
  ].sort((a, b) => new Date(b.date) - new Date(a.date));

  return {
    date: dateStr,
    bs: formatBs(new Date(Date.UTC(y, mo - 1, d, 12))),
    summary,
    entries,
    services,
    sales,
    expensesList: expenses,
  };
}

export function periodSummary(state, { period, bsYear, bsMonth, date }) {
  let start;
  let end;
  if (period === 'day') {
    const m = String(date || '').match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (!m) return null;
    const [, y, mo, d] = m.map(Number);
    start = new Date(Date.UTC(y, mo - 1, d) - KATHMANDU_OFFSET_MS);
    end = new Date(start.getTime() + DAY_MS);
  } else if (period === 'month') {
    start = utcMidnightOf(bsToAd(Number(bsYear), Number(bsMonth), 1));
    const next = Number(bsMonth) === 12 ? bsToAd(Number(bsYear) + 1, 1, 1) : bsToAd(Number(bsYear), Number(bsMonth) + 1, 1);
    end = utcMidnightOf(next);
  } else if (period === 'year') {
    start = utcMidnightOf(bsToAd(Number(bsYear), 1, 1));
    end = utcMidnightOf(bsToAd(Number(bsYear) + 1, 1, 1));
  } else {
    return null;
  }

  const services = state.services.filter((s) => inRange(s.serviceDate, start, end));
  const sales = state.sales.filter((s) => inRange(s.date, start, end));
  const expenses = state.expenses.filter((e) => inRange(e.date, start, end));
  const sold = [...services, ...sales];
  const salesAmount = services.reduce((s, r) => s + serviceTotalOf(r), 0) + sales.reduce((s, r) => s + saleTotalOf(r), 0);
  const moneyReceived = sold.reduce((s, r) => s + (Number(r.amountPaid) || 0), 0);
  const expensesTotal = expenses.reduce((s, e) => s + (Number(e.amount) || 0), 0);
  const transactions = services.length + sales.length;
  return {
    period,
    servicesCount: services.length,
    salesCount: sales.length,
    transactions,
    salesAmount,
    moneyReceived,
    dueAmount: sold.reduce((s, r) => s + (r._id && state.services.includes(r) ? dueOf(r) : Math.max(saleTotalOf(r) - (Number(r.amountPaid) || 0), 0)), 0),
    expenses: expensesTotal,
    avgPerTransaction: transactions > 0 ? salesAmount / transactions : 0,
    net: moneyReceived - expensesTotal,
  };
}
