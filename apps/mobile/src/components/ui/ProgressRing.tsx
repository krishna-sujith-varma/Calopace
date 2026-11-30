import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { useTheme } from '../../theme';

export interface ProgressRingProps {
  size?: number;
  strokeWidth?: number;
  current: number;
  target: number;
  color?: string;
  backgroundColor?: string;
  showCenterText?: boolean;
  centerText?: string;
}

export const ProgressRing: React.FC<ProgressRingProps> = ({
  size = 64,
  strokeWidth = 7,
  current,
  target,
  color,
  backgroundColor,
  showCenterText = true,
  centerText,
}) => {
  const { colors, typography } = useTheme();
  const activeColor = color ?? colors.calories;
  const trackColor = backgroundColor ?? colors.surfaceHigh;

  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const clampedPercentage = Math.min(Math.max(current / (target || 1), 0), 1);
  const strokeDashoffset = circumference - clampedPercentage * circumference;
  const displayPercentage = `${Math.round(clampedPercentage * 100)}%`;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={styles.svg}>
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={trackColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={activeColor}
          strokeWidth={strokeWidth}
          strokeDasharray={`${circumference} ${circumference}`}
          strokeDashoffset={strokeDashoffset}
          strokeLinecap="round"
          fill="none"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      {showCenterText && (
        <View style={styles.centerTextContainer}>
          <Text style={[typography.labelSm, styles.pctText, { color: colors.textPrimary }]}>
            {centerText ?? displayPercentage}
          </Text>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  svg: {
    position: 'absolute',
  },
  centerTextContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  pctText: {
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
});
