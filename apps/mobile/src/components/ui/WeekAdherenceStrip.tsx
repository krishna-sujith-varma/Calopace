import React from 'react';
import { StyleSheet, View, Text, TouchableOpacity, Platform } from 'react-native';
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

function buildCurrentWeekDays(): DayAdherence[] {
  const today = new Date();
  const labels = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
  const result: DayAdherence[] = [];
  for (let offset = -6; offset <= 0; offset += 1) {
    const d = new Date(today);
    d.setDate(today.getDate() + offset);
    result.push({
      dayName: labels[d.getDay()] ?? 'D',
      dateNumber: d.getDate(),
      isCompleted: false,
      isToday: offset === 0,
    });
  }
  return result;
}

export const WeekAdherenceStrip: React.FC<WeekAdherenceStripProps> = ({ days, onSelectDay }) => {
  const { colors, spacing, typography, radius } = useTheme();
  const displayDays = React.useMemo(() => days ?? buildCurrentWeekDays(), [days]);

  return (
    <View style={[styles.container, { paddingVertical: spacing.xs }]}>
      {displayDays.map((item, index) => {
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
    elevation: Platform.OS === 'android' ? 0 : 4,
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
