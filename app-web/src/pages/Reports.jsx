import { useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { formatNPR } from '../format.js';
import { EmptyState, ErrorBanner, LoadingCenter } from '../components/ui.jsx';

// BS month lengths for 2080-2090 (mirrors mobile nepaliDate data subset;
// the backend calendar endpoint remains authoritative for totals).
const BS_MONTHS = [
  { name: 'Baisakh', days: 30 }, { name: 'Jestha', days: 32 }, { name: 'Ashadh', days: 31 },
  { name: 'Shrawan', days: 32 }, { name: 'Bhadra', days: 31 }, { name: 'Ashwin', days: 30 },
  { name: 'Kartik', days: 30 }, { name: 'Mangsir', days: 29 }, { name: 'Poush', days: 30 },
  { name: 'Magh', days: 29 }, { name: 'Falgun', days: 30 }, { name: 'Chaitra', days: 30 },
];

function todayBs() {
  // Approximation from AD via Intl is not BS-aware; the backend health /
  // calendar defaults are authoritative. Start on current BS approx:
  // Poush 2083 ≈ late Dec 2026 — compute from AD anchor instead.
  const now = new Date();
  // 1 Poush 2083 = 16 Dec 2026 (AD). Walk forward/back by day diff.
  const anchor = new Date(Date.UTC(2026, 11, 16));
  const diff = Math.floor((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - anchor.getTime()) / 86400000);
  let year = 2083;
  let month = 9; // Poush (1-indexed month 9)
  let day = 1 + diff;
  const lens = (y, m) => BS_MONTHS[m - 1].days + LS[y]?.[m - 1] || 0;
  while (day > BS_MONTHS[month - 1].days) { day -= BS_MONTHS[month - 1].days; month += 1; if (month > 12) { month = 1; year += 1; } }
  while (day < 1) { month -= 1; if (month < 1) { month = 12; year -= 1; } day += BS_MONTHS[month - 1].days; }
  return { year, month, day };
}
const LS = { 2083: [1, 0, 1, 0, 0, 1, 0, 0, 1, 1, 0, 1] };

export default function Reports() {
  const [cursor, setCursor] = useState(() => { const t = todayBs(); return { year: t.year, month: t.month }; });
  const [calendar, setCalendar] = useState(null);
  const [summary, setSummary] = useState(null);
  const [selectedDay, setSelectedDay] = useState(null);
  const [dayEntries, setDayEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  async function load(y = cursor.year, m = cursor.month) {
    setLoading(true);
    setError('');
    try {
      const [cal, sum] = await Promise.all([
        api.reportCalendar(y, m),
        api.reportSummary({ period: 'month', bsYear: y, bsMonth: m }),
      ]);
      setCalendar(cal);
      setSummary(sum);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [cursor.year, cursor.month]);

  const daysInMonth = BS_MONTHS[cursor.month - 1]?.days || 30;
  const byDay = useMemo(() => {
    const map = {};
    const rows = calendar?.days || calendar?.entries || [];
    rows.forEach((r) => { map[Number(r.day)] = r; });
    return map;
  }, [calendar]);
  const maxIncome = useMemo(() => Math.max(1, ...Object.values(byDay).map((r) => Number(r.income ?? r.total ?? 0) || 0)), [byDay]);

  function shift(delta) {
    setSelectedDay(null);
    setDayEntries([]);
    setCursor((c) => {
      let month = c.month + delta;
      let year = c.year;
      if (month < 1) { month = 12; year -= 1; }
      if (month > 12) { month = 1; year += 1; }
      return { year, month };
    });
  }

  async function openDay(day) {
    setSelectedDay(day);
    setError('');
    try {
      const d = await api.reportDay(`${cursor.year}-${String(cursor.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`);
      setDayEntries(d.entries || d.items || []);
    } catch (e) {
      setError(e.message);
      setDayEntries([]);
    }
  }

  return (
    <div>
      <ErrorBanner message={error} />
      <div className="card">
        <div className="toolbar" style={{ alignItems: 'center' }}>
          <button type="button" className="filter-chip" onClick={() => shift(-1)} aria-label="Previous month">‹</button>
          <strong style={{ flex: 1, textAlign: 'center' }}>{BS_MONTHS[cursor.month - 1].name} {cursor.year}</strong>
          <button type="button" className="filter-chip" onClick={() => shift(1)} aria-label="Next month">›</button>
        </div>
        {loading && !calendar ? <LoadingCenter label="Loading calendar…" /> : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 6 }}>
            {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
              const row = byDay[day];
              const income = Number(row?.income ?? row?.total ?? 0) || 0;
              const intensity = Math.min(income / maxIncome, 1);
              const bg = income > 0 ? `rgba(37, 99, 235, ${0.08 + intensity * 0.55})` : 'var(--background)';
              const fg = intensity > 0.55 ? '#fff' : undefined;
              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => openDay(day)}
                  aria-label={`${day} ${BS_MONTHS[cursor.month - 1].name}`}
                  style={{
                    aspectRatio: '1', borderRadius: '50%', border: selectedDay === day ? '2px solid var(--primary)' : '1px solid var(--border)',
                    background: bg, color: fg, fontWeight: 800, fontSize: 14,
                  }}
                >
                  {day}
                </button>
              );
            })}
          </div>
        )}
        <p className="muted" style={{ marginTop: 10 }}>Tap a date to see its services, sales and expenses. Darker blue = higher sales.</p>
      </div>

      {summary && (
        <div className="stats-grid">
          <div className="stat-card"><div className="stat-value">{formatNPR(summary.serviceIncome ?? summary.income?.services)}</div><div className="stat-label">Services (month)</div></div>
          <div className="stat-card"><div className="stat-value">{formatNPR(summary.salesIncome ?? summary.income?.sales)}</div><div className="stat-label">Sales (month)</div></div>
          <div className="stat-card"><div className="stat-value">{formatNPR(summary.expenses)}</div><div className="stat-label">Expenses (month)</div></div>
          <div className="stat-card"><div className="stat-value">{formatNPR(summary.totalIncome ?? (Number(summary.serviceIncome || 0) + Number(summary.salesIncome || 0)))}</div><div className="stat-label">Total income</div></div>
        </div>
      )}

      {selectedDay && (
        <div className="card">
          <h3>{selectedDay} {BS_MONTHS[cursor.month - 1].name} {cursor.year}</h3>
          {dayEntries.length === 0 ? <EmptyState message="Nothing recorded on this day." /> : (
            <div className="table-wrap">
              <table>
                <thead><tr><th>Type</th><th>Description</th><th>Amount</th></tr></thead>
                <tbody>
                  {dayEntries.map((e, i) => (
                    <tr key={e._id || i}>
                      <td>{e.type || e.kind || '—'}</td>
                      <td>{e.label || e.title || e.itemName || '—'}</td>
                      <td>{formatNPR(e.amount ?? e.totalCost ?? e.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
