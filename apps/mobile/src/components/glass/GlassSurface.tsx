import React from 'react';
import { StyleSheet, View, Platform, StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { colors, radius as themeRadius } from '../../theme/tokens';

export type GlassTier = 'blur' | 'translucent' | 'solid';

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  tier?: GlassTier;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  highlightTop?: boolean;
}

/**
 * Platform-adaptive 3-tier GlassSurface component.
 * - 'blur': Native iOS dynamic blur (BlurView) with Android/Web fallback.
 * - 'translucent': Lightweight secondary cards and chips.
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
        <BlurView intensity={50} tint="dark" style={[styles.blurFill, { borderRadius: radius }]}>
          <View style={[styles.innerContent, contentStyle]}>{children}</View>
        </BlurView>
      </View>
    );
  }

  // Android & Web or Non-blur tiers
  const tierStyle =
    tier === 'blur'
      ? styles.androidBlurFallback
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
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  solidTier: {
    backgroundColor: colors.dark.glassSolid,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
});
