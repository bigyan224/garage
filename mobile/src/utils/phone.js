// Nepal mobile numbers are stored as exactly 10 digits and must begin
// with 96, 97, or 98. Input may include spaces/dashes and +977/977.
export function normalizeNepalPhone(input) {
  if (typeof input !== 'string') return '';
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+977')) digits = digits.slice(4);
  else if (digits.startsWith('977') && digits.length === 13) digits = digits.slice(3);
  return digits;
}

export function isNepalMobile(input) {
  return /^9[678]\d{8}$/.test(normalizeNepalPhone(input));
}
