import React from 'react';
import { PixelRatio, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';
import { useTheme } from '../../theme';

export interface CalorieArcGaugeProps {
  eaten: number;
  planned: number | null;
  sensitiveMode?: boolean;
  allowsCalorieTargets?: boolean;
}

/**
 * Centered 270° Sapphire Calorie Arc Gauge.
 * When allowsCalorieTargets is false (blocked safety state), displays ZERO calorie or weight targets.
 */
export const CalorieArcGauge: React.FC<CalorieArcGaugeProps> = ({
  eaten,
  planned,
  sensitiveMode = false,
  allowsCalorieTargets = true,
}) => {
  const { colors, typography } = useTheme();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const stackSideStats = fontScale >= 1.6 && width < 480;
  const gaugeSize = width < 385 && !stackSideStats ? 150 : 176;
  const hideNumbers = sensitiveMode || !allowsCalorieTargets || planned === null;

  const safePlanned = Math.max(planned ?? 1, 1);
  const ratio = hideNumbers ? 0.5 : Math.min(Math.max(eaten / safePlanned, 0), 1);
  const left = planned !== null ? Math.max(0, planned - eaten) : 0;

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const arcLength = circumference * 0.75;
  const activeLength = arcLength * ratio;

  const angleDeg = 135 + 270 * ratio;
  const angleRad = (angleDeg * Math.PI) / 180;
  const tipX = 80 + radius * Math.cos(angleRad);
  const tipY = 80 + radius * Math.sin(angleRad);

  const plannedStat = (
    <View style={styles.sideStat}>
      <Text style={[typography.titleLg, styles.tabular, { color: colors.textPrimary }]}>
        {hideNumbers ? '—' : planned!.toLocaleString()}
      </Text>
      <Text style={[typography.labelMd, { color: colors.outline, marginTop: 2 }]}>
        {hideNumbers ? 'Wellness' : 'Planned'}
      </Text>
    </View>
  );

  const leftStat = (
    <View style={styles.sideStat}>
      <Text style={[typography.titleLg, styles.tabular, { color: colors.primary }]}>
        {hideNumbers ? '—' : left.toLocaleString()}
      </Text>
      <Text style={[typography.labelMd, { color: colors.outline, marginTop: 2 }]}>
        {hideNumbers ? 'Balanced' : 'Left'}
      </Text>
    </View>
  );

  const gaugeCircle = (
    <View style={[styles.gaugeWrapper, { width: gaugeSize, height: gaugeSize }]}>
      <Svg width={gaugeSize} height={gaugeSize} viewBox="0 0 160 160">
        <Defs>
          <LinearGradient id="sapphireArcGrad" x1="0%" y1="100%" x2="100%" y2="0%">
            <Stop offset="0%" stopColor={colors.sapphireCobalt} />
            <Stop offset="45%" stopColor={colors.sapphireElectric} />
            <Stop offset="80%" stopColor={colors.sapphireAzure} />
            <Stop offset="100%" stopColor={colors.sapphireIce} />
          </LinearGradient>
        </Defs>

        <Circle
          cx={80}
          cy={80}
          r={radius}
          fill="none"
          stroke={colors.surfaceHigh}
          strokeWidth={11}
          strokeLinecap="round"
          strokeDasharray={`${arcLength} ${circumference}`}
          transform="rotate(135 80 80)"
        />

        <Circle
          cx={80}
          cy={80}
          r={radius}
          fill="none"
          stroke="url(#sapphireArcGrad)"
          strokeWidth={11}
          strokeLinecap="round"
          strokeDasharray={`${activeLength} ${circumference}`}
          transform="rotate(135 80 80)"
        />

        {!hideNumbers && ratio > 0.03 && (
          <Circle cx={tipX} cy={tipY} r={5} fill={colors.sapphireIce} />
        )}
      </Svg>

      <View style={styles.centerText}>
        <Text
          maxFontSizeMultiplier={1.45}
          style={[
            typography.displayLg,
            styles.tabular,
            { color: colors.textPrimary, fontSize: gaugeSize < 165 ? 26 : 32, textAlign: 'center' },
          ]}
        >
          {hideNumbers ? 'Habit Focus' : eaten.toLocaleString()}
        </Text>
        <Text
          maxFontSizeMultiplier={1.35}
          style={[
            typography.labelMd,
            { color: colors.textSecondary, marginTop: 2, textAlign: 'center' },
          ]}
        >
          {!allowsCalorieTargets
            ? 'Safe Activity Mode'
            : hideNumbers
              ? 'Sensitive Mode'
              : 'Kcal eaten'}
        </Text>
      </View>
    </View>
  );

  if (stackSideStats) {
    return (
      <View testID="calorie-arc-stacked" style={styles.stackedWrap}>
        {gaugeCircle}
        <View style={styles.stackedStatsRow}>
          {plannedStat}
          {leftStat}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.row}>
      {plannedStat}
      {gaugeCircle}
      {leftStat}
    </View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 4,
  },
  stackedWrap: {
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  stackedStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    width: '100%',
    gap: 12,
  },
  sideStat: {
    flex: 1,
    minWidth: 64,
    alignItems: 'center',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
  gaugeWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  centerText: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 4,
    paddingHorizontal: 14,
  },
});
