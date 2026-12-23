import React from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { X } from 'lucide-react-native';
import type { ActivityCalorieEstimateResult } from '@calopace/engine';
import { useTheme } from '../../theme';

interface CalorieMethodModalProps {
  visible: boolean;
  onClose: () => void;
  estimate?: ActivityCalorieEstimateResult | null;
  activityLabel?: string;
}

export const CalorieMethodModal: React.FC<CalorieMethodModalProps> = ({
  visible,
  onClose,
  estimate,
  activityLabel,
}) => {
  const { colors, radius, typography } = useTheme();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.outlineVariant,
              borderRadius: radius.xl,
            },
          ]}
        >
          <View style={styles.headerRow}>
            <Text style={[typography.titleLg, { color: colors.textPrimary, flex: 1 }]}>
              How is this calculated?
            </Text>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close calorie method sheet"
              style={styles.closeBtn}
            >
              <X color={colors.textPrimary} size={22} />
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.body}>
            {estimate && (
              <View
                style={[
                  styles.currentBox,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.primary, fontWeight: '800' }]}>
                  {activityLabel ? `${activityLabel}: ` : ''}
                  {estimate.rangeLabel} (above resting)
                </Text>
                <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                  Source: {estimate.sourceLabel}
                </Text>
                <Text style={[typography.bodySm, { color: colors.textPrimary }]}>
                  {estimate.explanation}
                </Text>
              </View>
            )}

            <Text style={[typography.labelLg, { color: colors.textPrimary, fontWeight: '700' }]}>
              Our 4-step priority order
            </Text>
            <View style={styles.stepList}>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                1. Phone or watch (Health Connect / HealthKit): used first when active calories are
                recorded and labelled &ldquo;from your phone or watch&rdquo;.
              </Text>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                2. Distance & speed equations: ACSM walking and running equations subtract resting
                metabolism (1.0 MET); cycling uses speed bands from the Compendium of Physical
                Activities.
              </Text>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                3. Activity & intensity: published Compendium MET values by easy, moderate, or
                vigorous effort using your current weight.
              </Text>
              <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                4. Strength training: resistance MET applied strictly to active working set time,
                not full wall-clock time spent at the gym.
              </Text>
            </View>

            <View
              style={[
                styles.noteBox,
                { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
              ]}
            >
              <Text style={[typography.bodySm, { color: colors.textPrimary }]}>
                Every activity estimate is shown as an honest range and represents active energy
                above resting. It is never added to your daily eating budget because your calorie
                target already accounts for your lifestyle.
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    maxHeight: '85%',
    borderTopWidth: 1,
    padding: 18,
    gap: 12,
  },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  closeBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 12, paddingBottom: 16 },
  currentBox: { padding: 14, borderWidth: 1, gap: 6 },
  stepList: { gap: 8 },
  noteBox: { padding: 12 },
});
