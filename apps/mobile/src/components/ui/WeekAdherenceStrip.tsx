import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';

export interface DayAdherence {
  dayName: string; // 'M', 'T', etc.
  dateNumber: number;
  isCompleted: boolean;
  isToday: boolean;
}

export interface WeekAdherenceStripProps {
  days?: DayAdherence[];
  onSelectDay?: (day: DayAdherence) => void;
}

const DEFAULT_DAYS: DayAdherence[] = [
  { dayName: 'M', dateNumber: 23, isCompleted: true, isToday: false },
  { dayName: 'T', dateNumber: 24, isCompleted: true, isToday: false },
  { dayName: 'W', dateNumber: 25, isCompleted: true, isToday: false },
  { dayName: 'T', dateNumber: 26, isCompleted: true, isToday: false },
  { dayName: 'F', dateNumber: 27, isCompleted: false, isToday: false },
  { dayName: 'S', dateNumber: 28, isCompleted: true, isToday: false },
  { dayName: 'S', dateNumber: 29, isCompleted: false, isToday: true },
];

export const WeekAdherenceStrip: React.FC<WeekAdherenceStripProps> = ({
  days = DEFAULT_DAYS,
  onSelectDay,
}) => {
  return (
    <View style={styles.container}>
      {days.map((item, index) => {
        if (item.isToday) {
          return (
            <TouchableOpacity
              key={`${item.dayName}-${index}`}
              activeOpacity={0.8}
              onPress={() => onSelectDay?.(item)}
              style={styles.activeCapsule}
            >
              <Text style={styles.activeDayName}>{item.dayName}</Text>
              <View style={styles.activeDateCircle}>
                <Text style={styles.activeDateText}>{item.dateNumber}</Text>
              </View>
            </TouchableOpacity>
          );
        }

        return (
          <TouchableOpacity
            key={`${item.dayName}-${index}`}
            activeOpacity={0.7}
            onPress={() => onSelectDay?.(item)}
            style={styles.dayColumn}
          >
            <Text style={styles.dayName}>{item.dayName}</Text>
            <View style={[styles.circle, item.isCompleted && styles.completedCircle]}>
              <Text style={[styles.dateText, item.isCompleted && styles.completedDateText]}>
                {item.dateNumber}
              </Text>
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
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  dayColumn: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  dayName: {
    ...typography.labelSm,
    color: colors.dark.outline,
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: 'rgba(20, 26, 41, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  completedCircle: {
    borderColor: 'rgba(55, 129, 252, 0.35)',
  },
  dateText: {
    ...typography.labelSm,
    color: colors.dark.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  completedDateText: {
    color: colors.dark.textPrimary,
  },
  activeCapsule: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 5,
    borderRadius: 9999,
    backgroundColor: 'rgba(55, 129, 252, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.45)',
    shadowColor: colors.dark.sapphireElectric,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.35,
    shadowRadius: 12,
    elevation: 4,
  },
  activeDayName: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontWeight: '700',
  },
  activeDateCircle: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    backgroundColor: colors.dark.sapphireIce,
    justifyContent: 'center',
    alignItems: 'center',
  },
  activeDateText: {
    ...typography.labelSm,
    color: colors.dark.surfaceContainer,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
