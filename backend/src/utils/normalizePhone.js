// Nepal mobile numbers: 10 digits starting 98 (e.g. 9812345678).
// Accepts +977 / 977 country code and spaces/dashes; returns digits only,
// or '' when the input cannot be a Nepal mobile.
function normalizeNepalPhone(input) {
  if (typeof input !== 'string') return '';
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+977')) digits = digits.slice(4);
  else if (digits.startsWith('977') && digits.length === 13) digits = digits.slice(3);
  return digits;
}

function isNepalMobile(digits) {
  return /^98\d{8}$/.test(digits);
}

module.exports = { normalizeNepalPhone, isNepalMobile };
