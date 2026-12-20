import React, { useRef, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type RefreshControlProps,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { BlurTargetView } from 'expo-blur';
import { useTheme } from '../../theme';
import { useKeyboardHeight } from '../../lib/useKeyboardHeight';
import { BlurTargetContext } from '../glass/BlurTargetContext';
import { SapphireBackdrop } from './SapphireBackdrop';

export interface ScreenProps {
  children: React.ReactNode;
  scroll?: boolean;
  style?: StyleProp<ViewStyle>;
  contentContainerStyle?: StyleProp<ViewStyle>;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

/**
 * Adaptive Screen wrapper:
 * - SafeAreaView + BlurTargetView(SapphireBackdrop) for Android BlurView sampling
 * - Responsive gutters (12dp on narrow <=380dp phones, centered up to 720dp on 840dp tablets)
 */
export const Screen: React.FC<ScreenProps> = ({
  children,
  scroll = true,
  style,
  contentContainerStyle,
  refreshControl,
}) => {
  const { colors, spacing } = useTheme();
  const { width } = useWindowDimensions();
  const keyboardHeight = useKeyboardHeight();
  const backdropTargetRef = useRef<ComponentRef<typeof View> | null>(null);
  const horizontalMargin = width < 380 ? 12 : width >= 768 ? 24 : spacing.pageMargin;
  const maxWidth = width >= 768 ? 720 : 600;

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.bgStart }, style]}>
      <BlurTargetView ref={backdropTargetRef} style={StyleSheet.absoluteFill} pointerEvents="none">
        <SapphireBackdrop />
      </BlurTargetView>
      <BlurTargetContext.Provider value={backdropTargetRef}>
        <KeyboardAvoidingView
          style={{ flex: 1 }}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          {scroll ? (
            <ScrollView
              style={styles.scrollView}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
              refreshControl={refreshControl}
              contentContainerStyle={[
                styles.scrollInner,
                {
                  maxWidth,
                  paddingHorizontal: horizontalMargin,
                  paddingTop: spacing.xs,
                  paddingBottom: spacing.xxl * 2 + keyboardHeight,
                  gap: spacing.md,
                },
                contentContainerStyle,
              ]}
              showsVerticalScrollIndicator={false}
            >
              {children}
            </ScrollView>
          ) : (
            <View
              style={[
                styles.flexInner,
                { maxWidth, paddingBottom: keyboardHeight },
                contentContainerStyle,
              ]}
            >
              {children}
            </View>
          )}
        </KeyboardAvoidingView>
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
