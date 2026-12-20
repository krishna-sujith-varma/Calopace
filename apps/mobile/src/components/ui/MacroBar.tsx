import React from 'react';
import { StyleSheet, View, Text, StyleProp, ViewStyle } from 'react-native';
import { useTheme } from '../../theme';

export interface MacroBarProps {
  label: string;
  currentGrams: number;
  targetGrams: number | null;
  color: string;
  style?: StyleProp<ViewStyle>;
}

export const MacroBar: React.FC<MacroBarProps> = ({
  label,
  currentGrams,
  targetGrams,
  color,
  style,
}) => {
  const { colors, spacing, typography, radius } = useTheme();
  const percentage =
    targetGrams !== null && targetGrams > 0
      ? Math.min(Math.round((currentGrams / targetGrams) * 100), 100)
      : 0;

  return (
    <View style={[{ gap: spacing.xs }, style]}>
      <View style={styles.header}>
        <Text style={[typography.labelSm, { color: colors.textMuted }]}>{label}</Text>
        <Text style={[typography.labelSm, styles.tabular]}>
          <Text style={{ fontWeight: '700', color: colors.textPrimary }}>
            {Math.round(currentGrams)}g
          </Text>
          {targetGrams !== null ? (
            <Text style={{ color: colors.textMuted }}> / {Math.round(targetGrams)}g</Text>
          ) : null}
        </Text>
      </View>
      <View
        style={[styles.track, { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill }]}
      >
        <View
          style={[
            styles.fill,
            { width: `${percentage}%`, backgroundColor: color, borderRadius: radius.pill },
          ]}
        />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  track: {
    height: 7,
    width: '100%',
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
  },
});
