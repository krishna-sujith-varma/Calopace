import React from 'react';
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  StyleProp,
  ViewStyle,
  TextStyle,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../theme';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'neon' | 'capsule';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  loading?: boolean;
  disabled?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  labelStyle?: StyleProp<TextStyle>;
}

export const Button: React.FC<ButtonProps> = ({
  label,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  icon,
  style,
  labelStyle,
}) => {
  const { colors, radius, spacing, typography, reduceMotion } = useTheme();

  const handlePress = () => {
    if (disabled || loading) return;
    if (!reduceMotion && Platform.OS !== 'web') {
      try {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // Unsupported platform
      }
    }
    onPress();
  };

  const containerVariantStyle: ViewStyle =
    variant === 'neon'
      ? { backgroundColor: colors.ctaSurface }
      : variant === 'secondary'
        ? {
            backgroundColor: colors.surfaceHigh,
            borderWidth: 1,
            borderColor: colors.glassBorder,
          }
        : variant === 'capsule'
          ? {
              backgroundColor: colors.glassCapsule,
              borderWidth: 1,
              borderColor: colors.glassBorderHighlight,
            }
          : variant === 'outline'
            ? {
                backgroundColor: 'transparent',
                borderWidth: 1,
                borderColor: colors.outlineVariant,
              }
            : { backgroundColor: colors.primaryContainer };

  const labelColor =
    variant === 'neon'
      ? colors.ctaText
      : variant === 'primary'
        ? colors.onPrimaryContainer
        : variant === 'outline'
          ? colors.textSecondary
          : colors.textPrimary;

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handlePress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[
        styles.baseContainer,
        {
          borderRadius: radius.pill,
          paddingHorizontal: spacing.md,
          gap: spacing.sm,
        },
        containerVariantStyle,
        disabled && styles.disabledContainer,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={labelColor} />
      ) : (
        <>
          {icon}
          <Text style={[typography.labelLg, { color: labelColor, fontWeight: '700' }, labelStyle]}>
            {label}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  baseContainer: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledContainer: {
    opacity: 0.48,
  },
});
