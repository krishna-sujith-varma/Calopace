import React from 'react';
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { useTheme } from '../../theme';

export interface SparklineProps {
  values?: number[];
  height?: number;
}

export const Sparkline: React.FC<SparklineProps> = ({
  values = [74.8, 74.7, 74.6, 74.6, 74.4, 74.3, 74.2],
  height = 110,
}) => {
  const { colors } = useTheme();
  const w = 320;
  const h = 100;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(max - min, 0.1);

  const pts = values.map((v, i) => {
    const x = 12 + (i / Math.max(values.length - 1, 1)) * (w - 24);
    const y = 76 - ((v - min) / span) * 52;
    return { x, y };
  });

  const lineD = pts
    .map((p, idx) => `${idx === 0 ? 'M' : 'L'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(' ');
  const areaD = `${lineD} L${pts[pts.length - 1]!.x.toFixed(1)} 95 L${pts[0]!.x.toFixed(1)} 95 Z`;
  const last = pts[pts.length - 1]!;

  return (
    <Svg width="100%" height={height} viewBox={`0 0 ${w} ${h}`}>
      <Defs>
        <LinearGradient id="sparkArea" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor={colors.primary} stopOpacity="0.40" />
          <Stop offset="100%" stopColor={colors.sapphireDeep} stopOpacity="0" />
        </LinearGradient>
        <LinearGradient id="sparkLine" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0%" stopColor={colors.primaryContainer} />
          <Stop offset="100%" stopColor={colors.secondary} />
        </LinearGradient>
      </Defs>
      <Path d={areaD} fill="url(#sparkArea)" />
      <Path d={lineD} stroke="url(#sparkLine)" strokeWidth={3} strokeLinecap="round" fill="none" />
      <Circle cx={last.x} cy={last.y} r={4.5} fill={colors.secondary} />
    </Svg>
  );
};
