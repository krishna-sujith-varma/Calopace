import React, { useState } from 'react';
import {
  PixelRatio,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import { Check, FileText, Minus, Plus, Trash2 } from 'lucide-react-native';
import {
  checkStrengthWeightSanity,
  displayWeightToKg,
  kgToDisplayWeight,
  stepWeightKg,
  type WeightUnit,
  type WorkoutSetType,
} from '@calopace/engine';
import { useTheme } from '../../theme';
import { GlassCard } from '../glass';
import { useAuthStore } from '../../stores/authStore';
import {
  useProgressStore,
  type WorkoutDraftExerciseCard,
  type WorkoutDraftSetRow,
} from '../../stores/userActivityStores';

const SET_TYPE_OPTIONS: Array<{ id: WorkoutSetType; label: string }> = [
  { id: 'weighted', label: 'Weighted' },
  { id: 'bodyweight', label: 'Bodyweight' },
  { id: 'bodyweight_weighted', label: '+Weight BW' },
  { id: 'assisted', label: 'Assisted (-)' },
  { id: 'timed', label: 'Timed (s)' },
  { id: 'distance_duration', label: 'Dist / Time' },
];

export interface PreviousSetDisplay {
  weightKg: number;
  reps: number;
  durationSec?: number;
  distanceKm?: number;
  setType?: WorkoutSetType;
}

interface ActiveExerciseCardProps {
  card: WorkoutDraftExerciseCard;
  weightUnit: WeightUnit;
  previousSets: PreviousSetDisplay[];
  progressionHintKg: number | null;
  progressionReason: string | null;
  onChangeSetType: (exerciseId: string, nextType: WorkoutSetType) => void;
  onChangeNote: (exerciseId: string, note: string) => void;
  onApplyProgression: (exerciseId: string, targetKg: number) => void;
  onUpdateSetRow: (
    exerciseId: string,
    localSetId: string,
    patch: Partial<WorkoutDraftSetRow>,
  ) => void;
  onToggleCompleteSet: (exerciseId: string, localSetId: string) => void;
  onAddSet: (exerciseId: string) => void;
  onDeleteSet: (exerciseId: string, localSetId: string) => void;
  onRemoveExercise: (exerciseId: string) => void;
  onSameAsLastTime?: (exerciseId: string) => void;
  onQuickLog?: (exerciseId: string) => void;
  onCompleteAll?: (exerciseId: string) => void;
}

function formatPrevious(prev: PreviousSetDisplay | undefined, unit: WeightUnit): string {
  if (!prev) return '—';
  if (prev.setType === 'timed') return `${prev.durationSec ?? prev.reps}s`;
  if (prev.setType === 'distance_duration') {
    return `${prev.distanceKm ?? 0}km • ${prev.durationSec ?? prev.reps}s`;
  }
  if (prev.setType === 'bodyweight') return `BW × ${prev.reps}`;
  const disp = kgToDisplayWeight(prev.weightKg, unit);
  return `${disp}${unit} × ${prev.reps}`;
}

export const ActiveExerciseCard: React.FC<ActiveExerciseCardProps> = ({
  card,
  weightUnit,
  previousSets,
  progressionHintKg,
  progressionReason,
  onChangeSetType,
  onChangeNote,
  onApplyProgression,
  onUpdateSetRow,
  onToggleCompleteSet,
  onAddSet,
  onDeleteSet,
  onRemoveExercise,
  onSameAsLastTime,
  onQuickLog,
  onCompleteAll,
}) => {
  const { colors, radius, typography } = useTheme();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const isNarrow360 = width < 385;
  const isExtremeFontScale = fontScale >= 1.6;
  const [showTypePicker, setShowTypePicker] = useState(false);
  const [showNote, setShowNote] = useState(card.note.length > 0);
  const [showRpe, setShowRpe] = useState(false);
  const [dismissedSanitySetIds, setDismissedSanitySetIds] = useState<Record<string, boolean>>({});
  const profileWeightKg = useAuthStore((s) => s.profile?.weight_kg ?? null);
  const latestLoggedWeightKg = useProgressStore((s) =>
    s.weightEntries.length > 0 ? s.weightEntries[s.weightEntries.length - 1]!.weightKg : null,
  );
  const currentBodyWeightKg = latestLoggedWeightKg ?? profileWeightKg;
  const previousBestKg =
    previousSets.length > 0 ? Math.max(...previousSets.map((p) => Math.abs(p.weightKg))) : null;

  const isTimed = card.setType === 'timed';
  const isDistDur = card.setType === 'distance_duration';
  const isBodyweightOnly = card.setType === 'bodyweight';
  const isAssisted = card.setType === 'assisted';

  const currentTypeLabel = SET_TYPE_OPTIONS.find((t) => t.id === card.setType)?.label ?? 'Weighted';

  const hintDisplay =
    progressionHintKg !== null ? kgToDisplayWeight(progressionHintKg, weightUnit) : null;

  return (
    <GlassCard
      tier="translucent"
      contentStyle={isNarrow360 ? styles.cardContentNarrow : styles.cardContent}
    >
      {/* Card Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerLeft}>
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {card.exerciseName}
          </Text>
          <View style={styles.headerMetaRow}>
            <TouchableOpacity
              onPress={() => setShowTypePicker((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={`Set type for ${card.exerciseName}`}
              style={[
                styles.metaPill,
                { borderColor: colors.outlineVariant, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelSm, { color: colors.primary }]}>
                {currentTypeLabel}
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowNote((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={`Note for ${card.exerciseName}`}
              style={[
                styles.metaPill,
                { borderColor: colors.outlineVariant, borderRadius: radius.pill },
              ]}
            >
              <FileText color={colors.outline} size={20} />
              <Text style={[typography.labelSm, { color: colors.outline }]}>Note</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setShowRpe((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={`Toggle RPE for ${card.exerciseName}`}
              style={[
                styles.metaPill,
                {
                  borderColor: showRpe ? colors.primary : colors.outlineVariant,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Text
                style={[typography.labelSm, { color: showRpe ? colors.primary : colors.outline }]}
              >
                RPE
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <TouchableOpacity
          onPress={() => onRemoveExercise(card.exerciseId)}
          accessibilityRole="button"
          accessibilityLabel={`Remove ${card.exerciseName} from workout`}
          style={styles.iconBtn48}
        >
          <Trash2 color={colors.error} size={18} />
        </TouchableOpacity>
      </View>

      {previousSets.length > 0 && (
        <View
          style={[
            styles.lastTimeRow,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.outlineVariant,
              borderRadius: radius.md,
            },
          ]}
        >
          <Text style={[typography.labelSm, { color: colors.textSecondary, flex: 1 }]}>
            Last time: {previousSets.length} × {formatPrevious(previousSets[0], weightUnit)}
          </Text>
          {onSameAsLastTime && (
            <TouchableOpacity
              onPress={() => onSameAsLastTime(card.exerciseId)}
              accessibilityRole="button"
              accessibilityLabel={`Same as last time for ${card.exerciseName}`}
              style={[
                styles.sameAsLastBtn,
                { backgroundColor: colors.primary, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelSm, { color: colors.onPrimary, fontWeight: '800' }]}>
                Same as last time
              </Text>
            </TouchableOpacity>
          )}
        </View>
      )}

      {progressionHintKg !== null && hintDisplay !== null && card.setType === 'weighted' && (
        <TouchableOpacity
          onPress={() => onApplyProgression(card.exerciseId, progressionHintKg)}
          accessibilityRole="button"
          accessibilityLabel={`Try ${hintDisplay} ${weightUnit} for ${card.exerciseName}`}
          style={[
            styles.tryChip,
            {
              backgroundColor: colors.overlayPill,
              borderColor: colors.primary,
              borderRadius: radius.pill,
            },
          ]}
        >
          <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700', flex: 1 }]}>
            Try {hintDisplay} {weightUnit}
            {progressionReason ? ` — ${progressionReason}` : ''}
          </Text>
        </TouchableOpacity>
      )}

      {showTypePicker && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={styles.typeRow}>
            {SET_TYPE_OPTIONS.map((opt) => {
              const active = card.setType === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  onPress={() => {
                    onChangeSetType(card.exerciseId, opt.id);
                    setShowTypePicker(false);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Select set type ${opt.label} for ${card.exerciseName}`}
                  style={[
                    styles.typeChip,
                    {
                      borderRadius: radius.pill,
                      borderColor: active ? colors.primary : colors.outlineVariant,
                      backgroundColor: active ? colors.primary : colors.surfaceContainer,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.labelSm,
                      { color: active ? colors.onPrimary : colors.textPrimary },
                    ]}
                  >
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </ScrollView>
      )}

      {showNote && (
        <TextInput
          value={card.note}
          onChangeText={(txt) => onChangeNote(card.exerciseId, txt)}
          placeholder="Form cue or equipment setting note..."
          placeholderTextColor={colors.outline}
          accessibilityLabel={`Note input for ${card.exerciseName}`}
          style={[
            styles.noteInput,
            {
              color: colors.textPrimary,
              borderColor: colors.outlineVariant,
              backgroundColor: colors.surfaceContainer,
              borderRadius: radius.sm,
            },
          ]}
        />
      )}

      {/* Sets Table Header (hidden when fontScale >= 1.6 switches rows to 2-line accessible wrap) */}
      {!isExtremeFontScale && (
        <View
          style={[
            styles.tableHeader,
            isNarrow360 && styles.tableHeaderNarrow,
            { borderBottomColor: colors.outlineVariant },
          ]}
        >
          <Text
            maxFontSizeMultiplier={1.35}
            style={[
              typography.labelSm,
              isNarrow360 ? styles.colSetNarrow : styles.colSet,
              { color: colors.outline },
            ]}
          >
            Set
          </Text>
          <Text
            maxFontSizeMultiplier={1.35}
            numberOfLines={1}
            style={[
              typography.labelSm,
              isNarrow360 ? styles.colPrevNarrow : styles.colPrev,
              { color: colors.outline },
            ]}
          >
            Prev
          </Text>
          {!isBodyweightOnly && !isTimed && (
            <Text
              maxFontSizeMultiplier={1.35}
              numberOfLines={1}
              style={[typography.labelSm, styles.colWeight, { color: colors.outline }]}
            >
              {isDistDur ? 'km' : isAssisted ? `-${weightUnit}` : weightUnit}
            </Text>
          )}
          <Text
            maxFontSizeMultiplier={1.35}
            numberOfLines={1}
            style={[typography.labelSm, styles.colReps, { color: colors.outline }]}
          >
            {isTimed || isDistDur ? 'Sec' : 'Reps'}
          </Text>
          {showRpe && (
            <Text
              maxFontSizeMultiplier={1.35}
              style={[
                typography.labelSm,
                isNarrow360 ? styles.colRpeNarrow : styles.colRpe,
                { color: colors.outline },
              ]}
            >
              RPE
            </Text>
          )}
          <Text
            maxFontSizeMultiplier={1.35}
            style={[
              typography.labelSm,
              isNarrow360 ? styles.colCheckNarrow : styles.colCheck,
              { color: colors.outline },
            ]}
          >
            ✓
          </Text>
        </View>
      )}

      {/* Set Rows */}
      <View style={styles.setsList}>
        {card.sets.map((row, idx) => {
          const workingIndex = card.sets.slice(0, idx + 1).filter((r) => !r.isWarmup).length;
          const setBadge = row.isWarmup ? 'W' : String(workingIndex);
          const prevLabel = formatPrevious(previousSets[idx], weightUnit);
          const dispWeight = kgToDisplayWeight(row.weightKg, weightUnit);

          const renderWeightGroup = () => (
            <View style={[styles.numGroup, isExtremeFontScale && styles.accessibleInputCol]}>
              {isExtremeFontScale && (
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  {isDistDur ? 'km' : isAssisted ? `-${weightUnit}` : weightUnit}
                </Text>
              )}
              <View style={styles.numInnerRow}>
                <TouchableOpacity
                  onPress={() => {
                    if (isDistDur) {
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        distanceKm: Math.max(0, Math.round((row.distanceKm - 0.5) * 10) / 10),
                      });
                    } else {
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        weightKg: stepWeightKg(row.weightKg, weightUnit, -1, card.setType),
                      });
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease weight set ${idx + 1} ${card.exerciseName}`}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  style={isNarrow360 ? styles.miniStepNarrow : styles.miniStep}
                >
                  <Minus color={colors.outline} size={13} />
                </TouchableOpacity>
                <TextInput
                  value={String(isDistDur ? row.distanceKm : dispWeight)}
                  onChangeText={(txt) => {
                    const parsed = Number.parseFloat(txt);
                    if (!Number.isFinite(parsed)) return;
                    if (isDistDur) {
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        distanceKm: Math.max(0, parsed),
                      });
                    } else {
                      const signed = isAssisted && parsed > 0 ? -parsed : parsed;
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        weightKg: displayWeightToKg(signed, weightUnit),
                      });
                    }
                  }}
                  keyboardType="numbers-and-punctuation"
                  selectTextOnFocus
                  accessibilityLabel={`Weight set ${idx + 1} ${card.exerciseName}`}
                  style={[
                    styles.cellInput,
                    isNarrow360 && styles.cellInputNarrow,
                    { color: colors.textPrimary, borderColor: colors.outlineVariant },
                  ]}
                />
                <TouchableOpacity
                  onPress={() => {
                    if (isDistDur) {
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        distanceKm: Math.round((row.distanceKm + 0.5) * 10) / 10,
                      });
                    } else {
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        weightKg: stepWeightKg(row.weightKg, weightUnit, 1, card.setType),
                      });
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase weight set ${idx + 1} ${card.exerciseName}`}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  style={isNarrow360 ? styles.miniStepNarrow : styles.miniStep}
                >
                  <Plus color={colors.outline} size={13} />
                </TouchableOpacity>
              </View>
            </View>
          );

          const renderRepsGroup = () => (
            <View style={[styles.numGroupReps, isExtremeFontScale && styles.accessibleInputCol]}>
              {isExtremeFontScale && (
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  {isTimed || isDistDur ? 'Sec' : 'Reps'}
                </Text>
              )}
              <View style={styles.numInnerRow}>
                <TouchableOpacity
                  onPress={() => {
                    if (isTimed || isDistDur) {
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        durationSec: Math.max(5, row.durationSec - 5),
                      });
                    } else {
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        reps: Math.max(1, row.reps - 1),
                      });
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Decrease reps set ${idx + 1} ${card.exerciseName}`}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  style={isNarrow360 ? styles.miniStepNarrow : styles.miniStep}
                >
                  <Minus color={colors.outline} size={13} />
                </TouchableOpacity>
                <TextInput
                  value={String(isTimed || isDistDur ? row.durationSec : row.reps)}
                  onChangeText={(txt) => {
                    const parsed = Number.parseInt(txt, 10);
                    if (!Number.isFinite(parsed) || parsed < 0) return;
                    if (isTimed || isDistDur) {
                      onUpdateSetRow(card.exerciseId, row.localId, { durationSec: parsed });
                    } else {
                      onUpdateSetRow(card.exerciseId, row.localId, { reps: parsed });
                    }
                  }}
                  keyboardType="number-pad"
                  selectTextOnFocus
                  accessibilityLabel={`Reps set ${idx + 1} ${card.exerciseName}`}
                  style={[
                    styles.cellInput,
                    isNarrow360 && styles.cellInputNarrow,
                    { color: colors.textPrimary, borderColor: colors.outlineVariant },
                  ]}
                />
                <TouchableOpacity
                  onPress={() => {
                    if (isTimed || isDistDur) {
                      onUpdateSetRow(card.exerciseId, row.localId, {
                        durationSec: row.durationSec + 5,
                      });
                    } else {
                      onUpdateSetRow(card.exerciseId, row.localId, { reps: row.reps + 1 });
                    }
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Increase reps set ${idx + 1} ${card.exerciseName}`}
                  hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                  style={isNarrow360 ? styles.miniStepNarrow : styles.miniStep}
                >
                  <Plus color={colors.outline} size={13} />
                </TouchableOpacity>
              </View>
            </View>
          );

          if (isExtremeFontScale) {
            return (
              <View
                key={row.localId}
                testID="set-row-accessible-wrap"
                style={[
                  styles.setRowAccessible,
                  {
                    backgroundColor: row.completed ? `${colors.success}18` : 'transparent',
                    borderColor: colors.outlineVariant,
                    borderRadius: radius.sm,
                  },
                ]}
              >
                <View style={styles.accessibleTopLine}>
                  <TouchableOpacity
                    onPress={() =>
                      onUpdateSetRow(card.exerciseId, row.localId, { isWarmup: !row.isWarmup })
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Toggle warm-up for set ${idx + 1} of ${card.exerciseName}`}
                    style={[
                      styles.setNumBadge,
                      {
                        backgroundColor: row.isWarmup ? colors.warning : colors.surfaceContainer,
                        borderColor: colors.outlineVariant,
                        borderRadius: radius.sm,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        typography.labelSm,
                        {
                          color: row.isWarmup ? colors.textInverse : colors.textPrimary,
                          fontWeight: '800',
                        },
                      ]}
                    >
                      {setBadge}
                    </Text>
                  </TouchableOpacity>

                  <Text
                    style={[typography.bodySm, { color: colors.outline, flex: 1 }]}
                    numberOfLines={2}
                  >
                    Prev: {prevLabel}
                  </Text>

                  <TouchableOpacity
                    onPress={() => onToggleCompleteSet(card.exerciseId, row.localId)}
                    accessibilityRole="button"
                    accessibilityLabel={`Complete set ${idx + 1} of ${card.exerciseName}`}
                    accessibilityState={{ checked: row.completed }}
                    style={[
                      styles.checkBtn48,
                      {
                        backgroundColor: row.completed ? colors.success : colors.surfaceContainer,
                        borderColor: row.completed ? colors.success : colors.outlineVariant,
                        borderRadius: radius.md,
                      },
                    ]}
                  >
                    <Check color={row.completed ? colors.textInverse : colors.outline} size={20} />
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => onDeleteSet(card.exerciseId, row.localId)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete set ${idx + 1} of ${card.exerciseName}`}
                    style={styles.delSetBtn}
                  >
                    <Trash2 color={colors.outline} size={20} />
                  </TouchableOpacity>
                </View>

                <View style={styles.accessibleBottomLine}>
                  {!isBodyweightOnly && !isTimed && renderWeightGroup()}
                  {renderRepsGroup()}
                  {showRpe && (
                    <View style={{ minWidth: 54 }}>
                      <Text style={[typography.labelSm, { color: colors.outline }]}>RPE</Text>
                      <TextInput
                        value={row.rpe !== undefined && row.rpe !== null ? String(row.rpe) : ''}
                        onChangeText={(txt) => {
                          const parsed = Number.parseFloat(txt);
                          onUpdateSetRow(card.exerciseId, row.localId, {
                            rpe: Number.isFinite(parsed) ? Math.min(10, Math.max(5, parsed)) : null,
                          });
                        }}
                        placeholder="-"
                        placeholderTextColor={colors.outline}
                        keyboardType="decimal-pad"
                        accessibilityLabel={`RPE set ${idx + 1} ${card.exerciseName}`}
                        style={[
                          styles.rpeInputAccessible,
                          { color: colors.textPrimary, borderColor: colors.outlineVariant },
                        ]}
                      />
                    </View>
                  )}
                </View>
              </View>
            );
          }

          return (
            <View
              key={row.localId}
              style={[
                styles.setRow,
                isNarrow360 && styles.setRowNarrow,
                {
                  backgroundColor: row.completed ? `${colors.success}18` : 'transparent',
                  borderRadius: radius.sm,
                },
              ]}
            >
              {/* Warm-up toggle on Set badge */}
              <TouchableOpacity
                onPress={() =>
                  onUpdateSetRow(card.exerciseId, row.localId, { isWarmup: !row.isWarmup })
                }
                accessibilityRole="button"
                accessibilityLabel={`Toggle warm-up for set ${idx + 1} of ${card.exerciseName}`}
                style={[
                  isNarrow360 ? styles.setNumBadgeNarrow : styles.setNumBadge,
                  {
                    backgroundColor: row.isWarmup ? colors.warning : colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                    borderRadius: radius.sm,
                  },
                ]}
              >
                <Text
                  maxFontSizeMultiplier={1.35}
                  style={[
                    typography.labelSm,
                    {
                      color: row.isWarmup ? colors.textInverse : colors.textPrimary,
                      fontWeight: '800',
                    },
                  ]}
                >
                  {setBadge}
                </Text>
              </TouchableOpacity>

              <Text
                maxFontSizeMultiplier={1.3}
                style={[
                  typography.bodySm,
                  isNarrow360 ? styles.colPrevNarrow : styles.colPrev,
                  { color: colors.outline },
                ]}
                numberOfLines={1}
              >
                {prevLabel}
              </Text>

              {/* Weight / Distance / Assist */}
              {!isBodyweightOnly && !isTimed && renderWeightGroup()}

              {/* Reps or Duration Sec */}
              {renderRepsGroup()}

              {showRpe && (
                <TextInput
                  maxFontSizeMultiplier={1.35}
                  value={row.rpe !== undefined && row.rpe !== null ? String(row.rpe) : ''}
                  onChangeText={(txt) => {
                    const parsed = Number.parseFloat(txt);
                    onUpdateSetRow(card.exerciseId, row.localId, {
                      rpe: Number.isFinite(parsed) ? Math.min(10, Math.max(5, parsed)) : null,
                    });
                  }}
                  placeholder="-"
                  placeholderTextColor={colors.outline}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`RPE set ${idx + 1} ${card.exerciseName}`}
                  style={[
                    isNarrow360 ? styles.rpeInputNarrow : styles.rpeInput,
                    { color: colors.textPrimary, borderColor: colors.outlineVariant },
                  ]}
                />
              )}

              {/* Checkmark button (>=44x48 dp + hitSlop at 360dp, 48x48 on standard screens) */}
              <TouchableOpacity
                onPress={() => onToggleCompleteSet(card.exerciseId, row.localId)}
                accessibilityRole="button"
                accessibilityLabel={`Complete set ${idx + 1} of ${card.exerciseName}`}
                accessibilityState={{ checked: row.completed }}
                hitSlop={{ top: 4, bottom: 4, left: 4, right: 4 }}
                style={[
                  isNarrow360 ? styles.checkBtnNarrow : styles.checkBtn48,
                  {
                    backgroundColor: row.completed ? colors.success : colors.surfaceContainer,
                    borderColor: row.completed ? colors.success : colors.outlineVariant,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <Check color={row.completed ? colors.textInverse : colors.outline} size={18} />
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => onDeleteSet(card.exerciseId, row.localId)}
                accessibilityRole="button"
                accessibilityLabel={`Delete set ${idx + 1} of ${card.exerciseName}`}
                hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                style={isNarrow360 ? styles.delSetBtnNarrow : styles.delSetBtn}
              >
                <Trash2 color={colors.outline} size={14} />
              </TouchableOpacity>
            </View>
          );
        })}
      </View>

      {card.sets.map((r, idx) => {
        if (dismissedSanitySetIds[r.localId] || isBodyweightOnly || isTimed || isDistDur) {
          return null;
        }
        const check = checkStrengthWeightSanity({
          weightKg: Math.abs(r.weightKg),
          previousBestKg,
          bodyWeightKg: currentBodyWeightKg,
        });
        if (check.status !== 'warn' || !check.suggestedKg) return null;
        return (
          <View
            key={`sanity-${r.localId}`}
            style={{
              backgroundColor: colors.surfaceContainer,
              borderRadius: radius.md,
              padding: 10,
              gap: 8,
              marginTop: 8,
            }}
          >
            <Text style={[typography.bodySm, { color: colors.textPrimary }]}>
              Set {idx + 1}: {check.message}
            </Text>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                onPress={() => {
                  const signed = isAssisted ? -check.suggestedKg! : check.suggestedKg!;
                  onUpdateSetRow(card.exerciseId, r.localId, { weightKg: signed });
                  setDismissedSanitySetIds((prev) => ({ ...prev, [r.localId]: true }));
                }}
                accessibilityRole="button"
                accessibilityLabel={`Use suggested weight ${check.suggestedKg} kg for set ${idx + 1}`}
                style={{
                  minHeight: 48,
                  paddingHorizontal: 14,
                  borderRadius: radius.pill,
                  backgroundColor: colors.primary,
                  justifyContent: 'center',
                }}
              >
                <Text style={[typography.labelSm, { color: colors.onPrimary, fontWeight: '700' }]}>
                  Use {check.suggestedKg} kg
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => setDismissedSanitySetIds((prev) => ({ ...prev, [r.localId]: true }))}
                accessibilityRole="button"
                accessibilityLabel={`Keep entered weight for set ${idx + 1}`}
                style={{
                  minHeight: 48,
                  paddingHorizontal: 14,
                  borderRadius: radius.pill,
                  borderWidth: 1,
                  borderColor: colors.outlineVariant,
                  justifyContent: 'center',
                }}
              >
                <Text style={[typography.labelSm, { color: colors.textSecondary }]}>Keep it</Text>
              </TouchableOpacity>
            </View>
          </View>
        );
      })}

      {/* Add Set / Quick Log / Complete All */}
      <View style={styles.footerActionsRow}>
        <TouchableOpacity
          onPress={() => onAddSet(card.exerciseId)}
          accessibilityRole="button"
          accessibilityLabel={`Add set to ${card.exerciseName}`}
          style={[
            styles.addSetBtn,
            {
              flex: 1,
              borderColor: colors.outlineVariant,
              backgroundColor: colors.surfaceContainer,
              borderRadius: radius.pill,
            },
          ]}
        >
          <Plus color={colors.primary} size={15} />
          <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
            Add Set
          </Text>
        </TouchableOpacity>
        {onQuickLog && (
          <TouchableOpacity
            onPress={() => onQuickLog(card.exerciseId)}
            accessibilityRole="button"
            accessibilityLabel={`Quick log ${card.exerciseName}`}
            style={[
              styles.addSetBtn,
              {
                flex: 1,
                borderColor: colors.outlineVariant,
                backgroundColor: colors.surfaceContainer,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Text style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '700' }]}>
              Quick log
            </Text>
          </TouchableOpacity>
        )}
        {onCompleteAll && card.sets.some((s) => !s.completed) && (
          <TouchableOpacity
            onPress={() => onCompleteAll(card.exerciseId)}
            accessibilityRole="button"
            accessibilityLabel={`Complete all sets for ${card.exerciseName}`}
            style={[
              styles.addSetBtn,
              {
                flex: 1,
                borderColor: colors.primary,
                backgroundColor: colors.overlayPill,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '800' }]}>
              Complete all
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  cardContent: { padding: 14, gap: 10 },
  cardContentNarrow: { padding: 10, gap: 8 },
  headerRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 12 },
  headerLeft: { flex: 1, minWidth: 160 },
  headerMetaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 6 },
  metaPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 48,
    gap: 8,
  },
  iconBtn48: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  tryChip: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
    minHeight: 48,
    gap: 8,
  },
  typeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, paddingVertical: 4 },
  typeChip: {
    borderWidth: 1,
    paddingHorizontal: 12,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noteInput: { borderWidth: 1, paddingHorizontal: 10, minHeight: 44, paddingVertical: 8 },
  tableHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    paddingBottom: 4,
    gap: 4,
  },
  tableHeaderNarrow: {
    gap: 2,
  },
  colSet: { width: 32, textAlign: 'center' },
  colSetNarrow: { width: 28, textAlign: 'center' },
  colPrev: { width: 64, fontSize: 11 },
  colPrevNarrow: { width: 44, fontSize: 10 },
  colWeight: { flex: 1.15, textAlign: 'center' },
  colReps: { flex: 1.05, textAlign: 'center' },
  colRpe: { width: 34, textAlign: 'center' },
  colRpeNarrow: { width: 30, textAlign: 'center' },
  colCheck: { width: 48, textAlign: 'center' },
  colCheckNarrow: { width: 44, textAlign: 'center' },
  setsList: { gap: 6 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingVertical: 2 },
  setRowNarrow: { gap: 2 },
  setRowAccessible: {
    borderWidth: 1,
    padding: 8,
    gap: 8,
  },
  accessibleTopLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  accessibleBottomLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  accessibleInputCol: {
    flex: 1,
    minWidth: 110,
    gap: 2,
  },
  setNumBadge: {
    width: 32,
    minHeight: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setNumBadgeNarrow: {
    width: 28,
    minHeight: 42,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  numGroup: { flex: 1.15 },
  numGroupReps: { flex: 1.05 },
  numInnerRow: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  miniStep: { width: 22, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  miniStepNarrow: { width: 18, minHeight: 42, alignItems: 'center', justifyContent: 'center' },
  cellInput: {
    flex: 1,
    minWidth: 34,
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 40,
    textAlign: 'center',
    fontWeight: '700',
    paddingHorizontal: 2,
    paddingVertical: 4,
  },
  cellInputNarrow: {
    minWidth: 30,
  },
  rpeInput: {
    width: 34,
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 40,
    textAlign: 'center',
    paddingVertical: 4,
  },
  rpeInputNarrow: {
    width: 30,
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 40,
    textAlign: 'center',
    paddingVertical: 4,
  },
  rpeInputAccessible: {
    width: 56,
    borderWidth: 1,
    borderRadius: 8,
    minHeight: 44,
    textAlign: 'center',
    paddingVertical: 6,
  },
  checkBtn48: {
    width: 48,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBtnNarrow: {
    width: 44,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  delSetBtn: { width: 24, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  delSetBtnNarrow: { width: 20, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  addSetBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 12,
    gap: 8,
  },
  footerActionsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  lastTimeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 12,
  },
  sameAsLastBtn: {
    minHeight: 40,
    paddingHorizontal: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
