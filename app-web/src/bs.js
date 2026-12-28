// Minimal BS helpers for the web app (backend remains authoritative;
// calendar totals come from /reports/calendar). Anchor: 1 Poush 2083
// BS = 16 Dec 2026 AD. Walk months using the known lengths below.
export const BS_MONTHS = [
  { name: 'Baisakh', days: 30 }, { name: 'Jestha', days: 32 }, { name: 'Ashadh', days: 31 },
  { name: 'Shrawan', days: 32 }, { name: 'Bhadra', days: 31 }, { name: 'Ashwin', days: 30 },
  { name: 'Kartik', days: 30 }, { name: 'Mangsir', days: 29 }, { name: 'Poush', days: 30 },
  { name: 'Magh', days: 29 }, { name: 'Falgun', days: 30 }, { name: 'Chaitra', days: 30 },
];
const EXTRA = { 2083: [1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1] };

export function bsMonthLength(year, month) {
  return BS_MONTHS[month - 1].days + (EXTRA[year]?.[month - 1] || 0);
}

const ANCHOR_MS = Date.UTC(2026, 11, 16); // 1 Poush 2083

export function todayBs(from = new Date()) {
  let diff = Math.floor(
    (Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()) - ANCHOR_MS) / 86400000
  );
  let year = 2083;
  let month = 9; // Poush
  let day = 1 + diff;
  while (day > bsMonthLength(year, month)) {
    day -= bsMonthLength(year, month);
    month += 1;
    if (month > 12) { month = 1; year += 1; }
  }
  while (day < 1) {
    month -= 1;
    if (month < 1) { month = 12; year -= 1; }
    day += bsMonthLength(year, month);
  }
  return { year, month, day };
}

export function bsToAd(year, month, day) {
  let offset = day - 1;
  let y = 2083;
  let m = 9;
  if (year === y && month === m) {
    // same month
  } else if (year > y || (year === y && month > m)) {
    while (!(y === year && m === month)) {
      offset += bsMonthLength(y, m);
      m += 1;
      if (m > 12) { m = 1; y += 1; }
    }
  } else {
    while (!(y === year && m === month)) {
      m -= 1;
      if (m < 1) { m = 12; y -= 1; }
      offset -= bsMonthLength(y, m);
    }
  }
  return new Date(ANCHOR_MS + offset * 86400000);
}

export function formatBsLabel(bs) {
  return `${bs.day} ${BS_MONTHS[bs.month - 1].name} ${bs.year} BS`;
}
export function monthName(year, month) {
  return `${BS_MONTHS[month - 1].name} ${year}`;
}
