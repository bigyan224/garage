import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from '../api.js';
import { formatNPR } from '../format.js';
import { BS_MONTHS, bsToAd, todayBs, formatBsLabel, monthName } from '../bs.js';
import NepaliPlate from '../components/NepaliPlate.jsx';
import { EmptyState, ErrorBanner, LoadingCenter } from '../components/ui.jsx';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WHITE = [255, 255, 255];
const GREEN = [22, 128, 60];

function mix(a, b, t) { return Math.round(a + (b - a) * t); }
function heatColor(t) {
  return `rgb(${mix(WHITE[0], GREEN[0], t)}, ${mix(WHITE[1], GREEN[1], t)}, ${mix(WHITE[2], GREEN[2], t)})`;
}
function toAdString(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())}`;
}
function StatMini({ label, value, accent }) {
  return (
    <div className="stat-mini">
      <div className="stat-mini-label">{label}</div>
      <div className="stat-mini-value" style={accent ? { color: accent } : undefined}>{value}</div>
    </div>
  );
}
function SummaryRow({ a, b }) {
  return (
    <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
      <StatMini {...a} />
      <StatMini {...b} />
    </div>
  );
}

export default function Reports({ onOpenVehicle }) {
  const [viewMonth, setViewMonth] = useState(() => { const t = todayBs(); return { year: t.year, month: t.month }; });
  const [selected, setSelected] = useState(() => todayBs());
  const [panel, setPanel] = useState('day');
  const [viewYear, setViewYear] = useState(() => todayBs().year);
  const [calendar, setCalendar] = useState(null);
  const [summary, setSummary] = useState(null);
  const [dayEntries, setDayEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadCalendar = useCallback(async () => {
    try {
      const cal = await api.reportCalendar(viewMonth.year, viewMonth.month);
      setCalendar(cal);
    } catch (e) {
      setError(e.message);
    }
  }, [viewMonth.year, viewMonth.month]);

  const loadSummary = useCallback(async () => {
    setError('');
    try {
      const ad = toAdString(bsToAd(selected.year, selected.month, selected.day));
      const params =
        panel === 'month'
          ? { period: 'month', bsYear: viewMonth.year, bsMonth: viewMonth.month }
          : panel === 'year'
            ? { period: 'year', bsYear: viewYear }
            : { period: 'day', date: ad };
      setSummary(await api.reportSummary(params));
      if (panel === 'day') {
        const d = await api.reportDay(ad);
        setDayEntries(d.entries || []);
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [panel, selected, viewMonth, viewYear]);

  useEffect(() => { loadCalendar(); }, [loadCalendar]);
  useEffect(() => { loadSummary(); }, [loadSummary, selected.day, selected.month, selected.year]);

  const today = todayBs();
  const daysInMonth = calendar?.daysInMonth || BS_MONTHS[viewMonth.month - 1].days;
  const maxSales = Math.max(1, calendar?.maxSales || 1);
  const firstWeekday = bsToAd(viewMonth.year, viewMonth.month, 1).getUTCDay();

  const cells = useMemo(() => {
    const arr = [];
    for (let i = 0; i < firstWeekday; i += 1) arr.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) arr.push(d);
    while (arr.length % 7 !== 0) arr.push(null);
    return arr;
  }, [firstWeekday, daysInMonth]);

  function shiftMonth(delta) {
    setViewMonth((c) => {
      let month = c.month + delta;
      let year = c.year;
      if (month < 1) { month = 12; year -= 1; }
      if (month > 12) { month = 1; year += 1; }
      return { year, month };
    });
  }

  const selectedWeekday = WEEKDAY_NAMES[bsToAd(selected.year, selected.month, selected.day).getUTCDay()];

  return (
    <div>
      <ErrorBanner message={error} />

      <div className="card">
        <div className="toolbar" style={{ alignItems: 'center', marginBottom: 12 }}>
          <button type="button" className="filter-chip" onClick={() => shiftMonth(-1)} aria-label="Previous month">‹</button>
          <strong style={{ flex: 1, textAlign: 'center', fontSize: 16 }}>{monthName(viewMonth.year, viewMonth.month)}</strong>
          <button type="button" className="filter-chip" onClick={() => shiftMonth(1)} aria-label="Next month">›</button>
        </div>
        <p className="muted" style={{ textAlign: 'center', margin: '0 0 12px' }}>Tap a date to see services, sales &amp; expenses</p>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', marginBottom: 4 }}>
          {WEEKDAYS.map((w) => (
            <span key={w} style={{ textAlign: 'center', fontSize: 14, fontWeight: 700, color: 'var(--text-muted)' }}>{w}</span>
          ))}
        </div>

        {loading && !calendar ? <LoadingCenter label="Loading calendar…" /> : (
          <>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', rowGap: 8 }}>
              {cells.map((day, i) => {
                if (day == null) return <span key={`b${i}`} />;
                const info = calendar?.days?.[day - 1] || { sales: 0 };
                const intensity = Math.sqrt((info.sales || 0) / maxSales);
                const hasSales = (info.sales || 0) > 0;
                const isToday = today.year === viewMonth.year && today.month === viewMonth.month && today.day === day;
                const isSelected = selected.year === viewMonth.year && selected.month === viewMonth.month && selected.day === day;
                return (
                  <span key={day} style={{ display: 'flex', justifyContent: 'center' }}>
                    <button
                      type="button"
                      onClick={() => setSelected({ year: viewMonth.year, month: viewMonth.month, day })}
                      aria-label={`${day} ${BS_MONTHS[viewMonth.month - 1].name}`}
                      className={`cal-dot${isToday ? ' today' : ''}${isSelected ? ' selected' : ''}`}
                      style={{
                        background: hasSales ? heatColor(intensity) : 'var(--surface)',
                        color: hasSales && intensity > 0.45 ? '#fff' : undefined,
                        borderColor: hasSales ? 'var(--border)' : undefined,
                      }}
                    >
                      {day}
                    </button>
                  </span>
                );
              })}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14 }}>
              <span className="muted">Less</span>
              <span style={{ width: 120, height: 12, borderRadius: 6, border: '1px solid var(--border)', background: 'linear-gradient(90deg,#fff,#16803c)', display: 'inline-block' }} />
              <span className="muted">More</span>
            </div>
          </>
        )}
      </div>

      <div className="view-switch" role="radiogroup" aria-label="Report view">
        {[['day', 'Day'], ['month', 'Month'], ['year', 'Year']].map(([p, label]) => (
          <button key={p} type="button" role="radio" aria-checked={panel === p} className={`view-seg${panel === p ? ' active' : ''}`} onClick={() => setPanel(p)}>
            {label}
          </button>
        ))}
      </div>

      {panel === 'year' && (
        <div className="toolbar" style={{ alignItems: 'center' }}>
          <button type="button" className="filter-chip" onClick={() => setViewYear((y) => y - 1)} aria-label="Previous year">‹</button>
          <strong style={{ flex: 1, textAlign: 'center', fontSize: 17 }}>{viewYear} BS</strong>
          <button type="button" className="filter-chip" onClick={() => setViewYear((y) => y + 1)} aria-label="Next year">›</button>
        </div>
      )}

      {!summary ? <LoadingCenter label="Loading totals…" /> : panel !== 'day' ? (
        <>
          <SummaryRow
            a={{ label: 'Total Sales', value: formatNPR(summary.salesAmount), accent: 'var(--primary)' }}
            b={{ label: 'Money Received', value: formatNPR(summary.moneyReceived), accent: 'var(--success)' }}
          />
          <SummaryRow
            a={{ label: 'Transactions', value: String(summary.transactions), accent: 'var(--warning)' }}
            b={panel === 'month'
              ? { label: 'Avg / Transaction', value: formatNPR(Math.round(summary.avgPerTransaction || 0)), accent: 'var(--primary)' }
              : { label: 'Pending Dues', value: formatNPR(summary.dueAmount), accent: (summary.dueAmount || 0) > 0 ? 'var(--error)' : 'var(--success)' }}
          />
          <SummaryRow
            a={panel === 'month'
              ? { label: 'Pending Dues', value: formatNPR(summary.dueAmount), accent: (summary.dueAmount || 0) > 0 ? 'var(--error)' : 'var(--success)' }
              : { label: 'Expenses', value: formatNPR(summary.expenses), accent: 'var(--error)' }}
            b={panel === 'month'
              ? { label: 'Expenses', value: formatNPR(summary.expenses), accent: 'var(--error)' }
              : { label: 'Net', value: formatNPR(summary.net), accent: (summary.net || 0) < 0 ? 'var(--error)' : 'var(--primary)' }}
          />
          {panel === 'month' && (
            <SummaryRow
              a={{ label: 'Services', value: String(summary.servicesCount), accent: 'var(--primary)' }}
              b={{ label: 'Net', value: formatNPR(summary.net), accent: (summary.net || 0) < 0 ? 'var(--error)' : 'var(--primary)' }}
            />
          )}
        </>
      ) : (
        <>
          <SummaryRow
            a={{ label: 'Total Sales', value: formatNPR(summary.salesAmount), accent: 'var(--primary)' }}
            b={{ label: 'Money Received', value: formatNPR(summary.moneyReceived), accent: 'var(--success)' }}
          />
          <SummaryRow
            a={{ label: 'Transactions', value: String(summary.transactions), accent: 'var(--warning)' }}
            b={{ label: 'Pending Dues', value: formatNPR(summary.dueAmount), accent: (summary.dueAmount || 0) > 0 ? 'var(--error)' : 'var(--success)' }}
          />
          <SummaryRow
            a={{ label: 'Expenses', value: formatNPR(summary.expenses), accent: 'var(--error)' }}
            b={{ label: 'Net', value: formatNPR(summary.net), accent: (summary.net || 0) < 0 ? 'var(--error)' : 'var(--primary)' }}
          />
        </>
      )}

      {panel === 'day' && (
        <>
          <h3 className="section-title2" style={{ margin: '14px 0 8px' }}>{formatBsLabel(selected)} · {selectedWeekday}</h3>
          {dayEntries.length === 0 ? (
            <div className="empty-card"><EmptyState message="No services, sales or expenses on this date." /></div>
          ) : (
            dayEntries.map((entry) => {
              const due = entry.dueAmount ?? Math.max((entry.totalCost || 0) - (entry.amountPaid || 0), 0);
              const isExpense = entry.type === 'expense';
              const typeLabel = entry.type === 'service' ? 'SERVICE' : entry.type === 'sale' ? 'SALE' : 'EXPENSE';
              const typeStyle = entry.type === 'service'
                ? { background: 'var(--primary-soft)', color: 'var(--primary)' }
                : entry.type === 'sale'
                  ? { background: 'var(--success-soft)', color: 'var(--success)' }
                  : { background: 'var(--error-bg)', color: 'var(--error)' };
              const payStyle = due > 0
                ? (entry.amountPaid > 0 ? { background: 'var(--warning-soft)', color: 'var(--warning)' } : { background: 'var(--error-bg)', color: 'var(--error)' })
                : { background: 'var(--success-soft)', color: 'var(--success)' };
              const row = (
                <>
                  <span style={{ flex: 1, minWidth: 0 }}>
                    {entry.type === 'service' ? (
                      <NepaliPlate text={entry.title || 'Vehicle'} size="sm" />
                    ) : (
                      <span style={{ fontWeight: 800, color: 'var(--primary-dark)' }}>{entry.title}</span>
                    )}
                    <div className="muted" style={{ marginTop: 2 }}>{entry.detail}{entry.subtitle ? ` · ${entry.subtitle}` : ''}</div>
                  </span>
                  <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
                    <span className="type-chip" style={typeStyle}>{typeLabel}</span>
                    <span style={{ fontWeight: 800, color: isExpense ? 'var(--error)' : undefined }}>
                      {isExpense ? `−${formatNPR(entry.totalCost)}` : formatNPR(entry.totalCost)}
                    </span>
                    {!isExpense && (
                      <span className="pay-chip" style={payStyle}>{due > 0 ? `${formatNPR(due)} due` : 'Paid'}</span>
                    )}
                  </span>
                </>
              );
              return entry.vehicleId ? (
                <button key={`${entry.type}-${entry.id}`} type="button" className="list-row" onClick={() => onOpenVehicle?.(entry.vehicleId)}>{row}</button>
              ) : (
                <div key={`${entry.type}-${entry.id}`} className="list-row" style={{ cursor: 'default' }}>{row}</div>
              );
            })
          )}
        </>
      )}
    </div>
  );
}
