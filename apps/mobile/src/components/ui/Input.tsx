import React from 'react';
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type TextInputProps,
} from 'react-native';
import { Minus, Plus } from 'lucide-react-native';
import { useTheme } from '../../theme';

export interface InputProps extends TextInputProps {
  label?: string;
  leftIcon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({ label, leftIcon, style, ...props }) => {
  const { colors, radius, spacing, typography } = useTheme();
  return (
    <View style={{ gap: 4 }}>
      {label && <Text style={[typography.labelSm, { color: colors.textSecondary }]}>{label}</Text>}
      <View
        style={[
          styles.inputContainer,
          {
            backgroundColor: colors.surfaceHigh,
            borderColor: colors.glassBorderHighlight,
            borderRadius: radius.pill,
            paddingHorizontal: spacing.md,
            gap: spacing.sm,
          },
        ]}
      >
        {leftIcon}
        <TextInput
          placeholderTextColor={colors.textMuted}
          style={[typography.bodyMd, styles.inputField, { color: colors.textPrimary }, style]}
          {...props}
        />
      </View>
    </View>
  );
};

export interface NumberStepperProps {
  label: string;
  value: number;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  onChange: (next: number) => void;
}

export const NumberStepper: React.FC<NumberStepperProps> = ({
  label,
  value,
  step = 1,
  min = 0,
  max = 999,
  unit,
  onChange,
}) => {
  const { colors, radius, typography } = useTheme();

  return (
    <View style={styles.stepperWrap}>
      <Text style={[typography.labelSm, { color: colors.textSecondary }]}>{label}</Text>
      <View
        style={[
          styles.stepperRow,
          {
            backgroundColor: colors.surfaceHigh,
            borderColor: colors.glassBorder,
            borderRadius: radius.pill,
          },
        ]}
      >
        <TouchableOpacity
          onPress={() => onChange(Math.max(min, value - step))}
          style={styles.stepperBtn}
          accessibilityRole="button"
          accessibilityLabel={`Decrease ${label}`}
        >
          <Minus size={16} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
          {value}
          {unit ? ` ${unit}` : ''}
        </Text>
        <TouchableOpacity
          onPress={() => onChange(Math.min(max, value + step))}
          style={styles.stepperBtn}
          accessibilityRole="button"
          accessibilityLabel={`Increase ${label}`}
        >
          <Plus size={16} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  inputContainer: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
  },
  inputField: {
    flex: 1,
    paddingVertical: 10,
  },
  stepperWrap: {
    gap: 6,
  },
  stepperRow: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    paddingHorizontal: 8,
  },
  stepperBtn: {
    width: 36,
    height: 36,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
