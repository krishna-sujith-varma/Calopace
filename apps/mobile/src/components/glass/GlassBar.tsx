import React from 'react';
import { StyleSheet, View, Platform, StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { useTheme } from '../../theme';

export interface GlassBarProps {
  children?: React.ReactNode;
  position?: 'top' | 'bottom';
  style?: StyleProp<ViewStyle>;
}

export const GlassBar: React.FC<GlassBarProps> = ({ children, position = 'bottom', style }) => {
  const { colors, isDark, spacing, resolveGlassTier } = useTheme();
  const effectiveTier = resolveGlassTier('blur');
  const isIOS = Platform.OS === 'ios';

  const positionStyle =
    position === 'bottom'
      ? { borderTopWidth: 1, borderTopColor: colors.glassBorderHighlight }
      : { borderBottomWidth: 1, borderBottomColor: colors.glassBorder };

  if (effectiveTier === 'blur' && isIOS) {
    return (
      <View style={[styles.wrapper, positionStyle, style]}>
        <BlurView intensity={65} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
        <View style={{ paddingHorizontal: spacing.pageMargin, paddingVertical: spacing.sm }}>
          {children}
        </View>
      </View>
    );
  }

  return (
    <View
      style={[styles.wrapper, { backgroundColor: colors.tabBarBackground }, positionStyle, style]}
    >
      <View style={{ paddingHorizontal: spacing.pageMargin, paddingVertical: spacing.sm }}>
        {children}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    position: 'relative',
  },
});
