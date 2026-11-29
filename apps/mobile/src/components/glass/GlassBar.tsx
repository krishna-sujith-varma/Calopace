import React from 'react';
import { StyleSheet, View, Platform, StyleProp, ViewStyle } from 'react-native';
import { BlurView } from 'expo-blur';
import { colors, spacing } from '../../theme/tokens';

export interface GlassBarProps {
  children?: React.ReactNode;
  position?: 'top' | 'bottom';
  style?: StyleProp<ViewStyle>;
}

export const GlassBar: React.FC<GlassBarProps> = ({ children, position = 'bottom', style }) => {
  const isIOS = Platform.OS === 'ios';

  const positionStyle =
    position === 'bottom'
      ? { borderTopWidth: 1, borderTopColor: colors.dark.glassBorderHighlight }
      : { borderBottomWidth: 1, borderBottomColor: colors.dark.glassBorder };

  if (isIOS) {
    return (
      <View style={[styles.wrapper, positionStyle, style]}>
        <BlurView intensity={65} tint="dark" style={StyleSheet.absoluteFill} />
        <View style={styles.content}>{children}</View>
      </View>
    );
  }

  return (
    <View style={[styles.wrapper, styles.androidFallback, positionStyle, style]}>
      <View style={styles.content}>{children}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  wrapper: {
    overflow: 'hidden',
    position: 'relative',
    backgroundColor: 'transparent',
  },
  androidFallback: {
    backgroundColor: 'rgba(15, 19, 29, 0.94)',
  },
  content: {
    paddingHorizontal: spacing.pageMargin,
    paddingVertical: spacing.sm,
  },
});
