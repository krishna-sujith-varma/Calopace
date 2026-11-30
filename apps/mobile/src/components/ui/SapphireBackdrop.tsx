import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Circle, LinearGradient, Rect } from 'react-native-svg';
import { useTheme } from '../../theme';

/**
 * Theme-adaptive ZIR TECH Sapphire Radial Mesh Glow Backdrop.
 */
export const SapphireBackdrop: React.FC = () => {
  const { colors, isDark } = useTheme();
  const iceOpacity = isDark ? '0.14' : '0.35';
  const electricOpacity = isDark ? '0.22' : '0.10';
  const azureOpacity = isDark ? '0.12' : '0.12';

  return (
    <View style={[styles.container, { backgroundColor: colors.bgStart }]} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="bgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={colors.bgStart} />
            <Stop offset="50%" stopColor={colors.surface} />
            <Stop offset="100%" stopColor={colors.bgEnd} />
          </LinearGradient>
          <RadialGradient id="glowIce" cx="15%" cy="8%" r="45%">
            <Stop offset="0%" stopColor={colors.sapphireIce} stopOpacity={iceOpacity} />
            <Stop offset="100%" stopColor={colors.sapphireIce} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glowElectric" cx="90%" cy="32%" r="45%">
            <Stop offset="0%" stopColor={colors.sapphireElectric} stopOpacity={electricOpacity} />
            <Stop offset="100%" stopColor={colors.sapphireElectric} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glowAzure" cx="35%" cy="78%" r="40%">
            <Stop offset="0%" stopColor={colors.sapphireAzure} stopOpacity={azureOpacity} />
            <Stop offset="100%" stopColor={colors.sapphireAzure} stopOpacity="0" />
          </RadialGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#bgGrad)" />
        <Circle cx="15%" cy="8%" r="45%" fill="url(#glowIce)" />
        <Circle cx="90%" cy="32%" r="45%" fill="url(#glowElectric)" />
        <Circle cx="35%" cy="78%" r="40%" fill="url(#glowAzure)" />
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
});
