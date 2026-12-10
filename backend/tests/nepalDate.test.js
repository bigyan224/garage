const { test } = require('node:test');
const assert = require('node:assert/strict');
const { adToBs, bsToAd, formatBs } = require('../src/utils/nepalDate');

// Anchors verified against the Nepal Gazette 2083 notice / Oli converter:
// 1 Baisakh 2083 = 14 Apr 2026; 2082 starts 14 Apr 2025; 2081 starts 13 Apr 2024;
// 2080 starts 14 Apr 2023; 10 Dec 2026 = 24 Mangsir 2083.
test('new year anchors', () => {
  assert.deepEqual(adToBs(new Date(Date.UTC(2026, 3, 14, 12))), {
    bsYear: 2083, month: 1, monthNameEn: 'Baisakh', monthNameNe: 'वैशाख', day: 1,
  });
  assert.equal(adToBs(new Date(Date.UTC(2025, 3, 14, 12))).bsYear, 2082);
  assert.equal(adToBs(new Date(Date.UTC(2024, 3, 13, 12))).bsYear, 2081);
  assert.equal(adToBs(new Date(Date.UTC(2023, 3, 14, 12))).bsYear, 2080);
});

test('mid-year anchor: 10 Dec 2026 = 24 Mangsir 2083', () => {
  const bs = adToBs(new Date(Date.UTC(2026, 11, 10, 12)));
  assert.equal(bs.bsYear, 2083);
  assert.equal(bs.month, 8);
  assert.equal(bs.monthNameEn, 'Mangsir');
  assert.equal(bs.day, 24);
});

test('bsToAd inverse and boundaries', () => {
  const start = bsToAd(2083, 1, 1);
  assert.equal(start.getUTCFullYear(), 2026);
  assert.equal(start.getUTCMonth(), 3);
  assert.equal(start.getUTCDate(), 14);

  const last = bsToAd(2083, 12, 30); // Chaitra 2083 has 30 days
  assert.equal(last.getUTCFullYear(), 2027);
  assert.equal(last.getUTCMonth(), 3);
  assert.equal(last.getUTCDate(), 13);
});

test('invalid BS dates throw', () => {
  assert.throws(() => bsToAd(2083, 8, 30), RangeError); // Mangsir 2083: 29 days
  assert.throws(() => bsToAd(2083, 13, 1), RangeError);
  assert.throws(() => adToBs(new Date(Date.UTC(1900, 0, 1, 12))), RangeError);
});

test('roundtrip AD -> BS -> AD', () => {
  for (const iso of ['2024-02-29', '2025-07-16', '2026-12-10', '2027-01-01']) {
    const [y, m, d] = iso.split('-').map(Number);
    const bs = adToBs(new Date(Date.UTC(y, m - 1, d, 12)));
    const back = bsToAd(bs.bsYear, bs.month, bs.day);
    assert.equal(back.getUTCFullYear(), y, iso);
    assert.equal(back.getUTCMonth(), m - 1, iso);
    assert.equal(back.getUTCDate(), d, iso);
  }
});

test('formatBs strings', () => {
  const f = formatBs(new Date(Date.UTC(2026, 11, 10, 12)));
  assert.equal(f.bsString, '24 Mangsir 2083 BS');
  assert.equal(f.adString, '10 Dec 2026');
});
