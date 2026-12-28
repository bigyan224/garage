import { useEffect, useState } from 'react';
import { api } from '../api.js';
import { formatNPR } from '../format.js';
import { todayBs, formatBsLabel } from '../bs.js';
import NepaliPlate from '../components/NepaliPlate.jsx';
import { IconBell, IconCalendar, IconCart, IconCash, IconClock, IconConstruct, IconSearch, IconTrending, IconWallet } from '../components/Icons.jsx';
import { EmptyState, ErrorBanner, LoadingCenter } from '../components/ui.jsx';

function Metric({ icon, iconColor, iconBg, label, value, valueColor }) {
  return (
    <div className="metric">
      <div className="metric-head">
        <span className="metric-icon" style={{ background: iconBg, color: iconColor }}>{icon}</span>
        <span className="metric-label">{label}</span>
      </div>
      <div className="metric-value" style={valueColor ? { color: valueColor } : undefined}>{value}</div>
    </div>
  );
}

function QuickAction({ icon, label, onPress, primary }) {
  return (
    <button type="button" className="quick-action" onClick={onPress}>
      <span className={`quick-icon ${primary ? 'primary' : 'soft'}`}>{icon}</span>
      <span className="quick-label">{label}</span>
    </button>
  );
}

export default function Home({ onOpenVehicle, navigate }) {
  const [stats, setStats] = useState(null);
  const [active, setActive] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const today = todayBs();

  async function load() {
    setLoading(true);
    setError('');
    try {
      const [s, a, r] = await Promise.all([api.dashboard(), api.activeServices(5), api.reminders()]);
      setStats(s);
      setActive(a || []);
      setReminders((r || []).slice(0, 5));
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  if (loading && !stats) return <LoadingCenter label="Loading garage…" />;

  const pendingDues = stats?.pendingDues ?? 0;

  return (
    <div>
      <h2 className="greeting">Namaste</h2>
      <p className="greeting-sub">Here&apos;s your garage today.</p>
      <span className="date-chip">
        <IconCalendar width={15} height={15} /> {formatBsLabel(today)}
      </span>

      <ErrorBanner message={error} />

      <div className="money-card">
        <div className="money-row">
          <Metric icon={<IconCash width={16} height={16} />} iconColor="var(--success)" iconBg="var(--success-soft)" label="Money received" value={formatNPR(stats?.moneyReceivedToday ?? 0)} valueColor="var(--success)" />
          <Metric icon={<IconTrending width={16} height={16} />} iconColor="var(--primary)" iconBg="var(--primary-soft)" label="Sales today" value={formatNPR(stats?.salesToday ?? 0)} />
        </div>
        <div className="money-row">
          <Metric icon={<IconWallet width={16} height={16} />} iconColor="var(--error)" iconBg="var(--error-bg)" label="Expenses" value={formatNPR(stats?.expensesToday ?? 0)} valueColor="var(--error)" />
          <Metric icon={<IconClock width={16} height={16} />} iconColor="var(--warning)" iconBg="var(--warning-soft)" label="Pending dues" value={formatNPR(pendingDues)} valueColor={pendingDues > 0 ? 'var(--warning)' : undefined} />
        </div>
      </div>

      <div className="quick-grid">
        <div className="quick-row">
          <QuickAction primary icon={<IconConstruct width={22} height={22} />} label="New Service" onPress={() => navigate('vehicles')} />
          <QuickAction icon={<IconSearch width={22} height={22} />} label="Find Vehicle" onPress={() => navigate('vehicles')} />
        </div>
        <div className="quick-row">
          <QuickAction icon={<IconCart width={22} height={22} />} label="Quick Sale" onPress={() => navigate('home')} />
          <QuickAction icon={<IconWallet width={22} height={22} />} label="Add Expense" onPress={() => navigate('dues')} />
        </div>
      </div>

      <div className="section-row">
        <h3 className="section-title2">Active services</h3>
        {active.length > 0 && (
          <button type="button" className="see-all" onClick={() => navigate('reports')}>See all</button>
        )}
      </div>
      {active.length === 0 ? (
        <div className="empty-card"><EmptyState message="No vehicle is in the workshop right now." /></div>
      ) : (
        active.map((r) => (
          <button key={r._id} type="button" className="active-row" onClick={() => onOpenVehicle(r.vehicle?._id)}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <NepaliPlate text={r.vehicle?.registrationNumber || 'Vehicle'} size="sm" />
              <div className="active-sub">
                {r.serviceDateBS?.bsString || ''}
                {r.customerComplaint ? ` · ${r.customerComplaint}` : r.workPerformed ? ` · ${r.workPerformed}` : ''}
              </div>
            </span>
            <span style={{ textAlign: 'right' }}>
              <div style={{ fontWeight: 800 }}>{formatNPR(r.totalCost)}</div>
              <span className="mini-chip chip-warn">In progress</span>
            </span>
          </button>
        ))
      )}

      <div className="section-row"><h3 className="section-title2">Upcoming reminders</h3></div>
      {reminders.length === 0 ? (
        <div className="empty-card"><EmptyState message="No service reminders due in the next 30 days." /></div>
      ) : (
        reminders.map((r) => {
          const overdue = (r.daysRemaining ?? 0) < 0;
          return (
            <button key={r.vehicle?._id} type="button" className="reminder-row" onClick={() => onOpenVehicle(r.vehicle?._id)}>
              <span className="reminder-icon" style={{ background: overdue ? 'var(--error-bg)' : 'var(--warning-soft)', color: overdue ? 'var(--error)' : 'var(--warning)' }}>
                <IconBell width={20} height={20} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <NepaliPlate text={r.vehicle?.registrationNumber || 'Vehicle'} size="sm" />
                <div className="reminder-sub">{r.vehicle?.customer?.name || ''} · due {r.dueBS?.bsString || ''}</div>
              </span>
              <span className={`mini-chip ${overdue ? 'chip-bad' : 'chip-warn'}`}>
                {overdue ? `${Math.abs(r.daysRemaining)}d overdue` : r.daysRemaining === 0 ? 'Today' : `in ${r.daysRemaining}d`}
              </span>
            </button>
          );
        })
      )}
    </div>
  );
}
