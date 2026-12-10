// Client port of the backend plate normalizer (must stay in sync with
// backend/src/utils/normalizePlate.js): Devanagari digits/letters -> Latin,
// case/spacing stripped, serial leading zeros ignored.
const DIGIT_MAP = {
  '०': '0', '१': '1', '२': '2', '३': '3', '४': '4',
  '५': '5', '६': '6', '७': '7', '८': '8', '९': '9',
};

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
    i += 1;
  }
  return out;
}

export function normalizePlate(input) {
  let key = toLatinKey(input);
  if (!key) return '';
  const trailing = key.match(/^(.*?)(\d+)$/);
  if (trailing) {
    key = trailing[1] + trailing[2].replace(/^0+(?=\d)/, '');
  }
  if (!/^[A-Z0-9]+$/.test(key)) return '';
  if (key.length < 5 || key.length > 20) return '';
  if (!/[A-Z]{2,}/.test(key) || !/\d/.test(key)) return '';
  return key;
}
