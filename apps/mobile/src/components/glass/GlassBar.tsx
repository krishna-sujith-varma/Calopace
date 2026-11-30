import React from 'react';
import { StyleSheet, View, Platform, StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../theme';
import { useBlurTarget, type BlurTargetRef } from './BlurTargetContext';

export interface GlassBarProps {
  children?: React.ReactNode;
  position?: 'top' | 'bottom';
  blurTarget?: BlurTargetRef;
  style?: StyleProp<ViewStyle>;
}

export const GlassBar: React.FC<GlassBarProps> = ({
  children,
  position = 'bottom',
  blurTarget,
  style,
}) => {
  const { colors, isDark, spacing, resolveGlassTier } = useTheme();
  const contextTarget = useBlurTarget();
  const resolvedBlurTarget = blurTarget ?? contextTarget;
  const effectiveTier = resolveGlassTier('blur');
  const isIOS = Platform.OS === 'ios';
  const isAndroid31PlusBlur =
    Platform.OS === 'android' &&
    typeof Platform.Version === 'number' &&
    Platform.Version >= 31 &&
    Boolean(resolvedBlurTarget);

  const positionStyle =
    position === 'bottom'
      ? { borderTopWidth: 1, borderTopColor: colors.glassBorderHighlight }
      : { borderBottomWidth: 1, borderBottomColor: colors.glassBorder };

  if (effectiveTier === 'blur' && (isIOS || isAndroid31PlusBlur)) {
    return (
      <View style={[styles.wrapper, positionStyle, style]}>
        <BlurView
          intensity={isIOS ? 65 : 45}
          tint={isDark ? 'dark' : 'light'}
          blurTarget={isIOS ? undefined : resolvedBlurTarget}
          blurMethod={isIOS ? undefined : 'dimezisBlurViewSdk31Plus'}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: isAndroid31PlusBlur ? colors.glassTranslucent : 'transparent' },
          ]}
        />
        {children ? (
          <View style={{ paddingHorizontal: spacing.pageMargin, paddingVertical: spacing.sm }}>
            {children}
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View
      style={[styles.wrapper, { backgroundColor: colors.tabBarBackground }, positionStyle, style]}
    >
      {children ? (
        <View style={{ paddingHorizontal: spacing.pageMargin, paddingVertical: spacing.sm }}>
          {children}
        </View>
      ) : null}
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    position: 'relative',
  },
});
