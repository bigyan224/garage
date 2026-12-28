export function formatNPR(amount) {
  const n = Number(amount) || 0;
  return `Rs ${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export const fmtDate = (v) =>
  v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
