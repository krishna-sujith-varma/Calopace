import React from 'react';
import { StyleSheet, View, Text } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { colors, typography } from '../../theme/tokens';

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
  color = colors.dark.calories,
  backgroundColor = 'rgba(255, 255, 255, 0.08)',
  showCenterText = true,
  centerText,
}) => {
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clampedPercentage = Math.min(Math.max(current / (target || 1), 0), 1);
  const strokeDashoffset = circumference - clampedPercentage * circumference;

  const displayPercentage = `${Math.round(clampedPercentage * 100)}%`;

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Svg width={size} height={size} style={styles.svg}>
        {/* Background track */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={backgroundColor}
          strokeWidth={strokeWidth}
          fill="none"
        />
        {/* Progress arc */}
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={color}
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
          <Text style={styles.percentageText}>{centerText ?? displayPercentage}</Text>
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
  percentageText: {
    ...typography.labelSm,
    fontWeight: '800',
    color: colors.dark.textPrimary,
  },
});
