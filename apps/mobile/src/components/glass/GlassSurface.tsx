import React from 'react';
import { StyleSheet, View, Platform, StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme, type GlassTier } from '../../theme';
import { useBlurTarget, type BlurTargetRef } from './BlurTargetContext';

export type { GlassTier };

export interface GlassSurfaceProps {
  children?: React.ReactNode;
  tier?: GlassTier;
  blurTarget?: BlurTargetRef;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  radius?: number;
  highlightTop?: boolean;
  testID?: string;
}

/**
 * Platform-adaptive Sapphire GlassSurface component (3 spec tiers + capsule):
 * - 'blur': Native iOS BlurView or Android 12+ (API 31+) BlurView via `dimezisBlurViewSdk31Plus` + `BlurTargetView`
 * - 'translucent' / 'capsule': Semi-transparent Sapphire layers (max performance for lists)
 * - 'solid': Automatic degradation when OS Reduce Transparency is enabled, visual effects = 'reduced', or Android < API 31
 */
export const GlassSurface: React.FC<GlassSurfaceProps> = ({
  children,
  tier = 'blur',
  blurTarget,
  style,
  contentStyle,
  radius: customRadius,
  highlightTop = true,
  testID,
}) => {
  const { colors, isDark, radius: themeRadius, resolveGlassTier } = useTheme();
  const contextTarget = useBlurTarget();
  const resolvedBlurTarget = blurTarget ?? contextTarget;
  const effectiveRadius = customRadius ?? themeRadius.card;
  const effectiveTier = resolveGlassTier(tier);
  const isIOS = Platform.OS === 'ios';
  const isAndroid31PlusBlur =
    Platform.OS === 'android' &&
    typeof Platform.Version === 'number' &&
    Platform.Version >= 31 &&
    Boolean(resolvedBlurTarget);

  const containerBorder = {
    borderRadius: effectiveRadius,
    borderColor: colors.glassBorder,
    shadowColor: colors.sapphireDeep,
    // Android elevation on transparent/translucent Views causes dark shadow bars inside the card.
    elevation: Platform.OS === 'android' && effectiveTier !== 'solid' ? 0 : 5,
    ...(highlightTop ? { borderTopColor: colors.glassBorderHighlight } : {}),
  };

  if (effectiveTier === 'blur' && (isIOS || isAndroid31PlusBlur)) {
    return (
      <View testID={testID} style={[styles.container, containerBorder, style]}>
        <BlurView
          intensity={isIOS ? 55 : 28}
          tint={isDark ? 'dark' : 'light'}
          blurTarget={isIOS ? undefined : resolvedBlurTarget}
          blurMethod={isIOS ? undefined : 'dimezisBlurViewSdk31Plus'}
          pointerEvents="none"
          style={[
            StyleSheet.absoluteFill,
            {
              backgroundColor: isAndroid31PlusBlur ? colors.glassTranslucent : 'transparent',
            },
          ]}
        />
        {highlightTop && (
          <View
            pointerEvents="none"
            style={[
              styles.specularTopLine,
              { backgroundColor: colors.glassBorderHighlight },
            ]}
          />
        )}
        <View style={[styles.innerContent, contentStyle]}>{children}</View>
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
    <View testID={testID} style={[styles.container, containerBorder, tierBackground, style]}>
      {highlightTop && (
        <View
          pointerEvents="none"
          style={[
            styles.specularTopLine,
            { backgroundColor: colors.glassBorderHighlight },
          ]}
        />
      )}
      <View style={[styles.innerContent, contentStyle]}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
    position: 'relative',
    borderWidth: 1,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.28,
    shadowRadius: 18,
  },
  specularTopLine: {
    position: 'absolute',
    top: 0,
    left: 16,
    right: 16,
    height: 1,
    opacity: 0.45,
  },
  innerContent: {
    padding: 16,
  },
});
