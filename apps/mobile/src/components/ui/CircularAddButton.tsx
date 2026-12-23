import React from 'react';
import { StyleSheet, TouchableOpacity, type StyleProp, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { Plus } from 'lucide-react-native';
import { useTheme } from '../../theme';

export interface CircularAddButtonProps {
  onPress: () => void;
  accessibilityLabel: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  size?: number;
}

/**
 * Accessible 48dp round primary "+" action button with haptics.
 */
export const CircularAddButton: React.FC<CircularAddButtonProps> = ({
  onPress,
  accessibilityLabel,
  disabled = false,
  style,
  size = 48,
}) => {
  const { colors, reduceMotion } = useTheme();

  const handlePress = () => {
    if (disabled) return;
    if (!reduceMotion) {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    }
    onPress();
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      disabled={disabled}
      activeOpacity={0.82}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      style={[
        styles.button,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: colors.primary,
          opacity: disabled ? 0.45 : 1,
        },
        style,
      ]}
    >
      <Plus color={colors.onPrimary} size={22} strokeWidth={2.5} />
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 3,
  },
});
