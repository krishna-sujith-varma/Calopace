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
import { colors, radius, spacing, typography } from '../../theme/tokens';

export interface QuickLogModalProps {
  visible: boolean;
  onClose: () => void;
  onScanMeal?: () => void;
  onSearchFood?: () => void;
  onBarcode?: () => void;
  onLogWater?: () => void;
  onLogWeight?: () => void;
  onStartWorkout?: () => void;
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
}) => {
  const actions = [
    {
      id: 'scan',
      label: 'Scan meal',
      icon: <Camera size={22} color={colors.dark.stepsNeon} />,
      onPress: () => {
        onClose();
        onScanMeal?.();
      },
    },
    {
      id: 'search',
      label: 'Search food',
      icon: <Search size={22} color={colors.dark.primary} />,
      onPress: () => {
        onClose();
        onSearchFood?.();
      },
    },
    {
      id: 'barcode',
      label: 'Barcode',
      icon: <QrCode size={22} color={colors.dark.tertiary} />,
      onPress: () => {
        onClose();
        onBarcode?.();
      },
    },
    {
      id: 'water',
      label: 'Water (+250ml)',
      icon: <Droplets size={22} color={colors.dark.water} />,
      onPress: () => {
        onClose();
        onLogWater?.();
      },
    },
    {
      id: 'weight',
      label: 'Weight',
      icon: <Scale size={22} color={colors.dark.progress} />,
      onPress: () => {
        onClose();
        onLogWeight?.();
      },
    },
    {
      id: 'workout',
      label: 'Workout',
      icon: <Dumbbell size={22} color={colors.dark.calories} />,
      onPress: () => {
        onClose();
        onStartWorkout?.();
      },
    },
  ];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={styles.backdrop}>
          <TouchableWithoutFeedback>
            <View style={styles.sheet}>
              {/* Drag Handle */}
              <View style={styles.handle} />

              {/* Header */}
              <View style={styles.header}>
                <Text style={styles.title}>Quick Log</Text>
                <TouchableOpacity onPress={onClose} style={styles.closeButton} activeOpacity={0.7}>
                  <X size={16} color={colors.dark.textMuted} />
                </TouchableOpacity>
              </View>

              {/* Action Grid (3 columns) */}
              <View style={styles.grid}>
                {actions.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={item.onPress}
                    activeOpacity={0.75}
                    style={styles.actionCard}
                  >
                    <View style={styles.iconCircle}>{item.icon}</View>
                    <Text style={styles.actionLabel}>{item.label}</Text>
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
    backgroundColor: 'rgba(7, 11, 20, 0.70)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#121622',
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.12)',
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    paddingBottom: spacing.xl,
    gap: spacing.md,
  },
  handle: {
    width: 36,
    height: 4,
    borderRadius: 9999,
    backgroundColor: colors.dark.outlineVariant,
    alignSelf: 'center',
    marginVertical: spacing.xs,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: {
    ...typography.titleLg,
    color: colors.dark.textPrimary,
  },
  closeButton: {
    width: 28,
    height: 28,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
  },
  actionCard: {
    width: '31%',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xs,
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionLabel: {
    ...typography.labelSm,
    color: colors.dark.textSecondary,
    textAlign: 'center',
  },
});
