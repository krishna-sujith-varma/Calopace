import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity } from 'react-native';
import { useTheme } from '../../theme';

export interface DayAdherence {
  dayName: string;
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
  const { colors, spacing, typography, radius } = useTheme();

  return (
    <View style={[styles.container, { paddingVertical: spacing.xs }]}>
      {days.map((item, index) => {
        if (item.isToday) {
          return (
            <TouchableOpacity
              key={`${item.dayName}-${index}`}
              activeOpacity={0.8}
              onPress={() => onSelectDay?.(item)}
              style={[
                styles.activeCapsule,
                {
                  borderRadius: radius.pill,
                  backgroundColor: colors.overlayPill,
                  borderColor: colors.glassBorderHighlight,
                  shadowColor: colors.sapphireElectric,
                },
              ]}
            >
              <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}>
                {item.dayName}
              </Text>
              <View style={[styles.activeDateCircle, { backgroundColor: colors.primary }]}>
                <Text
                  style={[
                    typography.labelSm,
                    styles.tabular,
                    { color: colors.onPrimary, fontWeight: '800' },
                  ]}
                >
                  {item.dateNumber}
                </Text>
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
            <Text style={[typography.labelSm, { color: colors.outline }]}>{item.dayName}</Text>
            <View
              style={[
                styles.circle,
                {
                  backgroundColor: colors.glassTranslucent,
                  borderColor: item.isCompleted ? colors.primary : colors.glassBorder,
                },
              ]}
            >
              <Text
                style={[
                  typography.labelSm,
                  styles.tabular,
                  { color: item.isCompleted ? colors.textPrimary : colors.textSecondary },
                ]}
              >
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
  },
  dayColumn: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingHorizontal: 4,
  },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  activeCapsule: {
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 5,
    borderWidth: 1,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  activeDateCircle: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
