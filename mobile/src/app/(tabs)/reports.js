import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useFocusEffect } from 'expo-router';
import { isStoreLoaded, useLocalState } from '../../data/localStore';
import {
  calendarMonth,
  dayServices as selectDayServices,
  periodSummary,
} from '../../data/selectors';
import MonthSelector from '../../components/MonthSelector';
import NepaliPlate from '../../components/NepaliPlate';
import StatCard from '../../components/StatCard';
import { EmptyState, LoadingState } from '../../components/StateViews';
import { theme } from '../../theme';
import { formatNPR } from '../../utils/format';
import {
  bsDateLabel,
  bsToAd,
  todayBs,
  toAdDateString,
} from '../../utils/nepaliDate';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const WHITE = [255, 255, 255];
const GREEN = [22, 128, 60];

function mix(a, b, t) {
  return Math.round(a + (b - a) * t);
}

// Same heatmap fill as store-pos: white (no sales) -> green (max sales).
function heatColor(t) {
  return `rgb(${mix(WHITE[0], GREEN[0], t)}, ${mix(WHITE[1], GREEN[1], t)}, ${mix(WHITE[2], GREEN[2], t)})`;
}

export default function ReportsScreen() {
  const [viewMonth, setViewMonth] = useState(() => {
    const t = todayBs();
    return { year: t.year, month: t.month };
  });
  const [selected, setSelected] = useState(() => todayBs());
  const [panel, setPanel] = useState('day'); // 'day' | 'month' | 'year'
  const [viewYear, setViewYear] = useState(() => todayBs().year);
  const state = useLocalState();

  // Coming back to this tab always lands on today (store-pos pattern).
  useFocusEffect(
    useCallback(() => {
      const t = todayBs();
      setViewMonth({ year: t.year, month: t.month });
      setSelected(t);
      setPanel('day');
      setViewYear(t.year);
    }, [])
  );

  if (!isStoreLoaded()) return <LoadingState message="Loading reports…" />;

  const calendar = calendarMonth(state, viewMonth.year, viewMonth.month);
  const adDate = toAdDateString(bsToAd(selected.year, selected.month, selected.day));
  const dayData = selectDayServices(state, adDate);
  const summary = periodSummary(
    state,
    panel === 'month'
      ? { period: 'month', bsYear: viewMonth.year, bsMonth: viewMonth.month }
      : panel === 'year'
        ? { period: 'year', bsYear: viewYear }
        : { period: 'day', date: adDate }
  );

  const today = todayBs();
  const maxSales = Math.max(1, calendar.maxSales || 1);
  const firstWeekday = bsToAd(viewMonth.year, viewMonth.month, 1).getUTCDay();

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= calendar.daysInMonth; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  const weekRows = [];
  for (let i = 0; i < cells.length; i += 7) weekRows.push(cells.slice(i, i + 7));

  function renderCell(day, index) {
    if (day == null) return <View key={`blank-${index}`} style={styles.cell} />;
    const info = calendar.days[day - 1] || { sales: 0 };
    const intensity = Math.sqrt((info.sales || 0) / maxSales);
    const hasSales = info.sales > 0;
    const isToday =
      today.year === viewMonth.year && today.month === viewMonth.month && today.day === day;
    const isSelected =
      selected.year === viewMonth.year && selected.month === viewMonth.month && selected.day === day;

    return (
      <Pressable
        key={`day-${day}`}
        style={styles.cell}
        onPress={() => setSelected({ year: viewMonth.year, month: viewMonth.month, day })}
        accessibilityRole="button"
        accessibilityState={{ selected: isSelected }}
      >
        <View
          style={[
            styles.circle,
            { backgroundColor: hasSales ? heatColor(intensity) : theme.colors.surface },
            hasSales ? styles.circleFilled : styles.circleEmpty,
            isToday && styles.circleToday,
            isSelected && styles.circleSelected,
          ]}
        >
          <Text
            style={[
              styles.dayNumber,
              { color: hasSales && intensity > 0.45 ? '#FFFFFF' : theme.colors.text },
              isToday && styles.dayNumberToday,
              isSelected && styles.dayNumberSelected,
            ]}
          >
            {day}
          </Text>
        </View>
      </Pressable>
    );
  }

  const selectedWeekday =
    WEEKDAY_NAMES[bsToAd(selected.year, selected.month, selected.day).getUTCDay()];
  const dayServices = dayData?.services || [];

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <MonthSelector bsMonth={viewMonth} onChange={setViewMonth} />

      <View style={styles.calendarCard}>
        <Text style={styles.cardHint}>Tap a date to see its services</Text>
        <View style={styles.weekdayRow}>
          {WEEKDAYS.map((w) => (
            <Text key={w} style={styles.weekday}>
              {w}
            </Text>
          ))}
        </View>
        {weekRows.map((row, rowIndex) => (
          <View key={`row-${rowIndex}`} style={styles.weekRow}>
            {row.map((day, index) => renderCell(day, index))}
          </View>
        ))}
        <View style={styles.legendRow}>
          <Text style={styles.legendLabel}>Less</Text>
          <LinearGradient
            colors={['#FFFFFF', '#16803C']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.legendBar}
          />
          <Text style={styles.legendLabel}>More</Text>
        </View>
      </View>

      {/* Day / Month / Year switch (same pattern as store-pos) */}
      <View style={styles.viewSwitch}>
        {[
          ['day', 'Day'],
          ['month', 'Month'],
          ['year', 'Year'],
        ].map(([p, label]) => {
          const active = panel === p;
          return (
            <Pressable
              key={p}
              style={[styles.viewSegment, active && styles.viewSegmentActive]}
              onPress={() => setPanel(p)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.viewText, active && styles.viewTextActive]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      {panel === 'year' && (
        <View style={styles.rangeNav}>
          <Pressable
            onPress={() => setViewYear((y) => y - 1)}
            style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
            accessibilityLabel="Previous year"
          >
            <Text style={styles.navButtonText}>‹</Text>
          </Pressable>
          <Text style={styles.rangeTitle}>{viewYear} BS</Text>
          <Pressable
            onPress={() => setViewYear((y) => y + 1)}
            style={({ pressed }) => [styles.navButton, pressed && styles.pressed]}
            accessibilityLabel="Next year"
          >
            <Text style={styles.navButtonText}>›</Text>
          </Pressable>
        </View>
      )}

      {!summary ? (
        <LoadingState message="Loading totals…" />
      ) : panel === 'day' ? (
        <>
          <View style={styles.summaryRow}>
            <StatCard label="Total Sales" value={formatNPR(summary.salesAmount)} accent={theme.colors.primary} />
            <StatCard label="Money Received" value={formatNPR(summary.moneyReceived)} accent={theme.colors.success} />
          </View>
          <View style={styles.summaryRow}>
            <StatCard label="Transactions" value={String(summary.transactions)} accent={theme.colors.warning} />
            <StatCard
              label="Pending Dues"
              value={formatNPR(summary.dueAmount)}
              accent={summary.dueAmount > 0 ? theme.colors.error : theme.colors.success}
            />
          </View>
          <View style={styles.summaryRow}>
            <StatCard label="Expenses" value={formatNPR(summary.expenses)} accent={theme.colors.error} />
            <StatCard
              label="Net"
              value={formatNPR(summary.net)}
              accent={summary.net < 0 ? theme.colors.error : theme.colors.primary}
            />
          </View>
        </>
      ) : panel === 'month' ? (
        <>
          <View style={styles.summaryRow}>
            <StatCard label="Total Sales" value={formatNPR(summary.salesAmount)} accent={theme.colors.primary} />
            <StatCard label="Money Received" value={formatNPR(summary.moneyReceived)} accent={theme.colors.success} />
          </View>
          <View style={styles.summaryRow}>
            <StatCard label="Transactions" value={String(summary.transactions)} accent={theme.colors.warning} />
            <StatCard label="Avg / Transaction" value={formatNPR(Math.round(summary.avgPerTransaction || 0))} accent={theme.colors.primary} />
          </View>
          <View style={styles.summaryRow}>
            <StatCard
              label="Pending Dues"
              value={formatNPR(summary.dueAmount)}
              accent={summary.dueAmount > 0 ? theme.colors.error : theme.colors.success}
            />
            <StatCard label="Expenses" value={formatNPR(summary.expenses)} accent={theme.colors.error} />
          </View>
          <View style={styles.summaryRow}>
            <StatCard label="Services" value={String(summary.servicesCount)} accent={theme.colors.primary} />
            <StatCard
              label="Net"
              value={formatNPR(summary.net)}
              accent={summary.net < 0 ? theme.colors.error : theme.colors.primary}
            />
          </View>
        </>
      ) : (
        <>
          <View style={styles.summaryRow}>
            <StatCard label="Total Sales" value={formatNPR(summary.salesAmount)} accent={theme.colors.primary} />
            <StatCard label="Money Received" value={formatNPR(summary.moneyReceived)} accent={theme.colors.success} />
          </View>
          <View style={styles.summaryRow}>
            <StatCard label="Transactions" value={String(summary.transactions)} accent={theme.colors.warning} />
            <StatCard
              label="Pending Dues"
              value={formatNPR(summary.dueAmount)}
              accent={summary.dueAmount > 0 ? theme.colors.error : theme.colors.success}
            />
          </View>
          <View style={styles.summaryRow}>
            <StatCard label="Expenses" value={formatNPR(summary.expenses)} accent={theme.colors.error} />
            <StatCard
              label="Net"
              value={formatNPR(summary.net)}
              accent={summary.net < 0 ? theme.colors.error : theme.colors.primary}
            />
          </View>
        </>
      )}

      {panel === 'day' && (
        <Text style={styles.sectionTitle}>
          {bsDateLabel(selected)} · {selectedWeekday}
        </Text>
      )}

      {panel === 'day' && (!dayData ? (
        <LoadingState message="Loading services…" />
      ) : dayServices.length === 0 ? (
        <View style={styles.emptyCard}>
          <EmptyState message="No services on this date." />
        </View>
      ) : (
        dayServices.map((r) => {
          const due = r.dueAmount ?? Math.max((r.totalCost || 0) - (r.amountPaid || 0), 0);
          return (
            <Pressable
              key={r._id}
              onPress={() =>
                r.vehicle &&
                router.push({ pathname: '/vehicles/[id]', params: { id: r.vehicle._id } })
              }
              style={({ pressed }) => [styles.dayRow, pressed && styles.pressed]}
            >
              <View style={styles.dayRowText}>
                <NepaliPlate text={r.vehicle?.registrationNumber || 'Vehicle'} size="sm" />
                <Text style={styles.daySub} numberOfLines={1}>
                  {r.customerComplaint || r.workPerformed || 'Service'}
                  {typeof r.odometerKm === 'number' ? ` · ${r.odometerKm.toLocaleString('en-IN')} km` : ''}
                </Text>
              </View>
              <View style={styles.dayRowRight}>
                <Text style={styles.dayTotal}>{formatNPR(r.totalCost)}</Text>
                <View
                  style={[
                    styles.payChip,
                    due > 0
                      ? r.amountPaid > 0
                        ? styles.payChipAmber
                        : styles.payChipRed
                      : styles.payChipGreen,
                  ]}
                >
                  <Text
                    style={[
                      styles.payChipText,
                      due > 0
                        ? r.amountPaid > 0
                          ? styles.payChipAmberText
                          : styles.payChipRedText
                        : styles.payChipGreenText,
                    ]}
                  >
                    {due > 0 ? `${formatNPR(due)} due` : 'Paid'}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { backgroundColor: theme.colors.background },
  content: { padding: theme.spacing.md, paddingBottom: theme.spacing.xl },

  calendarCard: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.md,
    ...theme.shadow,
  },
  cardHint: {
    fontSize: theme.fontSize.sm,
    color: theme.colors.textMuted,
    textAlign: 'center',
    marginBottom: theme.spacing.md,
  },
  weekdayRow: { flexDirection: 'row', marginBottom: theme.spacing.xs },
  weekday: { flex: 1, textAlign: 'center', fontSize: theme.fontSize.sm, color: theme.colors.textMuted, fontWeight: '700' },
  weekRow: { flexDirection: 'row', marginVertical: theme.spacing.xs },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  circleFilled: { borderWidth: 1, borderColor: theme.colors.border },
  circleEmpty: { borderWidth: 1, borderColor: theme.colors.border, backgroundColor: theme.colors.surface },
  circleToday: { borderWidth: 2, borderColor: theme.colors.primary },
  circleSelected: { borderWidth: 3, borderColor: theme.colors.primaryDark },
  dayNumber: { fontSize: theme.fontSize.sm, fontWeight: '700' },
  dayNumberToday: { color: theme.colors.primary },
  dayNumberSelected: { color: theme.colors.primaryDark, fontWeight: '800' },
  legendRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: theme.spacing.sm, marginTop: theme.spacing.md },
  legendBar: { width: 120, height: 12, borderRadius: 6, borderWidth: 1, borderColor: theme.colors.border },
  legendLabel: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, fontWeight: '600' },

  sectionTitle: { fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text, marginTop: theme.spacing.sm, marginBottom: theme.spacing.sm },

  viewSwitch: {
    flexDirection: 'row',
    backgroundColor: theme.colors.border,
    borderRadius: 999,
    padding: 3,
    marginBottom: theme.spacing.md,
  },
  viewSegment: { flex: 1, paddingVertical: theme.spacing.sm, alignItems: 'center', borderRadius: 999 },
  viewSegmentActive: { backgroundColor: theme.colors.surface },
  viewText: { fontSize: theme.fontSize.sm, fontWeight: '800', color: theme.colors.textMuted },
  viewTextActive: { color: theme.colors.primary },

  summaryRow: { flexDirection: 'row', gap: theme.spacing.sm, marginBottom: theme.spacing.sm },

  rangeNav: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    marginBottom: theme.spacing.md,
  },
  rangeTitle: { flex: 1, fontSize: theme.fontSize.lg, fontWeight: '800', color: theme.colors.text, textAlign: 'center' },
  navButton: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 999,
    ...theme.shadow,
  },
  navButtonText: { fontSize: 22, fontWeight: '800', color: theme.colors.primaryDark, marginTop: -3 },

  dayRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginBottom: theme.spacing.sm,
    gap: theme.spacing.sm,
    ...theme.shadow,
  },
  dayRowText: { flex: 1 },
  dayPlate: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.primaryDark },
  daySub: { fontSize: theme.fontSize.sm, color: theme.colors.textMuted, marginTop: 2 },
  dayRowRight: { alignItems: 'flex-end', gap: 4 },
  dayTotal: { fontSize: theme.fontSize.md, fontWeight: '800', color: theme.colors.text },
  payChip: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 2 },
  payChipGreen: { backgroundColor: theme.colors.successSoft },
  payChipAmber: { backgroundColor: theme.colors.warningSoft },
  payChipRed: { backgroundColor: theme.colors.errorBackground },
  payChipText: { fontSize: 11, fontWeight: '800' },
  payChipGreenText: { color: theme.colors.success },
  payChipAmberText: { color: theme.colors.warning },
  payChipRedText: { color: theme.colors.error },
  pressed: { opacity: 0.85 },

  emptyCard: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius,
    borderWidth: 1,
    borderColor: theme.colors.border,
    ...theme.shadow,
  },
});
