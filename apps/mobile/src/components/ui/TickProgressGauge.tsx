import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Line } from 'react-native-svg';
import { colors, typography } from '../../theme/tokens';

export interface TickProgressGaugeProps {
  percent: number;
  label?: string;
}

/**
 * Stitch Screen 05 Radial Tick-Mark Workout Progress Gauge
 */
export const TickProgressGauge: React.FC<TickProgressGaugeProps> = ({
  percent,
  label = 'Progress',
}) => {
  const clamped = Math.min(Math.max(percent, 0), 100);
  const total = 32;
  const activeCount = Math.round((clamped / 100) * total);
  const startDeg = -210;
  const spanDeg = 240;

  const ticks = Array.from({ length: total }, (_, i) => {
    const angle = ((startDeg + (i / (total - 1)) * spanDeg) * Math.PI) / 180;
    const isActive = i < activeCount;
    const r1 = 56;
    const r2 = isActive ? 68 : 65;
    return {
      x1: 80 + r1 * Math.cos(angle),
      y1: 88 + r1 * Math.sin(angle),
      x2: 80 + r2 * Math.cos(angle),
      y2: 88 + r2 * Math.sin(angle),
      stroke: isActive
        ? i > total * 0.52
          ? colors.dark.sapphireIce
          : colors.dark.sapphireAzure
        : '#1E336E',
      strokeWidth: isActive ? 3.5 : 2.5,
    };
  });

  return (
    <View style={styles.container}>
      <Svg width={176} height={144} viewBox="0 0 160 160">
        {ticks.map((t, idx) => (
          <Line
            key={idx}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            stroke={t.stroke}
            strokeWidth={t.strokeWidth}
            strokeLinecap="round"
          />
        ))}
      </Svg>
      <View style={styles.centerOverlay}>
        <Text style={styles.percentText}>{Math.round(clamped)}%</Text>
        <Text style={styles.labelText}>{label}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    width: 176,
    height: 144,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 24,
  },
  percentText: {
    ...typography.displayLg,
    color: colors.dark.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  labelText: {
    ...typography.labelMd,
    color: colors.dark.sapphireIce,
  },
});
