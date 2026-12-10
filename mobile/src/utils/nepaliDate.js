// Client-side Bikram Sambat (BS) helpers for the Reports calendar.
// Same month-length table (BS 2000-2090) and anchor as the backend:
// 1 Baisakh 2083 BS == 14 Apr 2026 AD. Server remains the source of truth
// for stored/displayed dates; this only drives calendar navigation.
import monthLengths from '../data/bsMonthLengths.json';

export const MONTHS_EN = [
  'Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];
export const MONTHS_NE = [
  'वैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज',
  'कात्तिक', 'मङ्सिर', 'पुस', 'माघ', 'फागुन', 'चैत',
];

const EPOCH_BS_YEAR = 2083;
const EPOCH_AD_UTC = Date.UTC(2026, 3, 14);
const DAY_MS = 86400000;

function yearLength(bsYear) {
  return monthLengths[bsYear].reduce((a, b) => a + b, 0);
}

export function kathmanduYmd(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (t) => Number(parts.find((p) => p.type === t).value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

export function adToBs(date) {
  const { year, month, day } = kathmanduYmd(date);
  let remaining = Math.round((Date.UTC(year, month - 1, day) - EPOCH_AD_UTC) / DAY_MS);
  let bsYear = EPOCH_BS_YEAR;
  while (remaining >= yearLength(bsYear)) {
    remaining -= yearLength(bsYear);
    bsYear += 1;
  }
  while (remaining < 0) {
    bsYear -= 1;
    remaining += yearLength(bsYear);
  }
  const months = monthLengths[bsYear];
  let monthIndex = 0;
  while (remaining >= months[monthIndex]) {
    remaining -= months[monthIndex];
    monthIndex += 1;
  }
  return { year: bsYear, month: monthIndex + 1, day: remaining + 1 };
}

export function todayBs() {
  return adToBs(new Date());
}

// Returns a Date at UTC noon of the AD day (safe for weekday/calendar math).
export function bsToAd(bsYear, month, day) {
  const months = monthLengths[bsYear];
  let offset = 0;
  for (let y = EPOCH_BS_YEAR; y < bsYear; y += 1) offset += yearLength(y);
  for (let y = EPOCH_BS_YEAR; y > bsYear; y -= 1) offset -= yearLength(y - 1);
  for (let m = 1; m < month; m += 1) offset += months[m - 1];
  offset += day - 1;
  return new Date(EPOCH_AD_UTC + offset * DAY_MS + DAY_MS / 2);
}

export function daysInBsMonth(bsYear, month) {
  return monthLengths[bsYear][month - 1];
}

export function shiftBsMonth({ year, month }, delta) {
  const total = year * 12 + (month - 1) + delta;
  return { year: Math.floor(total / 12), month: (total % 12) + 1 };
}

export function bsMonthLabel({ year, month }) {
  return `${MONTHS_EN[month - 1]} ${year}`;
}

export function bsDateLabel({ year, month, day }) {
  return `${day} ${MONTHS_EN[month - 1]} ${year}`;
}

// Same shape as the backend formatBs(): {bsYear, month, monthNameEn,
// monthNameNe, day, bsString, adString} — used for locally-created records.
export function formatBs(date) {
  const bs = adToBs(date);
  const { year, month, day } = kathmanduYmd(date);
  const adMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' }).format(
    new Date(Date.UTC(year, month - 1, day))
  );
  return {
    bsYear: bs.year,
    month: bs.month,
    monthNameEn: MONTHS_EN[bs.month - 1],
    monthNameNe: MONTHS_NE[bs.month - 1],
    day: bs.day,
    bsString: `${bs.day} ${MONTHS_EN[bs.month - 1]} ${bs.year} BS`,
    adString: `${day} ${adMonth} ${year}`,
  };
}

export function toAdDateString(date) {
  const p = (n) => String(n).padStart(2, '0');
  return `${date.getUTCFullYear()}-${p(date.getUTCMonth() + 1)}-${p(date.getUTCDate())}`;
}
