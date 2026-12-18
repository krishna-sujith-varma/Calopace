import React, { useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Award, BookmarkPlus } from 'lucide-react-native';
import {
  estimateActivityCaloriesBurned,
  kgToDisplayWeight,
  type ActivityCalorieEstimateResult,
  type SessionSummaryAndPrResult,
  type WeightUnit,
} from '@calopace/engine';
import { useTheme } from '../../theme';

interface WorkoutSummaryModalProps {
  visible: boolean;
  sessionName: string;
  weightUnit: WeightUnit;
  summary: SessionSummaryAndPrResult | null;
  userWeightKg?: number;
  hideCalorieMetrics?: boolean;
  onExplainCalories?: (estimate: ActivityCalorieEstimateResult) => void;
  onSaveRoutine: (routineName: string) => Promise<void>;
  onDone: () => void;
}

function formatDurationLabel(sec: number): string {
  const mins = Math.max(1, Math.round(sec / 60));
  return `${mins} min`;
}

export const WorkoutSummaryModal: React.FC<WorkoutSummaryModalProps> = ({
  visible,
  sessionName,
  weightUnit,
  summary,
  userWeightKg = 70,
  hideCalorieMetrics = false,
  onExplainCalories,
  onSaveRoutine,
  onDone,
}) => {
  const { colors, radius, typography } = useTheme();
  const [routineName, setRoutineName] = useState(sessionName);
  const [routineSaved, setRoutineSaved] = useState(false);

  if (!summary || summary.workingSetsCount <= 0) return null;

  const volumeDisplay = Math.round(kgToDisplayWeight(summary.totalVolumeKg, weightUnit));
  const durationMinutes = Math.max(1, Math.round(summary.durationSec / 60));
  const strengthBurn = !hideCalorieMetrics
    ? estimateActivityCaloriesBurned({
        activityType: 'strength',
        durationMinutes,
        weightKg: userWeightKg,
        workingSetsCount: summary.workingSetsCount,
        intensity: 'moderate',
      })
    : null;

  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onDone}>
      <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.surface,
              borderColor: colors.glassBorderHighlight,
              borderRadius: radius.xl,
            },
          ]}
        >
          <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>
            {sessionName} Complete
          </Text>
          <Text style={[typography.bodySm, { color: colors.outline }]}>Workout saved.</Text>

          <View style={styles.statsGrid}>
            <View
              style={[
                styles.statBox,
                { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
              ]}
            >
              <Text style={[typography.labelSm, { color: colors.outline }]}>Duration</Text>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                {formatDurationLabel(summary.durationSec)}
              </Text>
            </View>
            <View
              style={[
                styles.statBox,
                { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
              ]}
            >
              <Text style={[typography.labelSm, { color: colors.outline }]}>Working Sets</Text>
              <Text
                testID="summary-working-sets-value"
                style={[typography.titleMd, { color: colors.textPrimary }]}
              >
                {summary.workingSetsCount}
              </Text>
              {summary.warmupSetsCount > 0 && (
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  ({summary.warmupSetsCount} warm-up excluded)
                </Text>
              )}
            </View>
            <View
              style={[
                styles.statBox,
                { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
              ]}
            >
              <Text style={[typography.labelSm, { color: colors.outline }]}>Total Volume</Text>
              <Text style={[typography.titleMd, { color: colors.primary }]}>
                {volumeDisplay.toLocaleString()} {weightUnit}
              </Text>
            </View>
          </View>

          {strengthBurn && (
            <View
              style={{
                backgroundColor: colors.surfaceContainer,
                borderRadius: radius.md,
                padding: 12,
                gap: 4,
              }}
            >
              <Text style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '700' }]}>
                Active burn estimate: {strengthBurn.rangeLabel} (above resting)
              </Text>
              <Text style={[typography.labelSm, { color: colors.outline }]}>
                {strengthBurn.sourceLabel} · {strengthBurn.workingMinutesUsed} working min · not
                added to food budget
              </Text>
              {onExplainCalories && (
                <TouchableOpacity
                  onPress={() => onExplainCalories(strengthBurn)}
                  accessibilityRole="button"
                  accessibilityLabel="How strength burn is calculated"
                  style={{ minHeight: 48, justifyContent: 'center', alignSelf: 'flex-start' }}
                >
                  <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}>
                    How is this calculated?
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          )}

          <ScrollView style={{ maxHeight: 190 }}>
            {summary.prs.length > 0 ? (
              <View style={styles.prList}>
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                  New Personal Records ({summary.prs.length})
                </Text>
                {summary.prs.map((pr, idx) => (
                  <View
                    key={`${pr.exerciseId}-${pr.kind}-${idx}`}
                    style={[
                      styles.prRow,
                      { backgroundColor: colors.overlayPill, borderRadius: radius.md },
                    ]}
                  >
                    <Award color={colors.warning} size={16} />
                    <View style={{ flex: 1 }}>
                      <Text
                        style={[
                          typography.bodySm,
                          { color: colors.textPrimary, fontWeight: '700' },
                        ]}
                      >
                        {pr.exerciseName}
                      </Text>
                      <Text style={[typography.labelSm, { color: colors.primary }]}>
                        {pr.label}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            ) : (
              <Text style={[typography.bodySm, { color: colors.outline }]}>
                All working sets recorded. Consistent sessions build your next PRs.
              </Text>
            )}
          </ScrollView>

          <View style={styles.routineBox}>
            <TextInput
              value={routineName}
              onChangeText={(v) => {
                setRoutineName(v);
                setRoutineSaved(false);
              }}
              placeholder="Routine name"
              placeholderTextColor={colors.outline}
              accessibilityLabel="Routine name input"
              style={[
                styles.routineInput,
                {
                  color: colors.textPrimary,
                  borderColor: colors.outlineVariant,
                  backgroundColor: colors.surfaceContainer,
                },
              ]}
            />
            <TouchableOpacity
              onPress={() => {
                void onSaveRoutine(routineName.trim() || sessionName).then(() => {
                  setRoutineSaved(true);
                });
              }}
              accessibilityRole="button"
              accessibilityLabel="Save finished session as routine"
              style={[
                styles.routineBtn,
                {
                  borderColor: colors.primary,
                  backgroundColor: routineSaved ? colors.overlayPill : 'transparent',
                  borderRadius: radius.pill,
                },
              ]}
            >
              <BookmarkPlus color={colors.primary} size={16} />
              <Text style={[typography.labelLg, { color: colors.primary }]}>
                {routineSaved ? 'Saved' : 'Save Routine'}
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={onDone}
            accessibilityRole="button"
            accessibilityLabel="Done workout summary"
            style={[styles.doneBtn, { backgroundColor: colors.primary, borderRadius: radius.pill }]}
          >
            <Text style={[typography.titleMd, { color: colors.onPrimary, fontWeight: '800' }]}>
              Done
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: 18,
  },
  card: {
    borderWidth: 1,
    padding: 18,
    gap: 12,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 8,
  },
  statBox: {
    flex: 1,
    padding: 10,
    gap: 2,
  },
  prList: { gap: 6 },
  prRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 10,
    gap: 8,
  },
  routineBox: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  routineInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    minHeight: 48,
  },
  routineBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    minHeight: 48,
    gap: 6,
  },
  doneBtn: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
