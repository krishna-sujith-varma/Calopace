import React from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Defs, RadialGradient, Stop, Circle, LinearGradient, Rect } from 'react-native-svg';
import { colors } from '../../theme/tokens';

/**
 * ZIR TECH Sapphire Radial Mesh Glow Backdrop
 * Matches Stitch Screen 01-08 atmospheric dark background.
 */
export const SapphireBackdrop: React.FC = () => {
  return (
    <View style={styles.container} pointerEvents="none">
      <Svg width="100%" height="100%" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="bgGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <Stop offset="0%" stopColor={colors.dark.bgStart} />
            <Stop offset="50%" stopColor={colors.dark.surface} />
            <Stop offset="100%" stopColor={colors.dark.bgEnd} />
          </LinearGradient>
          <RadialGradient id="glowIce" cx="15%" cy="8%" r="45%">
            <Stop offset="0%" stopColor={colors.dark.sapphireIce} stopOpacity="0.14" />
            <Stop offset="100%" stopColor={colors.dark.sapphireIce} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glowElectric" cx="90%" cy="32%" r="45%">
            <Stop offset="0%" stopColor={colors.dark.sapphireElectric} stopOpacity="0.22" />
            <Stop offset="100%" stopColor={colors.dark.sapphireElectric} stopOpacity="0" />
          </RadialGradient>
          <RadialGradient id="glowAzure" cx="35%" cy="78%" r="40%">
            <Stop offset="0%" stopColor={colors.dark.sapphireAzure} stopOpacity="0.12" />
            <Stop offset="100%" stopColor={colors.dark.sapphireAzure} stopOpacity="0" />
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
    ...StyleSheet.absoluteFillObject,
    backgroundColor: colors.dark.bgStart,
  },
});
