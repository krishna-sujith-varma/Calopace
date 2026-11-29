import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';

export interface DayAdherence {
  dayName: string; // 'Mon', 'Tue', etc.
  dateNumber: number;
  isCompleted: boolean;
  isToday: boolean;
}

export interface WeekAdherenceStripProps {
  days?: DayAdherence[];
  onSelectDay?: (day: DayAdherence) => void;
}

const DEFAULT_DAYS: DayAdherence[] = [
  { dayName: 'Mon', dateNumber: 23, isCompleted: true, isToday: false },
  { dayName: 'Tue', dateNumber: 24, isCompleted: true, isToday: false },
  { dayName: 'Wed', dateNumber: 25, isCompleted: true, isToday: false },
  { dayName: 'Thu', dateNumber: 26, isCompleted: true, isToday: false },
  { dayName: 'Fri', dateNumber: 27, isCompleted: false, isToday: false },
  { dayName: 'Sat', dateNumber: 28, isCompleted: true, isToday: false },
  { dayName: 'Sun', dateNumber: 29, isCompleted: false, isToday: true },
];

export const WeekAdherenceStrip: React.FC<WeekAdherenceStripProps> = ({
  days = DEFAULT_DAYS,
  onSelectDay,
}) => {
  return (
    <View style={styles.container}>
      {days.map((item, index) => {
        return (
          <TouchableOpacity
            key={`${item.dayName}-${index}`}
            activeOpacity={0.7}
            onPress={() => onSelectDay?.(item)}
            style={styles.dayColumn}
          >
            <Text style={[styles.dayName, item.isToday && styles.dayNameToday]}>
              {item.dayName}
            </Text>

            <View
              style={[
                styles.circle,
                item.isCompleted && styles.completedCircle,
                item.isToday && !item.isCompleted && styles.todayCircle,
                !item.isCompleted && !item.isToday && styles.inactiveCircle,
              ]}
            >
              {item.isCompleted ? (
                <Text style={styles.checkText}>✓</Text>
              ) : (
                <Text style={[styles.dateText, item.isToday && styles.todayDateText]}>
                  {item.dateNumber}
                </Text>
              )}
            </View>
          </TouchableOpacity>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  dayColumn: {
    alignItems: 'center',
    gap: spacing.xs,
  },
  dayName: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
  },
  dayNameToday: {
    color: colors.dark.textPrimary,
    fontWeight: '700',
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  completedCircle: {
    backgroundColor: colors.dark.primaryContainer,
  },
  todayCircle: {
    borderWidth: 2,
    borderColor: colors.dark.primaryContainer,
    backgroundColor: 'rgba(37, 99, 235, 0.15)',
  },
  inactiveCircle: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  checkText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '800',
  },
  dateText: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
  },
  todayDateText: {
    color: colors.dark.textPrimary,
    fontWeight: '800',
  },
});
