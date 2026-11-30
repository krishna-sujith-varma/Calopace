import React from 'react';
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  TouchableWithoutFeedback,
} from 'react-native';
import { Camera, Search, QrCode, Droplets, Scale, Dumbbell, X } from 'lucide-react-native';
import { useTheme } from '../../theme';

export interface QuickLogModalProps {
  visible: boolean;
  onClose: () => void;
  onScanMeal?: () => void;
  onSearchFood?: () => void;
  onBarcode?: () => void;
  onLogWater?: () => void;
  onLogWeight?: () => void;
  onStartWorkout?: () => void;
  allowsWeightTargets?: boolean;
}

export const QuickLogModal: React.FC<QuickLogModalProps> = ({
  visible,
  onClose,
  onScanMeal,
  onSearchFood,
  onBarcode,
  onLogWater,
  onLogWeight,
  onStartWorkout,
  allowsWeightTargets = true,
}) => {
  const { colors, radius, spacing, typography, reduceMotion } = useTheme();

  const actions = [
    {
      id: 'scan',
      label: 'Scan meal',
      icon: <Camera size={22} color={colors.stepsNeon} />,
      onPress: () => {
        onClose();
        onScanMeal?.();
      },
    },
    {
      id: 'search',
      label: 'Search food',
      icon: <Search size={22} color={colors.primary} />,
      onPress: () => {
        onClose();
        onSearchFood?.();
      },
    },
    {
      id: 'barcode',
      label: 'Barcode',
      icon: <QrCode size={22} color={colors.tertiary} />,
      onPress: () => {
        onClose();
        onBarcode?.();
      },
    },
    {
      id: 'water',
      label: 'Water (+250ml)',
      icon: <Droplets size={22} color={colors.water} />,
      onPress: () => {
        onClose();
        onLogWater?.();
      },
    },
    ...(allowsWeightTargets
      ? [
          {
            id: 'weight',
            label: 'Weight',
            icon: <Scale size={22} color={colors.progress} />,
            onPress: () => {
              onClose();
              onLogWeight?.();
            },
          },
        ]
      : []),
    {
      id: 'workout',
      label: 'Workout',
      icon: <Dumbbell size={22} color={colors.calories} />,
      onPress: () => {
        onClose();
        onStartWorkout?.();
      },
    },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reduceMotion ? 'fade' : 'slide'}
      onRequestClose={onClose}
    >
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderTopColor: colors.glassBorderHighlight,
                  paddingHorizontal: spacing.md,
                  paddingTop: spacing.sm,
                  paddingBottom: spacing.xl,
                  gap: spacing.md,
                },
              ]}
            >
              <View style={[styles.handle, { backgroundColor: colors.outlineVariant }]} />

              <View style={styles.header}>
                <Text style={[typography.titleLg, { color: colors.textPrimary }]}>Quick Log</Text>
                <TouchableOpacity
                  onPress={onClose}
                  style={[styles.closeButton, { backgroundColor: colors.surfaceHigh }]}
                  activeOpacity={0.7}
                  accessibilityRole="button"
                  accessibilityLabel="Close Quick Log"
                >
                  <X size={16} color={colors.textMuted} />
                </TouchableOpacity>
              </View>

              <View style={[styles.grid, { gap: spacing.sm }]}>
                {actions.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={item.onPress}
                    activeOpacity={0.75}
                    accessibilityRole="button"
                    accessibilityLabel={item.label}
                    style={[
                      styles.actionCard,
                      {
                        backgroundColor: colors.glassTranslucent,
                        borderColor: colors.glassBorder,
                        borderRadius: radius.md,
                        paddingVertical: spacing.md,
                        paddingHorizontal: spacing.xs,
                        gap: spacing.sm,
                      },
                    ]}
                  >
                    <View style={[styles.iconCircle, { backgroundColor: colors.surfaceHigh }]}>
                      {item.icon}
                    </View>
                    <Text
                      style={[
                        typography.labelSm,
                        { color: colors.textSecondary, textAlign: 'center' },
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 9999,
    alignSelf: 'center',
    marginVertical: 4,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  actionCard: {
    width: '31%',
    borderWidth: 1,
    alignItems: 'center',
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
  },
});
