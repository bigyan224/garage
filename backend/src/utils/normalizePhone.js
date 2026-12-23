// Nepal mobile numbers are stored as exactly 10 digits and must begin
// with 96, 97, or 98. Accepts spaces/dashes and +977/977 country code.
function normalizeNepalPhone(input) {
  if (typeof input !== 'string') return '';
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+977')) digits = digits.slice(4);
  else if (digits.startsWith('977') && digits.length === 13) digits = digits.slice(3);
  return digits;
}

function isNepalMobile(digits) {
  return /^9[678]\d{8}$/.test(digits || '');
}

module.exports = { normalizeNepalPhone, isNepalMobile };
