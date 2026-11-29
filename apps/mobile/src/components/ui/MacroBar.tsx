import React from 'react';
import { StyleSheet, View, Text, StyleProp, ViewStyle } from 'react-native';
import { colors, spacing, typography } from '../../theme/tokens';

export interface MacroBarProps {
  label: string;
  currentGrams: number;
  targetGrams: number;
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
  const percentage = Math.min(Math.round((currentGrams / (targetGrams || 1)) * 100), 100);

  return (
    <View style={[styles.container, style]}>
      <View style={styles.header}>
        <Text style={styles.label}>{label}</Text>
        <Text style={styles.values}>
          <Text style={styles.current}>{Math.round(currentGrams)}g</Text>
          <Text style={styles.target}> / {Math.round(targetGrams)}g</Text>
        </Text>
      </View>
      <View style={styles.track}>
        <View style={[styles.fill, { width: `${percentage}%`, backgroundColor: color }]} />
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    gap: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  label: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
  },
  values: {
    ...typography.labelSm,
  },
  current: {
    fontWeight: '700',
    color: colors.dark.textPrimary,
  },
  target: {
    color: colors.dark.textMuted,
  },
  track: {
    height: 7,
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
    borderRadius: 9999,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 9999,
  },
});
