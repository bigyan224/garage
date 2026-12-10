import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import MonthSelector from './MonthSelector';
import { theme } from '../theme';
import {
  bsDateLabel,
  bsToAd,
  daysInBsMonth,
  todayBs,
} from '../utils/nepaliDate';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MIN_YEAR = 2000;
const MAX_YEAR = 2090;

// Nepali (BS) calendar date picker: field shows the BS date, tapping opens
// an inline BS month grid (‹ › month switch, weekday header, day circles).
export default function BsDatePicker({ value, onChange }) {
  const [open, setOpen] = useState(false);
  const [viewMonth, setViewMonth] = useState({ year: value.year, month: value.month });

  const today = todayBs();
  const daysInMonth = daysInBsMonth(viewMonth.year, viewMonth.month);
  const firstWeekday = bsToAd(viewMonth.year, viewMonth.month, 1).getUTCDay();

  function openPicker() {
    setViewMonth({ year: value.year, month: value.month });
    setOpen((v) => !v);
  }

  function handleMonthChange(next) {
    if (next.year < MIN_YEAR || next.year > MAX_YEAR) return;
    setViewMonth(next);
  }

  function pickDay(day) {
    onChange({ year: viewMonth.year, month: viewMonth.month, day });
    setOpen(false);
  }

  const cells = [];
  for (let i = 0; i < firstWeekday; i += 1) cells.push(null);
  for (let d = 1; d <= daysInMonth; d += 1) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <View style={styles.wrap}>
      <Pressable
        onPress={openPicker}
        style={({ pressed }) => [styles.field, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Date: ${bsDateLabel(value)}. Change date`}
      >
        <Ionicons name="calendar-outline" size={20} color={theme.colors.primary} />
        <Text style={styles.fieldText}>{bsDateLabel(value)}</Text>
        <Ionicons name={open ? 'chevron-up-outline' : 'chevron-down-outline'} size={20} color={theme.colors.textMuted} />
      </Pressable>

      {open && (
        <View style={styles.panel}>
          <MonthSelector bsMonth={viewMonth} onChange={handleMonthChange} />
          <View style={styles.weekdayRow}>
            {WEEKDAYS.map((w) => (
              <Text key={w} style={styles.weekday}>
                {w}
              </Text>
            ))}
          </View>
          {[0, 1, 2, 3, 4, 5].map((row) => {
            const slice = cells.slice(row * 7, row * 7 + 7);
            if (!slice.length) return null;
            return (
              <View key={row} style={styles.weekRow}>
                {slice.map((day, idx) => {
                  if (day == null) return <View key={`b-${row}-${idx}`} style={styles.cell} />;
                  const isSelected =
                    value.year === viewMonth.year &&
                    value.month === viewMonth.month &&
                    value.day === day;
                  const isToday =
                    today.year === viewMonth.year && today.month === viewMonth.month && today.day === day;
                  return (
                    <Pressable
                      key={`d-${day}`}
                      style={styles.cell}
                      onPress={() => pickDay(day)}
                      accessibilityRole="button"
                      accessibilityLabel={bsDateLabel({ year: viewMonth.year, month: viewMonth.month, day })}
                      accessibilityState={{ selected: isSelected }}
                    >
                      <View
                        style={[
                          styles.circle,
                          isSelected && styles.circleSelected,
                          !isSelected && isToday && styles.circleToday,
                        ]}
                      >
                        <Text
                          style={[
                            styles.dayNumber,
                            isSelected && styles.dayNumberSelected,
                            !isSelected && isToday && styles.dayNumberToday,
                          ]}
                        >
                          {day}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: theme.spacing.md },
  field: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm,
    minHeight: 54,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    backgroundColor: theme.colors.surface,
    paddingHorizontal: theme.spacing.md,
  },
  fieldText: { flex: 1, fontSize: theme.fontSize.lg, fontWeight: '700', color: theme.colors.text },
  pressed: { opacity: 0.85 },

  panel: {
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: theme.radius,
    padding: theme.spacing.md,
    marginTop: theme.spacing.sm,
    ...theme.shadow,
  },
  weekdayRow: { flexDirection: 'row', marginBottom: theme.spacing.xs },
  weekday: { flex: 1, textAlign: 'center', fontSize: theme.fontSize.sm, color: theme.colors.textMuted, fontWeight: '700' },
  weekRow: { flexDirection: 'row', marginVertical: theme.spacing.xs },
  cell: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  circleSelected: { backgroundColor: theme.colors.primary },
  circleToday: { borderWidth: 2, borderColor: theme.colors.primary },
  dayNumber: { fontSize: theme.fontSize.sm, fontWeight: '700', color: theme.colors.text },
  dayNumberSelected: { color: '#FFFFFF' },
  dayNumberToday: { color: theme.colors.primary },
});
