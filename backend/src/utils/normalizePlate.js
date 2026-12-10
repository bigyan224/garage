// Nepal number-plate normalization for search/storage keys.
//
// Both plate systems on Nepali roads must produce the same key:
//   Old zonal (Devanagari):  बा १२ प १२३४  == BA12PA1234
//   New embossed (Latin):    BAGMATI A AA 1234 == bagmati a aa 0123
// Rules (see docs/NEPAL-NOTES.md):
//   - Devanagari digits ०-९ -> 0-9
//   - Devanagari zone/category syllables -> Latin (बा->BA, प->PA, फ->PHA, ...)
//   - uppercase, drop spaces/dashes/dots/everything non-alphanumeric
//   - strip leading zeros of the trailing serial number (0123 -> 123)
// The original display value is stored separately and never altered.

const DIGIT_MAP = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

// Longest tokens first so बा (BA zone) wins over ब (BA category).
const DEVANAGARI_TOKENS = [
  ['बा', 'BA'], ['मे', 'ME'], ['को', 'KO'], ['ना', 'NA'], ['लु', 'LU'],
  ['भे', 'BHE'], ['से', 'SE'], ['रा', 'RA'],
  ['स', 'SA'], ['ज', 'JA'], ['ग', 'GA'], ['ध', 'DH'], ['क', 'KA'], ['म', 'MA'],
  ['प', 'PA'], ['फ', 'PHA'], ['ब', 'BA'], ['ख', 'KHA'], ['घ', 'GHA'],
  ['च', 'CA'], ['झ', 'JHA'], ['ञ', 'NYA'], ['य', 'YA'],
];

function toLatinKey(input) {
  if (typeof input !== 'string') return '';
  const s = input.trim();
  let out = '';
  let i = 0;
  while (i < s.length) {
    const token = DEVANAGARI_TOKENS.find(([dev]) => s.startsWith(dev, i));
    if (token) {
      out += token[1];
      i += token[0].length;
      continue;
    }
    const ch = s[i];
    if (DIGIT_MAP[ch]) out += DIGIT_MAP[ch];
    else if (/[a-zA-Z0-9]/.test(ch)) out += ch.toUpperCase();
    // everything else (spaces, dashes, dots, vowel signs left over) is dropped
    i += 1;
  }
  return out;
}

function normalizePlate(input) {
  let key = toLatinKey(input);
  if (!key) return '';

  // Strip leading zeros from the trailing serial number, e.g. ...0123 -> ...123
  const trailing = key.match(/^(.*?)(\d+)$/);
  if (trailing) {
    key = trailing[1] + trailing[2].replace(/^0+(?=\d)/, '');
  }

  if (!/^[A-Z0-9]+$/.test(key)) return '';
  if (key.length < 5 || key.length > 20) return '';
  if (!/[A-Z]{2,}/.test(key) || !/\d/.test(key)) return '';
  return key;
}

module.exports = { normalizePlate };
