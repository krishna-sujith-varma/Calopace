import React, { useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Calendar, ChevronLeft, ChevronRight, X } from 'lucide-react-native';
import { useTheme } from '../../theme';
import { useTodayStore } from '../../stores/todayStore';
import { useAuthStore } from '../../stores/authStore';
import { getLocalDayString, shiftDayString } from '../../lib/syncTypes';
import { loadAllUserActivityFromLocalDb } from '../../lib/syncEngine';

const SHORT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

export function parseLocalYmdNoon(ymd: string): Date {
  const [y, m, d] = ymd.split('-').map((n) => Number.parseInt(n, 10));
  return new Date(y || 2026, (m || 1) - 1, d || 1, 12, 0, 0);
}

export function formatFriendlyDayBanner(ymd: string): string {
  const dt = parseLocalYmdNoon(ymd);
  return `${SHORT_WEEKDAYS[dt.getDay()]} ${dt.getDate()} ${SHORT_MONTHS[dt.getMonth()]}`;
}

export const DayHistoryStrip: React.FC = React.memo(function DayHistoryStrip() {
  const { colors, radius, typography } = useTheme();
  const user = useAuthStore((s) => s.user);
  const selectedDateKey = useTodayStore((s) => s.selectedDateKey);
  const setSelectedDateKey = useTodayStore((s) => s.setSelectedDateKey);
  const loggedDateKeys = useTodayStore((s) => s.loggedDateKeys);

  const todayKey = getLocalDayString();
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [monthCursor, setMonthCursor] = useState(() => parseLocalYmdNoon(selectedDateKey));

  const loggedSet = useMemo(() => new Set(loggedDateKeys), [loggedDateKeys]);

  const stripDays = useMemo(() => {
    const anchor = selectedDateKey <= todayKey ? todayKey : selectedDateKey;
    const isNearToday = shiftDayString(todayKey, -6) <= selectedDateKey;
    const endKey = isNearToday ? anchor : shiftDayString(selectedDateKey, 3);
    return Array.from({ length: 7 }, (_, i) => shiftDayString(endKey, i - 6));
  }, [selectedDateKey, todayKey]);

  const selectDate = (ymd: string) => {
    setSelectedDateKey(ymd);
    if (user?.id) {
      void loadAllUserActivityFromLocalDb(user.id, ymd);
    }
  };

  const monthGrid = useMemo(() => {
    const year = monthCursor.getFullYear();
    const month = monthCursor.getMonth();
    const firstDay = new Date(year, month, 1, 12, 0, 0);
    const startPad = firstDay.getDay();
    const daysInMonth = new Date(year, month + 1, 0, 12, 0, 0).getDate();
    const cells: Array<string | null> = [];
    for (let i = 0; i < startPad; i += 1) cells.push(null);
    for (let d = 1; d <= daysInMonth; d += 1) {
      const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push(ymd);
    }
    return cells;
  }, [monthCursor]);

  const isViewingPast = selectedDateKey !== todayKey;

  return (
    <View style={styles.wrap}>
      <View style={styles.stripRow}>
        {stripDays.map((ymd) => {
          const dt = parseLocalYmdNoon(ymd);
          const active = ymd === selectedDateKey;
          const isToday = ymd === todayKey;
          const hasLog = loggedSet.has(ymd);
          return (
            <TouchableOpacity
              key={ymd}
              onPress={() => selectDate(ymd)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`View logs for ${isToday ? 'Today, ' : ''}${formatFriendlyDayBanner(ymd)}`}
              style={[
                styles.dayChip,
                {
                  borderRadius: radius.md,
                  borderWidth: isToday && !active ? 2 : 1,
                  borderColor: active || isToday ? colors.primary : colors.outlineVariant,
                  backgroundColor: active ? colors.primary : colors.surfaceContainer,
                },
              ]}
            >
              <Text
                numberOfLines={1}
                style={[styles.dayWeek, { color: active ? colors.onPrimary : colors.outline }]}
              >
                {SHORT_WEEKDAYS[dt.getDay()]!.slice(0, 2)}
              </Text>
              <Text
                numberOfLines={1}
                style={[styles.dayNum, { color: active ? colors.onPrimary : colors.textPrimary }]}
              >
                {dt.getDate()}
              </Text>
              <View
                style={[
                  styles.dot,
                  {
                    backgroundColor: hasLog
                      ? active
                        ? colors.onPrimary
                        : colors.primary
                      : 'transparent',
                  },
                ]}
              />
            </TouchableOpacity>
          );
        })}

        <TouchableOpacity
          onPress={() => {
            setMonthCursor(parseLocalYmdNoon(selectedDateKey));
            setCalendarOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Open calendar to jump to any date"
          style={[
            styles.calendarBtn,
            {
              borderRadius: radius.md,
              borderColor: colors.outlineVariant,
              backgroundColor: colors.surfaceContainer,
            },
          ]}
        >
          <Calendar color={colors.primary} size={20} />
        </TouchableOpacity>
      </View>

      {isViewingPast && (
        <TouchableOpacity
          onPress={() => selectDate(todayKey)}
          accessibilityRole="button"
          accessibilityLabel={`Viewing ${formatFriendlyDayBanner(selectedDateKey)} - back to today`}
          style={[
            styles.banner,
            {
              backgroundColor: colors.overlayPill,
              borderColor: colors.primary,
              borderRadius: radius.md,
            },
          ]}
        >
          <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
            Viewing {formatFriendlyDayBanner(selectedDateKey)} - back to today
          </Text>
        </TouchableOpacity>
      )}

      {calendarOpen && (
        <Modal
          visible
          animationType="slide"
          transparent
          onRequestClose={() => setCalendarOpen(false)}
        >
          <SafeAreaView style={[styles.modalBackdrop, { backgroundColor: colors.modalBackdrop }]}>
            <View
              style={[
                styles.modalCard,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.glassBorderHighlight,
                  borderRadius: radius.xl,
                },
              ]}
            >
              <View style={styles.modalHeader}>
                <Text style={[typography.titleLg, { color: colors.textPrimary, flex: 1 }]}>
                  {SHORT_MONTHS[monthCursor.getMonth()]} {monthCursor.getFullYear()}
                </Text>
                <TouchableOpacity
                  onPress={() =>
                    setMonthCursor(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() - 1, 1, 12, 0, 0),
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Previous month"
                  style={styles.iconBtn48}
                >
                  <ChevronLeft color={colors.textPrimary} size={20} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() =>
                    setMonthCursor(
                      (prev) => new Date(prev.getFullYear(), prev.getMonth() + 1, 1, 12, 0, 0),
                    )
                  }
                  accessibilityRole="button"
                  accessibilityLabel="Next month"
                  style={styles.iconBtn48}
                >
                  <ChevronRight color={colors.textPrimary} size={20} />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setCalendarOpen(false)}
                  accessibilityRole="button"
                  accessibilityLabel="Close calendar"
                  style={styles.iconBtn48}
                >
                  <X color={colors.textPrimary} size={20} />
                </TouchableOpacity>
              </View>

              <View style={styles.grid}>
                {monthGrid.map((ymd, idx) => {
                  if (!ymd) return <View key={`pad-${idx}`} style={styles.gridCell} />;
                  const dayNum = Number.parseInt(ymd.slice(-2), 10);
                  const active = ymd === selectedDateKey;
                  const hasLog = loggedSet.has(ymd);
                  return (
                    <TouchableOpacity
                      key={ymd}
                      onPress={() => {
                        selectDate(ymd);
                        setCalendarOpen(false);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Jump to ${formatFriendlyDayBanner(ymd)}`}
                      style={[
                        styles.gridCell,
                        {
                          borderRadius: radius.md,
                          backgroundColor: active ? colors.primary : colors.surfaceContainer,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.labelMd,
                          { color: active ? colors.onPrimary : colors.textPrimary },
                        ]}
                      >
                        {dayNum}
                      </Text>
                      <View
                        style={[
                          styles.dot,
                          {
                            backgroundColor: hasLog
                              ? active
                                ? colors.onPrimary
                                : colors.primary
                              : 'transparent',
                          },
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </View>

              <TouchableOpacity
                onPress={() => {
                  selectDate(todayKey);
                  setCalendarOpen(false);
                }}
                accessibilityRole="button"
                accessibilityLabel="Jump to today"
                style={[
                  styles.todayBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                  Back to Today
                </Text>
              </TouchableOpacity>
            </View>
          </SafeAreaView>
        </Modal>
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  wrap: { gap: 8 },
  stripRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dayChip: {
    flex: 1,
    minHeight: 50,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    gap: 2,
  },
  dayWeek: { fontSize: 10, fontWeight: '600' },
  dayNum: { fontSize: 13, fontWeight: '700' },
  dot: { width: 5, height: 5, borderRadius: 3 },
  calendarBtn: {
    width: 48,
    minHeight: 50,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  banner: {
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    minHeight: 44,
    justifyContent: 'center',
  },
  modalBackdrop: { flex: 1, justifyContent: 'center', padding: 16 },
  modalCard: { borderWidth: 1, padding: 16, gap: 14 },
  modalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  iconBtn48: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  gridCell: {
    width: '12.5%',
    minHeight: 42,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  todayBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});
