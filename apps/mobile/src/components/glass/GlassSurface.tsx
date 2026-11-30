import React from 'react';
import { StyleSheet, View, Platform, StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { colors, radius as themeRadius } from '../../theme/tokens';

export type GlassTier = 'blur' | 'translucent' | 'capsule' | 'solid';

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  tier?: GlassTier;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  highlightTop?: boolean;
}

/**
 * Platform-adaptive 4-tier Sapphire GlassSurface component.
 * - 'blur': Native iOS dynamic blur (BlurView) with Sapphire dark fallback.
 * - 'translucent': Sapphire-tinted secondary cards and macro tiles.
 * - 'capsule': Luminous sapphire pill CTAs & active day vertical capsules.
 * - 'solid': High-contrast modal and sheet surfaces.
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  tier = 'blur',
  style,
  contentStyle,
  radius = themeRadius.card,
  highlightTop = true,
}) => {
  const isIOS = Platform.OS === 'ios';

  if (tier === 'blur' && isIOS) {
    return (
      <View
        style={[
          styles.container,
          { borderRadius: radius },
          highlightTop && styles.topHighlight,
          style,
        ]}
      >
        <BlurView intensity={55} tint="dark" style={[styles.blurFill, { borderRadius: radius }]}>
          <View style={[styles.innerContent, contentStyle]}>{children}</View>
        </BlurView>
      </View>
    );
  }

  const tierStyle =
    tier === 'blur'
      ? styles.androidBlurFallback
      : tier === 'capsule'
        ? styles.capsuleTier
        : tier === 'translucent'
          ? styles.translucentTier
          : styles.solidTier;

  return (
    <View
      style={[
        styles.container,
        tierStyle,
        { borderRadius: radius },
        highlightTop && styles.topHighlight,
        style,
      ]}
    >
      <View style={[styles.innerContent, contentStyle]}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: colors.dark.glassBorder,
    shadowColor: colors.dark.sapphireDeep,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.45,
    shadowRadius: 20,
    elevation: 6,
  },
  topHighlight: {
    borderTopColor: colors.dark.glassBorderHighlight,
  },
  blurFill: {
    width: '100%',
    height: '100%',
  },
  innerContent: {
    padding: 16,
  },
  androidBlurFallback: {
    backgroundColor: colors.dark.glassBlur,
  },
  translucentTier: {
    backgroundColor: colors.dark.glassTranslucent,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  capsuleTier: {
    backgroundColor: colors.dark.glassCapsule,
    borderColor: 'rgba(203, 233, 253, 0.35)',
    shadowColor: colors.dark.sapphireElectric,
    shadowOpacity: 0.35,
  },
  solidTier: {
    backgroundColor: colors.dark.glassSolid,
    borderColor: 'rgba(203, 233, 253, 0.22)',
  },
});
