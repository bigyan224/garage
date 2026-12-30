export const fmtDate = (v) => (v ? new Date(v).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (v) =>
  v
    ? new Date(v).toLocaleString('en-GB', {
        day: 'numeric',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    : '—';
export const fmtMoney = (v) => `Rs ${Number(v || 0).toLocaleString('en-IN')}`;
export const fmtNum = (v) => Number(v || 0).toLocaleString('en-IN');

export function planBadge(g) {
  if (!g) return null;
  if (g.suspended) return { label: 'Suspended', cls: 'b-suspended' };
  if (g.plan === 'trial') return { label: 'Trial', cls: 'b-trial' };
  if (g.plan === 'active') return { label: 'Active', cls: 'b-active' };
  return { label: 'Expired', cls: 'b-expired' };
}

export function downloadCsv(filename, rows) {
  const escape = (v) => `"${String(v ?? '').replaceAll('"', '""')}"`;
  const csv = rows.map((r) => r.map(escape).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
