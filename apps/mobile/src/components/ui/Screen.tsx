import React, { useRef, type ComponentRef } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurTargetView } from 'expo-blur';
import { useTheme } from '../../theme';
import { BlurTargetContext } from '../glass/BlurTargetContext';
import { SapphireBackdrop } from './SapphireBackdrop';

export interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
}

/**
 * Adaptive Screen wrapper:
 * - SafeAreaView + BlurTargetView(SapphireBackdrop) for Android BlurView sampling
 * - Tablet / foldable centering at maxWidth 600
 */
export const Screen: React.FC<ScreenProps> = ({
  children,
  scroll = true,
  style,
  contentContainerStyle,
}) => {
  const { colors, spacing } = useTheme();
  const backdropTargetRef = useRef<ComponentRef<typeof View> | null>(null);

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bgStart }, style]}>
      <BlurTargetView ref={backdropTargetRef} style={StyleSheet.absoluteFill} pointerEvents="none">
        <SapphireBackdrop />
      </BlurTargetView>
      <BlurTargetContext.Provider value={backdropTargetRef}>
        {scroll ? (
          <ScrollView
            style={styles.scrollView}
            keyboardShouldPersistTaps="handled"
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
      </BlurTargetContext.Provider>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
  },
  scrollView: {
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
