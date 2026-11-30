import React from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';
import { SapphireBackdrop } from './SapphireBackdrop';

export interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

/**
 * Adaptive Screen wrapper:
 * - SafeAreaView + SapphireBackdrop
 * - Tablet / foldable centering at maxWidth 600
 */
export const Screen: React.FC<ScreenProps> = ({
  children,
  scroll = true,
  style,
  contentContainerStyle,
}) => {
  const { colors, spacing } = useTheme();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bgStart }, style]}>
      <SapphireBackdrop />
      {scroll ? (
        <ScrollView
          contentContainerStyle={[
            styles.scrollInner,
            {
              paddingHorizontal: spacing.pageMargin,
              paddingTop: spacing.xs,
              paddingBottom: spacing.xxl * 2,
              gap: spacing.md,
            },
            contentContainerStyle,
          ]}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      ) : (
        <View style={[styles.flexInner, contentContainerStyle]}>{children}</View>
      )}
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollInner: {
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
  flexInner: {
    flex: 1,
    width: '100%',
    maxWidth: 600,
    alignSelf: 'center',
  },
});
