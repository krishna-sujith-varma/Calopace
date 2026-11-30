import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { colors, typography } from '../../theme/tokens';

export interface CalorieArcGaugeProps {
  eaten: number;
  planned: number;
  sensitiveMode?: boolean;
}

/**
 * Stitch Screen 01/02 Centered 270° Sapphire Calorie Arc Gauge
 * Flanked by Planned (left) and Left (right).
 */
export const CalorieArcGauge: React.FC<CalorieArcGaugeProps> = ({
  eaten,
  planned,
  sensitiveMode = false,
}) => {
  const safePlanned = Math.max(planned, 1);
  const ratio = Math.min(Math.max(eaten / safePlanned, 0), 1);
  const left = Math.max(0, planned - eaten);

  // 270° arc geometry matching Stitch (r=64 in 160x160 viewBox)
  const radius = 64;
  const circumference = 2 * Math.PI * radius; // ~402.1
  const arcLength = circumference * 0.75; // 270° = 301.6
  const activeLength = arcLength * ratio;

  // Tip dot coordinates along 270° arc starting at 135°
  const angleDeg = 135 + 270 * ratio;
  const angleRad = (angleDeg * Math.PI) / 180;
  const tipX = 80 + radius * Math.cos(angleRad);
  const tipY = 80 + radius * Math.sin(angleRad);

  return (
    <View style={styles.row}>
      {/* Left Metric: Planned */}
      <View style={styles.sideStat}>
        <Text style={styles.sideValue}>{sensitiveMode ? '•••' : planned.toLocaleString()}</Text>
        <Text style={styles.sideLabel}>Planned</Text>
      </View>

      {/* Center 270° Arc */}
      <View style={styles.gaugeWrapper}>
        <Svg width={176} height={176} viewBox="0 0 160 160">
          <Defs>
            <LinearGradient id="sapphireArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
              <Stop offset="0%" stopColor={colors.dark.sapphireCobalt} />
              <Stop offset="45%" stopColor={colors.dark.sapphireElectric} />
              <Stop offset="80%" stopColor={colors.dark.sapphireAzure} />
              <Stop offset="100%" stopColor={colors.dark.sapphireIce} />
            </LinearGradient>
          </Defs>

          {/* Background 270° Track */}
          <Circle
            cx={80}
            cy={80}
            r={radius}
            fill="none"
            stroke={colors.dark.surfaceContainer}
            strokeWidth={11}
            strokeLinecap="round"
            strokeDasharray={`${arcLength} ${circumference}`}
            transform="rotate(135 80 80)"
          />

          {/* Active Sapphire Progress Arc */}
          <Circle
            cx={80}
            cy={80}
            r={radius}
            fill="none"
            stroke="url(#sapphireArcGrad)"
            strokeWidth={11}
            strokeLinecap="round"
            strokeDasharray={`${sensitiveMode ? arcLength * 0.65 : activeLength} ${circumference}`}
            transform="rotate(135 80 80)"
          />

          {/* Luminous Ice Tip Dot */}
          {!sensitiveMode && ratio > 0.03 && (
            <Circle cx={tipX} cy={tipY} r={5} fill={colors.dark.sapphireIce} />
          )}
        </Svg>

        <View style={styles.centerText}>
          <Text style={styles.eatenValue}>
            {sensitiveMode ? 'On Track' : eaten.toLocaleString()}
          </Text>
          <Text style={styles.eatenLabel}>{sensitiveMode ? 'Habit Mode' : 'Kcal eaten'}</Text>
        </View>
      </View>

      {/* Right Metric: Left */}
      <View style={styles.sideStat}>
        <Text style={[styles.sideValue, { color: colors.dark.sapphireIce }]}>
          {sensitiveMode ? '•••' : left.toLocaleString()}
        </Text>
        <Text style={styles.sideLabel}>Left</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  sideStat: {
    width: 76,
    alignItems: 'center',
  },
  sideValue: {
    ...typography.titleLg,
    color: colors.dark.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  sideLabel: {
    ...typography.labelMd,
    color: colors.dark.outline,
    marginTop: 2,
  },
  gaugeWrapper: {
    width: 176,
    height: 176,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerText: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
  },
  eatenValue: {
    ...typography.displayLg,
    color: colors.dark.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  eatenLabel: {
    ...typography.labelMd,
    color: colors.dark.textSecondary,
    marginTop: 2,
  },
});
