import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import { useTheme } from '../../theme';

export interface ProgressChartPoint {
  day: string;
  label: string;
  value: number;
}

interface ProgressChartProps {
  points: ReadonlyArray<ProgressChartPoint>;
  secondaryPoints?: ReadonlyArray<ProgressChartPoint>;
  unit: string;
  goalValue?: number | null;
  goalLabel?: string;
  countLabel?: string;
  emptyMessage: string;
  accessibilityLabel: string;
  height?: number;
}

function formatAxisNumber(val: number): string {
  if (Math.abs(val) >= 1000) {
    return Math.round(val).toLocaleString();
  }
  return Number.isInteger(val) ? String(val) : (Math.round(val * 10) / 10).toFixed(1);
}

/** Crisp SVG trend chart with labelled axes, units, optional dashed goal line, and explicit empty state. */
export const ProgressChart: React.FC<ProgressChartProps> = ({
  points,
  secondaryPoints,
  unit,
  goalValue = null,
  goalLabel,
  countLabel,
  emptyMessage,
  accessibilityLabel,
  height = 148,
}) => {
  const { colors, typography, radius } = useTheme();

  if (!points || points.length === 0) {
    return (
      <View
        accessibilityLabel={accessibilityLabel}
        style={[
          styles.emptyBox,
          {
            backgroundColor: colors.surfaceContainer,
            borderColor: colors.outlineVariant,
            borderRadius: radius.md,
          },
        ]}
      >
        <Text style={[typography.bodySm, { color: colors.textSecondary }]}>{emptyMessage}</Text>
      </View>
    );
  }

  // Max/Min strictly reflect logged points (never the goal line!)
  const loggedOnlyValues = points.map((p) => p.value);
  const loggedMin = Math.min(...loggedOnlyValues);
  const loggedMax = Math.max(...loggedOnlyValues);

  const allValues = [
    ...loggedOnlyValues,
    ...(secondaryPoints ?? []).map((p) => p.value),
    ...(goalValue !== null && Number.isFinite(goalValue) ? [goalValue] : []),
  ];
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const pad = Math.max((rawMax - rawMin) * 0.12, 0.5);
  const minVal = rawMin - pad;
  const maxVal = rawMax + pad;
  const span = Math.max(maxVal - minVal, 1);

  const w = 320;
  const h = 112;
  const plotLeft = 10;
  const plotRight = w - 10;
  const plotTop = 10;
  const plotBottom = h - 14;

  const toCoords = (list: ReadonlyArray<ProgressChartPoint>) =>
    list.map((p, idx) => {
      const x =
        list.length === 1
          ? (plotLeft + plotRight) / 2
          : plotLeft + (idx / (list.length - 1)) * (plotRight - plotLeft);
      const y = plotBottom - ((p.value - minVal) / span) * (plotBottom - plotTop);
      return { x, y };
    });

  const primaryCoords = toCoords(points);
  const primaryPath = primaryCoords
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');

  const secCoords =
    secondaryPoints && secondaryPoints.length > 0 ? toCoords(secondaryPoints) : null;
  const secPath = secCoords
    ? secCoords
        .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
        .join(' ')
    : null;

  const goalY =
    goalValue !== null && Number.isFinite(goalValue)
      ? plotBottom - ((goalValue - minVal) / span) * (plotBottom - plotTop)
      : null;

  const startLabel = points[0]?.label ?? '';
  const endLabel = points[points.length - 1]?.label ?? '';

  return (
    <View style={styles.wrap} accessibilityLabel={accessibilityLabel}>
      <View style={styles.yHeader}>
        <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
          Max: {formatAxisNumber(loggedMax)} {unit}
        </Text>
        {goalValue !== null && Number.isFinite(goalValue) && (
          <Text style={[typography.labelSm, styles.tabular, { color: colors.primary }]}>
            {goalLabel ?? `Goal: ${formatAxisNumber(goalValue)} ${unit}`}
          </Text>
        )}
        <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
          Min: {formatAxisNumber(loggedMin)} {unit}
        </Text>
      </View>

      <Svg width="100%" height={height} viewBox={`0 0 ${w} ${h}`}>
        <Line
          x1={plotLeft}
          y1={plotTop}
          x2={plotRight}
          y2={plotTop}
          stroke={colors.outlineVariant}
          strokeWidth={1}
        />
        <Line
          x1={plotLeft}
          y1={plotBottom}
          x2={plotRight}
          y2={plotBottom}
          stroke={colors.outlineVariant}
          strokeWidth={1}
        />
        {goalY !== null && (
          <Line
            x1={plotLeft}
            y1={goalY}
            x2={plotRight}
            y2={goalY}
            stroke={colors.primary}
            strokeWidth={1.5}
            strokeDasharray="4,4"
          />
        )}
        {secPath ? (
          <>
            {primaryCoords.map((pt, i) => (
              <Circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r={2.8}
                fill={colors.outline}
                fillOpacity={0.75}
              />
            ))}
            <Path d={secPath} stroke={colors.primary} strokeWidth={2.5} fill="none" />
          </>
        ) : (
          <>
            {primaryCoords.length > 1 && (
              <Path d={primaryPath} stroke={colors.primary} strokeWidth={2.5} fill="none" />
            )}
            {primaryCoords.map((pt, i) => (
              <Circle key={i} cx={pt.x} cy={pt.y} r={3.5} fill={colors.primary} />
            ))}
          </>
        )}
      </Svg>

      <View style={styles.xAxisRow}>
        <Text style={[typography.labelSm, { color: colors.outline }]}>{startLabel}</Text>
        <Text style={[typography.labelSm, { color: colors.outline }]}>
          {countLabel ?? `${points.length} pt${points.length === 1 ? '' : 's'} (${unit})`}
        </Text>
        <Text style={[typography.labelSm, { color: colors.outline }]}>{endLabel}</Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrap: { gap: 4 },
  emptyBox: { padding: 14, borderWidth: 1 },
  yHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 8,
  },
  xAxisRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
