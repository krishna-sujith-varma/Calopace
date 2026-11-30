import React from 'react';
import { StyleSheet, View, Platform, StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme, type GlassTier } from '../../theme';

export type { GlassTier };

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
 * Automatically degrades to 'solid' when OS Reduce Transparency is enabled,
 * visual effects are set to 'reduced', or Android API < 31.
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  tier = 'blur',
  style,
  contentStyle,
  radius: customRadius,
  highlightTop = true,
}) => {
  const { colors, isDark, radius: themeRadius, resolveGlassTier } = useTheme();
  const effectiveRadius = customRadius ?? themeRadius.card;
  const effectiveTier = resolveGlassTier(tier);
  const isIOS = Platform.OS === 'ios';

  const containerBorder = {
    borderRadius: effectiveRadius,
    borderColor: colors.glassBorder,
    shadowColor: colors.sapphireDeep,
    ...(highlightTop ? { borderTopColor: colors.glassBorderHighlight } : {}),
  };

  if (effectiveTier === 'blur' && isIOS) {
    return (
      <View style={[styles.container, containerBorder, style]}>
        <BlurView
          intensity={55}
          tint={isDark ? 'dark' : 'light'}
          style={[styles.blurFill, { borderRadius: effectiveRadius }]}
        >
          <View style={[styles.innerContent, contentStyle]}>{children}</View>
        </BlurView>
      </View>
    );
  }

  const tierBackground =
    effectiveTier === 'blur'
      ? { backgroundColor: colors.glassBlur }
      : effectiveTier === 'capsule'
        ? {
            backgroundColor: colors.glassCapsule,
            borderColor: colors.glassBorderHighlight,
            shadowColor: colors.sapphireElectric,
          }
        : effectiveTier === 'translucent'
          ? { backgroundColor: colors.glassTranslucent }
          : { backgroundColor: colors.glassSolid };

  return (
    <View style={[styles.container, containerBorder, tierBackground, style]}>
      <View style={[styles.innerContent, contentStyle]}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    borderWidth: 1,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
    elevation: 5,
  },
  blurFill: {
    width: '100%',
    height: '100%',
  },
  innerContent: {
    padding: 16,
  },
});
