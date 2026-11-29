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
import { colors, radius, spacing, typography } from '../../theme/tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'neon';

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
  const handlePress = () => {
    if (disabled || loading) return;
    if (Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {
        // Haptics fallback on unsupported web/platforms
      }
    }
    onPress();
  };

  const getVariantContainerStyle = () => {
    switch (variant) {
      case 'neon':
        return styles.neonContainer;
      case 'secondary':
        return styles.secondaryContainer;
      case 'outline':
        return styles.outlineContainer;
      case 'primary':
      default:
        return styles.primaryContainer;
    }
  };

  const getVariantLabelStyle = () => {
    switch (variant) {
      case 'neon':
        return styles.neonLabel;
      case 'secondary':
        return styles.secondaryLabel;
      case 'outline':
        return styles.outlineLabel;
      case 'primary':
      default:
        return styles.primaryLabel;
    }
  };

  return (
    <TouchableOpacity
      activeOpacity={0.8}
      onPress={handlePress}
      disabled={disabled || loading}
      style={[
        styles.baseContainer,
        getVariantContainerStyle(),
        disabled && styles.disabledContainer,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={variant === 'neon' ? '#070B14' : '#FFFFFF'} />
      ) : (
        <>
          {icon}
          <Text style={[styles.baseLabel, getVariantLabelStyle(), labelStyle]}>{label}</Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  baseContainer: {
    height: 48,
    borderRadius: radius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
    gap: spacing.sm,
  },
  baseLabel: {
    ...typography.labelLg,
  },
  primaryContainer: {
    backgroundColor: colors.dark.primaryContainer,
  },
  primaryLabel: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  neonContainer: {
    backgroundColor: colors.dark.stepsNeon,
  },
  neonLabel: {
    color: '#070B14',
    fontWeight: '800',
  },
  secondaryContainer: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  secondaryLabel: {
    color: colors.dark.textPrimary,
  },
  outlineContainer: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.dark.outlineVariant,
  },
  outlineLabel: {
    color: colors.dark.textSecondary,
  },
  disabledContainer: {
    opacity: 0.5,
  },
});
