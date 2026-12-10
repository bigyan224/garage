export function normalizeNepalPhone(input) {
  if (typeof input !== 'string') return '';
  let digits = input.replace(/[^\d+]/g, '');
  if (digits.startsWith('+977')) digits = digits.slice(4);
  else if (digits.startsWith('977') && digits.length === 13) digits = digits.slice(3);
  return digits;
}
