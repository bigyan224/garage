// AD <-> Bikram Sambat (BS) conversion for Nepal.
//
// BS month lengths (29-32 days) have no arithmetic rule, so conversion is
// driven by a data table: src/data/bsMonthLengths.json (BS 2000-2090), from
// the MIT-licensed nepali-date-converter 3.4.2 calendar facts, verified
// against the Nepal Gazette/Oli anchors: 1 Baisakh 2083 = 14 Apr 2026 and
// the 2083 month lengths. Years >= 2084 are projections and may differ by a
// day from the official patro once published - replace the JSON to correct.
// Dates are stored as AD Dates in MongoDB; BS is a display conversion using
// the Asia/Kathmandu calendar day (UTC+05:45, no DST).

const monthLengths = require('../data/bsMonthLengths.json');

const MONTHS_EN = [
  'Baisakh', 'Jestha', 'Ashadh', 'Shrawan', 'Bhadra', 'Ashwin',
  'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
];
const MONTHS_NE = [
  'वैशाख', 'जेठ', 'असार', 'साउन', 'भदौ', 'असोज',
  'कात्तिक', 'मङ्सिर', 'पुस', 'माघ', 'फागुन', 'चैत',
];

const MIN_BS_YEAR = Math.min(...Object.keys(monthLengths).map(Number));
const MAX_BS_YEAR = Math.max(...Object.keys(monthLengths).map(Number));

// Anchor: 1 Baisakh 2083 BS == 14 April 2026 AD (Nepal Gazette 2083 notice).
const EPOCH_BS_YEAR = 2083;
const EPOCH_AD_UTC = Date.UTC(2026, 3, 14); // 2026-04-14
const DAY_MS = 86400000;

function yearLength(bsYear) {
  const months = monthLengths[bsYear];
  if (!months) throw new RangeError(`BS year ${bsYear} outside supported ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
  return months.reduce((a, b) => a + b, 0);
}

function kathmanduYmd(date) {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kathmandu',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return { year: get('year'), month: get('month'), day: get('day') };
}

function adToBs(date) {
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

  return {
    bsYear,
    month: monthIndex + 1,
    monthNameEn: MONTHS_EN[monthIndex],
    monthNameNe: MONTHS_NE[monthIndex],
    day: remaining + 1,
  };
}

// Returns a Date at UTC noon of the AD calendar day, so formatting it in any
// timezone (incl. Asia/Kathmandu) yields the intended calendar date.
function bsToAd(bsYear, month, day) {
  const months = monthLengths[bsYear];
  if (!months) throw new RangeError(`BS year ${bsYear} outside supported ${MIN_BS_YEAR}-${MAX_BS_YEAR}`);
  if (month < 1 || month > 12) throw new RangeError(`BS month ${month} outside 1-12`);
  if (day < 1 || day > months[month - 1]) {
    throw new RangeError(
      `${MONTHS_EN[month - 1]} ${bsYear} BS has only ${months[month - 1]} days (got ${day})`
    );
  }

  let offset = 0;
  for (let y = EPOCH_BS_YEAR; y < bsYear; y += 1) offset += yearLength(y);
  for (let y = EPOCH_BS_YEAR; y > bsYear; y -= 1) offset -= yearLength(y - 1);
  for (let m = 1; m < month; m += 1) offset += months[m - 1];
  offset += day - 1;

  return new Date(EPOCH_AD_UTC + offset * DAY_MS + DAY_MS / 2);
}

function formatBs(date) {
  const bs = adToBs(date);
  const { year, month, day } = kathmanduYmd(date);
  const adMonth = new Intl.DateTimeFormat('en-GB', { month: 'short', timeZone: 'UTC' })
    .format(new Date(Date.UTC(year, month - 1, day)));
  return {
    ...bs,
    bsString: `${bs.day} ${bs.monthNameEn} ${bs.bsYear} BS`,
    adString: `${day} ${adMonth} ${year}`,
  };
}

module.exports = { adToBs, bsToAd, formatBs, kathmanduYmd, MONTHS_EN, MONTHS_NE };
