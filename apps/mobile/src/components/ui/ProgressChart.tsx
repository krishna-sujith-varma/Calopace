import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, Line, LinearGradient, Path, Stop } from 'react-native-svg';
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

function buildSmoothPath(coords: ReadonlyArray<{ x: number; y: number }>): string {
  if (coords.length === 0) return '';
  if (coords.length === 1) return `M${coords[0]!.x.toFixed(1)} ${coords[0]!.y.toFixed(1)}`;
  let d = `M${coords[0]!.x.toFixed(1)} ${coords[0]!.y.toFixed(1)}`;
  for (let i = 1; i < coords.length; i += 1) {
    const prev = coords[i - 1]!;
    const curr = coords[i]!;
    const midX = (prev.x + curr.x) / 2;
    d += ` C${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }
  return d;
}

/** Premium Stitch-style SVG spline chart with glowing gradient area fill, endpoint halo, labelled axes, and explicit empty state. */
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
  const gradId = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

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
  const primaryPath = buildSmoothPath(primaryCoords);
  const primaryAreaPath =
    primaryCoords.length > 1
      ? `${primaryPath} L${primaryCoords[primaryCoords.length - 1]!.x.toFixed(1)} ${plotBottom.toFixed(1)} L${primaryCoords[0]!.x.toFixed(1)} ${plotBottom.toFixed(1)} Z`
      : '';

  const secCoords =
    secondaryPoints && secondaryPoints.length > 0 ? toCoords(secondaryPoints) : null;
  const secPath = secCoords ? buildSmoothPath(secCoords) : null;
  const secAreaPath =
    secCoords && secCoords.length > 1
      ? `${secPath} L${secCoords[secCoords.length - 1]!.x.toFixed(1)} ${plotBottom.toFixed(1)} L${secCoords[0]!.x.toFixed(1)} ${plotBottom.toFixed(1)} Z`
      : '';
  const activeEndpoint =
    secCoords && secCoords.length > 0
      ? secCoords[secCoords.length - 1]!
      : primaryCoords[primaryCoords.length - 1]!;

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
        <Defs>
          <LinearGradient id={`area-${gradId}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={colors.sapphireElectric} stopOpacity="0.38" />
            <Stop offset="65%" stopColor={colors.sapphireAzure} stopOpacity="0.1" />
            <Stop offset="100%" stopColor={colors.sapphireDeep} stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Line
          x1={plotLeft}
          y1={plotTop}
          x2={plotRight}
          y2={plotTop}
          stroke={colors.outlineVariant}
          strokeOpacity={0.3}
          strokeWidth={1}
        />
        <Line
          x1={plotLeft}
          y1={(plotTop + plotBottom) / 2}
          x2={plotRight}
          y2={(plotTop + plotBottom) / 2}
          stroke={colors.outlineVariant}
          strokeOpacity={0.18}
          strokeWidth={1}
          strokeDasharray="3,5"
        />
        <Line
          x1={plotLeft}
          y1={plotBottom}
          x2={plotRight}
          y2={plotBottom}
          stroke={colors.outlineVariant}
          strokeOpacity={0.3}
          strokeWidth={1}
        />
        {goalY !== null && (
          <Line
            x1={plotLeft}
            y1={goalY}
            x2={plotRight}
            y2={goalY}
            stroke={colors.primary}
            strokeOpacity={0.75}
            strokeWidth={1.5}
            strokeDasharray="4,4"
          />
        )}
        {secPath ? (
          <>
            {secAreaPath ? <Path d={secAreaPath} fill={`url(#area-${gradId})`} /> : null}
            {primaryCoords.map((pt, i) => (
              <Circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r={2.8}
                fill={colors.outline}
                fillOpacity={0.65}
              />
            ))}
            <Path
              d={secPath}
              stroke={colors.sapphireAzure}
              strokeWidth={3}
              strokeLinecap="round"
              fill="none"
            />
          </>
        ) : (
          <>
            {primaryAreaPath ? <Path d={primaryAreaPath} fill={`url(#area-${gradId})`} /> : null}
            {primaryCoords.length > 1 && (
              <Path
                d={primaryPath}
                stroke={colors.sapphireAzure}
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
              />
            )}
            {primaryCoords.map((pt, i) => (
              <Circle
                key={i}
                cx={pt.x}
                cy={pt.y}
                r={3}
                fill={colors.sapphireElectric}
                fillOpacity={0.85}
              />
            ))}
          </>
        )}
        {activeEndpoint && (
          <>
            <Circle
              cx={activeEndpoint.x}
              cy={activeEndpoint.y}
              r={8}
              fill={colors.sapphireAzure}
              fillOpacity={0.28}
            />
            <Circle cx={activeEndpoint.x} cy={activeEndpoint.y} r={4} fill={colors.sapphireIce} />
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
