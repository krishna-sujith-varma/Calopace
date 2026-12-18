import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Image, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { ShieldCheck, Trash2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  adaptByWeighInCadence,
  allocateMacros,
  computeActivityProgressSummary,
  computeNutritionProgressSummary,
  computeStrengthProgressSummary,
  computeTrainingProgressSummary,
  computeWeightProgressSummary,
  estimateActivityCaloriesBurned,
  kgToDisplayWeight,
  type ActivityCalorieEstimateResult,
  type ProgressRangeKey,
} from '@calopace/engine';
import { GlassCard, GlassSurface } from '@/components/glass';
import { CircularAddButton } from '@/components/ui/CircularAddButton';
import { ProgressChart } from '@/components/ui/ProgressChart';
import { Screen } from '@/components/ui/Screen';
import { SyncStatusPill } from '@/components/ui/SyncStatusPill';
import { UndoToastBanner } from '@/components/ui/UndoToastBanner';
import { CalorieMethodModal } from '@/components/workout/CalorieMethodModal';
import { getCuratedExerciseById } from '@/lib/exerciseSearch';
import { getHealthStepStatus } from '@/lib/health';
import { persistAdaptedTargets } from '@/lib/sessionData';
import {
  deleteBodyMeasurementOffline,
  deletePrivatePhotoOffline,
  deleteWeightLogOffline,
  loadAllUserActivityFromLocalDb,
  logStepsOffline,
  logWeeklyCheckInOffline,
  logWeightOffline,
  restoreDeletedRecordOffline,
  saveBodyMeasurementOffline,
  savePrivatePhotoOffline,
} from '@/lib/syncEngine';
import { computeWeeklyTrendWeights, getLocalDayString } from '@/lib/syncTypes';
import { useAuthStore } from '@/stores/authStore';
import { useTodayStore } from '@/stores/todayStore';
import { useProgressStore, useWorkoutStore } from '@/stores/userActivityStores';
import { useTheme } from '@/theme';

type PhotoAngle = 'front' | 'side' | 'back';
type RatingValue = 1 | 2 | 3 | 4 | 5;

const RANGE_OPTIONS: Array<{ id: ProgressRangeKey; label: string }> = [
  { id: '4w', label: '4 weeks' },
  { id: '12w', label: '12 weeks' },
  { id: '6m', label: '6 months' },
  { id: 'all', label: 'All' },
];

export default function ProgressScreen() {
  const { colors, radius, typography, reduceMotion } = useTheme();
  const {
    sensitiveMode,
    safetyStatus,
    allowsCalorieTargets,
    allowsWeightTargets,
    profile,
    consents,
    user,
  } = useAuthStore();
  const { calorieTarget, proteinTarget, waterTargetMl, stepTarget, setTargets } = useTodayStore();
  const {
    weightEntries,
    checkIns,
    appliedCheckIn,
    allFoodLogs,
    stepEntries,
    bodyMeasurements,
    privatePhotos,
    setAppliedCheckIn,
  } = useProgressStore();
  const { recentSessions, allHistoricalSets, cardioLogs, customExercises, weightUnit } =
    useWorkoutStore();

  const hideWeightAndCalories =
    sensitiveMode ||
    safetyStatus === 'blocked' ||
    !allowsCalorieTargets ||
    !allowsWeightTargets ||
    Boolean(profile?.eating_disorder_history) ||
    calorieTarget === null;

  const [range, setRange] = useState<ProgressRangeKey>('4w');
  const [selectedStrengthExerciseId, setSelectedStrengthExerciseId] = useState<string | null>(null);
  const [photoAngle, setPhotoAngle] = useState<PhotoAngle>('front');
  const [weightInput, setWeightInput] = useState(
    profile?.weight_kg ? String(profile.weight_kg) : '',
  );
  const [waistInput, setWaistInput] = useState('');
  const [chestInput, setChestInput] = useState('');
  const [armInput, setArmInput] = useState('');
  const [stepsInput, setStepsInput] = useState('');
  const [adherencePct, setAdherencePct] = useState(85);
  const [energyRating, setEnergyRating] = useState<RatingValue>(4);
  const [hungerRating, setHungerRating] = useState<RatingValue>(2);
  const [sorenessRating, setSorenessRating] = useState<RatingValue>(2);
  const [lastDeletedWeight, setLastDeletedWeight] = useState<{ id: string; day: string } | null>(
    null,
  );
  const [methodModalEstimate, setMethodModalEstimate] =
    useState<ActivityCalorieEstimateResult | null>(null);

  useEffect(() => {
    if (user?.id) {
      void loadAllUserActivityFromLocalDb(user.id);
    }
  }, [user?.id]);

  const todayDay = getLocalDayString();
  const sex = profile?.sex ?? 'male';
  const goal = profile?.goal ?? 'fat_loss';
  const currentWeightKg =
    weightEntries[weightEntries.length - 1]?.weightKg ?? profile?.weight_kg ?? 70;

  const trend = useMemo(
    () => computeWeeklyTrendWeights(weightEntries, profile?.weight_kg ?? null, todayDay),
    [weightEntries, profile?.weight_kg, todayDay],
  );

  const exerciseMetaById = useMemo(() => {
    const map: Record<string, { name: string; primaryMuscle: string }> = {};
    for (const s of allHistoricalSets) {
      if (!s.exerciseId || map[s.exerciseId]) continue;
      const meta = getCuratedExerciseById(s.exerciseId, customExercises);
      map[s.exerciseId] = {
        name: meta?.displayName ?? meta?.name ?? s.exerciseId.replace(/[_-]+/g, ' ').trim(),
        primaryMuscle: meta?.primary_muscle ?? 'Other',
      };
    }
    return map;
  }, [allHistoricalSets, customExercises]);

  const weightSummary = useMemo(
    () =>
      computeWeightProgressSummary({
        entries: weightEntries,
        goalKg: profile?.target_weight_kg ?? null,
        range,
        referenceDay: todayDay,
        hidden: hideWeightAndCalories,
      }),
    [weightEntries, profile?.target_weight_kg, range, todayDay, hideWeightAndCalories],
  );

  const trainingSummary = useMemo(
    () =>
      computeTrainingProgressSummary({
        sessions: recentSessions,
        sets: allHistoricalSets,
        exerciseMetaById,
        cardioDays: cardioLogs.map((c) => c.day),
        targetPerWeek: profile?.training_days_per_week ?? 3,
        range,
        referenceDay: todayDay,
      }),
    [
      recentSessions,
      allHistoricalSets,
      exerciseMetaById,
      cardioLogs,
      profile?.training_days_per_week,
      range,
      todayDay,
    ],
  );

  const strengthSummary = useMemo(
    () =>
      computeStrengthProgressSummary({
        sessions: recentSessions,
        sets: allHistoricalSets,
        exerciseMetaById,
        range,
        referenceDay: todayDay,
      }),
    [recentSessions, allHistoricalSets, exerciseMetaById, range, todayDay],
  );

  const activeStrengthExercise = useMemo(() => {
    if (strengthSummary.exercises.length === 0) return null;
    if (selectedStrengthExerciseId) {
      const found = strengthSummary.exercises.find(
        (e) => e.exerciseId === selectedStrengthExerciseId,
      );
      if (found) return found;
    }
    return strengthSummary.exercises[0]!;
  }, [strengthSummary.exercises, selectedStrengthExerciseId]);

  const nutritionSummary = useMemo(
    () =>
      computeNutritionProgressSummary({
        foodLogs: allFoodLogs,
        calorieTarget,
        proteinTargetG: proteinTarget,
        referenceDay: todayDay,
        hidden: hideWeightAndCalories,
      }),
    [allFoodLogs, calorieTarget, proteinTarget, todayDay, hideWeightAndCalories],
  );

  const strengthBurns = useMemo(() => {
    if (hideWeightAndCalories) return [];
    const workingCountBySession = new Map<string, number>();
    for (const s of allHistoricalSets) {
      if (!s.sessionId || s.isWarmup) continue;
      workingCountBySession.set(s.sessionId, (workingCountBySession.get(s.sessionId) ?? 0) + 1);
    }
    return recentSessions
      .filter((sess) => Boolean(sess.completedAt))
      .map((sess) => {
        const setsCount = workingCountBySession.get(sess.id) ?? 0;
        if (setsCount === 0) return null;
        const startMs = Date.parse(sess.startedAt);
        const endMs = sess.completedAt ? Date.parse(sess.completedAt) : startMs;
        const durMin =
          Number.isFinite(startMs) && Number.isFinite(endMs)
            ? Math.max(5, Math.round((endMs - startMs) / 60_000))
            : Math.max(5, setsCount * 3);
        const est = estimateActivityCaloriesBurned({
          activityType: 'strength',
          durationMinutes: durMin,
          weightKg: currentWeightKg,
          workingSetsCount: setsCount,
          intensity: 'moderate',
        });
        return {
          day: sess.startedAt.slice(0, 10),
          estimatedCalories: est.estimatedCalories,
          minCalories: est.minCalories,
          maxCalories: est.maxCalories,
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);
  }, [hideWeightAndCalories, recentSessions, allHistoricalSets, currentWeightKg]);

  const activitySummary = useMemo(
    () =>
      computeActivityProgressSummary({
        stepEntries,
        stepTarget,
        cardioLogs,
        strengthBurns,
        range,
        referenceDay: todayDay,
        hideCalories: hideWeightAndCalories,
      }),
    [stepEntries, stepTarget, cardioLogs, strengthBurns, range, todayDay, hideWeightAndCalories],
  );

  const waistPoints = useMemo(() => {
    const withWaist = weightEntries.filter((w) => typeof w.waistCm === 'number' && w.waistCm > 0);
    return withWaist.map((w) => ({
      day: w.day,
      label: w.day.slice(5),
      value: w.waistCm!,
    }));
  }, [weightEntries]);

  const weighInFrequency = profile?.weigh_in_frequency ?? 'weekly';
  const latestCheckinDay = checkIns[0]?.day;
  const daysSinceLastAdaptation = latestCheckinDay
    ? Math.max(0, Math.round((Date.parse(todayDay) - Date.parse(latestCheckinDay)) / 86_400_000))
    : undefined;

  const adaptation = useMemo(() => {
    if (hideWeightAndCalories || calorieTarget === null) {
      return null;
    }
    return adaptByWeighInCadence({
      frequency: weighInFrequency,
      entries: weightEntries.map((w) => ({ day: w.day, weightKg: w.weightKg })),
      referenceDay: todayDay,
      previousCalories: calorieTarget,
      goal,
      sex,
      energyRating,
      hungerRating,
      sorenessRating,
      adherencePercent: adherencePct,
      allowsCalorieTargets,
      allowsWeightTargets,
      sensitiveMode,
      eatingDisorderHistory: Boolean(profile?.eating_disorder_history),
      daysSinceLastAdaptation,
    });
  }, [
    hideWeightAndCalories,
    weighInFrequency,
    weightEntries,
    todayDay,
    calorieTarget,
    goal,
    sex,
    energyRating,
    hungerRating,
    sorenessRating,
    adherencePct,
    allowsCalorieTargets,
    allowsWeightTargets,
    sensitiveMode,
    profile?.eating_disorder_history,
    daysSinceLastAdaptation,
  ]);

  const handleLogWeight = async () => {
    if (!consents.health_data) {
      Alert.alert(
        'Consent Required',
        'Health Data consent is withdrawn. Re-enable it in Me -> Privacy Consents to log weight.',
      );
      return;
    }
    const parsedWeight = Number.parseFloat(weightInput);
    if (!Number.isFinite(parsedWeight) || parsedWeight < 25 || parsedWeight > 300) {
      Alert.alert('Invalid Weight', 'Enter a weight between 25 and 300 kg.');
      return;
    }
    const parsedWaist = waistInput.trim() ? Number.parseFloat(waistInput) : null;
    if (
      parsedWaist !== null &&
      (!Number.isFinite(parsedWaist) || parsedWaist < 40 || parsedWaist > 220)
    ) {
      Alert.alert('Invalid Waist', 'Enter a waist measurement between 40 and 220 cm.');
      return;
    }

    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (user?.id) {
      await logWeightOffline({
        userId: user.id,
        weightKg: parsedWeight,
        waistCm: parsedWaist,
      });
      setAppliedCheckIn(false);
    }
  };

  const handleLogSteps = async () => {
    if (!user?.id) return;
    const parsed = Number.parseInt(stepsInput, 10);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 100_000) {
      await logStepsOffline({ userId: user.id, steps: parsed, source: 'manual' });
      setStepsInput('');
      return;
    }
    const status = await getHealthStepStatus();
    if (status.stepsToday > 0) {
      await logStepsOffline({
        userId: user.id,
        steps: status.stepsToday,
        source: status.platform === 'health_connect' ? 'health_connect' : 'healthkit',
      });
    } else {
      Alert.alert('Enter steps', 'Type today’s step count or connect Health Connect in Me.');
    }
  };

  const handleSaveMeasurements = async () => {
    if (!user?.id) return;
    const chestCm = chestInput.trim() ? Number.parseFloat(chestInput) : null;
    const armCm = armInput.trim() ? Number.parseFloat(armInput) : null;
    if ((chestCm === null || chestCm <= 0) && (armCm === null || armCm <= 0)) {
      Alert.alert('Add a measurement', 'Enter Chest cm or Arm cm to save.');
      return;
    }
    await saveBodyMeasurementOffline({ userId: user.id, chestCm, armCm });
    setChestInput('');
    setArmInput('');
  };

  const handleAddPrivatePhoto = async () => {
    if (!user?.id) return;
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          'Photos permission needed',
          'Allow photo library access to save a private on-device check-in photo.',
        );
        return;
      }
      const picked = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        quality: 0.7,
      });
      if (!picked.canceled && picked.assets[0]?.uri) {
        await savePrivatePhotoOffline({
          userId: user.id,
          angle: photoAngle,
          uri: picked.assets[0].uri,
        });
      }
    } catch {
      Alert.alert('Unable to open library', 'Try again on your phone when photos access is ready.');
    }
  };

  const handleApplyAdjustment = async () => {
    if (
      !adaptation ||
      !adaptation.eligibleForAdjustment ||
      adaptation.newCalories === null ||
      trend.currentTrendKg === null ||
      !consents.health_data
    ) {
      if (!consents.health_data) {
        Alert.alert(
          'Consent Required',
          'Health Data consent is withdrawn. Re-enable it in Me -> Privacy Consents to save check-ins.',
        );
      }
      return;
    }
    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);

    const latestWithWaist = [...weightEntries].reverse().find((w) => w.waistCm != null);
    const updatedMacros = allocateMacros(adaptation.newCalories, trend.currentTrendKg, goal);
    const nextTargets = {
      calories: adaptation.newCalories,
      protein: updatedMacros.proteinGrams,
      carbs: updatedMacros.carbsGrams,
      fat: updatedMacros.fatGrams,
      water: waterTargetMl,
      steps: stepTarget,
    };

    if (user?.id) {
      await logWeeklyCheckInOffline({
        userId: user.id,
        weightKg: trend.currentTrendKg,
        waistCm: latestWithWaist?.waistCm ?? null,
        energyRating,
        hungerRating,
        sorenessRating,
        adherencePercent: adherencePct,
        previousCalories: calorieTarget,
        proposedCalories: adaptation.newCalories,
        accepted: true,
        reason: adaptation.reason ?? 'Cadence check-in saved',
      });
      await persistAdaptedTargets(user.id, nextTargets);
    } else {
      setTargets(nextTargets);
    }
    setAppliedCheckIn(true);
  };

  const displayUnit = weightUnit;
  const weightChartRawPoints = weightSummary.rawPoints.map((p) => ({
    day: p.day,
    label: p.label,
    value: kgToDisplayWeight(p.kg, displayUnit),
  }));
  const weightChart7dPoints = weightSummary.rolling7dPoints.map((p) => ({
    day: p.day,
    label: p.label,
    value: kgToDisplayWeight(p.kg, displayUnit),
  }));
  const weightGoalDisplay =
    weightSummary.goalKg !== null ? kgToDisplayWeight(weightSummary.goalKg, displayUnit) : null;

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={{ gap: 2 }}>
          <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>Progress</Text>
          <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
            {weightEntries.length > 0 || recentSessions.length > 0
              ? 'From your logs'
              : 'Ready for your first log'}
          </Text>
        </View>
        <SyncStatusPill compact />
      </View>

      {/* Range Selector: 4 weeks, 12 weeks, 6 months, All */}
      <View style={styles.rangeRow}>
        {RANGE_OPTIONS.map((opt) => {
          const active = range === opt.id;
          return (
            <TouchableOpacity
              key={opt.id}
              onPress={() => setRange(opt.id)}
              accessibilityRole="button"
              accessibilityLabel={`Range ${opt.label}`}
              accessibilityState={{ selected: active }}
              style={[
                styles.rangePill,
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
                  { color: active ? colors.onPrimary : colors.textPrimary, fontWeight: '700' },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {hideWeightAndCalories && (
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.sensitiveBox}>
          <ShieldCheck color={colors.primary} size={22} />
          <View style={{ flex: 1 }}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              Training & Habit Progress
            </Text>
            <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
              Weight and calorie figures are hidden for your safety settings. Your workouts,
              strength, and steps stay visible below.
            </Text>
          </View>
        </GlassSurface>
      )}

      {/* 1. WEIGHT (hidden for blocked or sensitive users) */}
      {!hideWeightAndCalories && (
        <GlassCard
          tier="translucent"
          title="1. Weight"
          badge={
            trend.currentTrendKg !== null && trend.previousTrendKg !== null
              ? `${trend.previousTrendKg} → ${trend.currentTrendKg} kg`
              : `${weightSummary.weighInCount} weigh-in${weightSummary.weighInCount === 1 ? '' : 's'}`
          }
        >
          <View style={styles.metricsWrap}>
            <View style={styles.metricCell}>
              <Text style={[typography.labelSm, { color: colors.outline }]}>7-day average</Text>
              <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
                {weightSummary.average7dKg !== null
                  ? `${kgToDisplayWeight(weightSummary.average7dKg, displayUnit)} ${displayUnit}`
                  : '—'}
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[typography.labelSm, { color: colors.outline }]}>
                Change since start
              </Text>
              <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
                {weightSummary.changeSinceStartKg !== null
                  ? `${weightSummary.changeSinceStartKg > 0 ? '+' : ''}${kgToDisplayWeight(weightSummary.changeSinceStartKg, displayUnit)} ${displayUnit}`
                  : '—'}
              </Text>
            </View>
            <View style={styles.metricCell}>
              <Text style={[typography.labelSm, { color: colors.outline }]}>Weigh-ins</Text>
              <Text
                testID="weight-count-value"
                style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}
              >
                {weightSummary.weighInCount}
              </Text>
            </View>
          </View>

          <ProgressChart
            points={weightChartRawPoints}
            secondaryPoints={weightChart7dPoints}
            unit={displayUnit}
            goalValue={weightGoalDisplay}
            goalLabel={
              weightGoalDisplay !== null ? `Goal: ${weightGoalDisplay} ${displayUnit}` : undefined
            }
            emptyMessage="No weigh-ins in this range yet. Log a weight below to start your 7-day trend."
            accessibilityLabel="Weight 7-day average chart"
          />

          <View style={styles.weightInputsRow}>
            <TextInput
              value={weightInput}
              onChangeText={setWeightInput}
              placeholder="Weight (kg)"
              placeholderTextColor={colors.outline}
              keyboardType="decimal-pad"
              accessibilityLabel="Weight kg"
              style={[
                styles.weightInput,
                typography.bodyMd,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surfaceHigh,
                  borderColor: colors.glassBorder,
                  borderRadius: radius.md,
                },
              ]}
            />
            <TextInput
              value={waistInput}
              onChangeText={setWaistInput}
              placeholder="Waist cm (opt)"
              placeholderTextColor={colors.outline}
              keyboardType="decimal-pad"
              accessibilityLabel="Waist cm"
              style={[
                styles.weightInput,
                typography.bodyMd,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surfaceHigh,
                  borderColor: colors.glassBorder,
                  borderRadius: radius.md,
                },
              ]}
            />
            <CircularAddButton
              accessibilityLabel="Log weight"
              onPress={() => void handleLogWeight()}
            />
          </View>

          {lastDeletedWeight && user?.id && (
            <UndoToastBanner
              message={`Removed ${lastDeletedWeight.day} entry`}
              onUndo={() => {
                const id = lastDeletedWeight.id;
                setLastDeletedWeight(null);
                void restoreDeletedRecordOffline('weight_logs', user.id, id);
              }}
              onDismiss={() => setLastDeletedWeight(null)}
            />
          )}

          {weightEntries.length > 0 && (
            <View style={{ gap: 8 }}>
              {[...weightEntries]
                .slice(-3)
                .reverse()
                .map((entry, idx) => (
                  <View
                    key={entry.id ?? `${entry.day}-${idx}`}
                    style={[
                      styles.rowCard,
                      { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
                    ]}
                  >
                    <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                      {entry.day}
                    </Text>
                    <Text
                      style={[
                        typography.labelMd,
                        styles.tabular,
                        { color: colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {entry.weightKg} kg{entry.waistCm ? ` · ${entry.waistCm} cm` : ''}
                    </Text>
                    {user?.id && entry.id && (
                      <TouchableOpacity
                        onPress={() => {
                          setLastDeletedWeight({ id: entry.id!, day: entry.day });
                          void deleteWeightLogOffline(user.id, entry.id!);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete weight ${entry.day}`}
                        style={styles.iconBtn48}
                      >
                        <Trash2 color={colors.outline} size={18} />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
            </View>
          )}
        </GlassCard>
      )}

      {/* 2. TRAINING */}
      <GlassCard
        tier="translucent"
        title="2. Training"
        badge={`${trainingSummary.workoutsPerWeek} / wk vs ${trainingSummary.targetPerWeek}`}
      >
        <View style={styles.metricsWrap}>
          <View style={styles.metricCell}>
            <Text style={[typography.labelSm, { color: colors.outline }]}>Workouts / wk</Text>
            <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
              {trainingSummary.workoutsPerWeek} / {trainingSummary.targetPerWeek}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={[typography.labelSm, { color: colors.outline }]}>Completed</Text>
            <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
              {trainingSummary.totalWorkouts}
            </Text>
          </View>
        </View>

        <ProgressChart
          points={trainingSummary.weeklyVolume.map((w) => ({
            day: w.weekStartDay,
            label: w.label,
            value: Math.round(kgToDisplayWeight(w.volumeKg, displayUnit)),
          }))}
          unit={displayUnit}
          emptyMessage="No completed workouts yet. Finish a workout on Train to chart weekly volume."
          accessibilityLabel="Weekly workout volume chart"
        />

        {trainingSummary.hardSetsPerMuscleThisWeek.length > 0 && (
          <View style={{ gap: 6 }}>
            <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
              Hard sets per muscle group (last 7 days)
            </Text>
            <View style={styles.chipsWrap}>
              {trainingSummary.hardSetsPerMuscleThisWeek.map((m) => (
                <View
                  key={m.muscle}
                  style={[
                    styles.statChip,
                    {
                      backgroundColor: colors.surfaceContainer,
                      borderColor: colors.outlineVariant,
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Text style={[typography.labelSm, styles.tabular, { color: colors.textPrimary }]}>
                    {m.muscle}: {m.sets}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        )}

        <View style={{ gap: 6 }}>
          <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
            Consistency calendar (last {trainingSummary.consistencyDays.length} days)
          </Text>
          <View style={styles.calendarGrid} accessibilityLabel="Training consistency calendar">
            {trainingSummary.consistencyDays.map((d) => {
              const bg = d.hasWorkout
                ? colors.primary
                : d.hasCardio
                  ? colors.secondary
                  : colors.surfaceContainer;
              return (
                <View
                  key={d.day}
                  accessibilityLabel={`${d.day} ${d.hasWorkout ? 'workout' : d.hasCardio ? 'cardio' : 'rest'}`}
                  style={[styles.calDot, { backgroundColor: bg }]}
                />
              );
            })}
          </View>
        </View>
      </GlassCard>

      {/* 3. STRENGTH */}
      <GlassCard
        tier="translucent"
        title="3. Strength"
        badge={
          strengthSummary.topRecords.length > 0
            ? `${strengthSummary.topRecords.length} PR${strengthSummary.topRecords.length === 1 ? '' : 's'}`
            : '1RM & Records'
        }
      >
        {strengthSummary.exercises.length === 0 ? (
          <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
            No strength sets logged yet. Log weighted sets on Train to track estimated 1RM and
            personal records.
          </Text>
        ) : (
          <View style={{ gap: 10 }}>
            <View style={styles.chipsWrap}>
              {strengthSummary.exercises.slice(0, 6).map((ex) => {
                const active = activeStrengthExercise?.exerciseId === ex.exerciseId;
                return (
                  <TouchableOpacity
                    key={ex.exerciseId}
                    onPress={() => setSelectedStrengthExerciseId(ex.exerciseId)}
                    accessibilityRole="button"
                    accessibilityLabel={`Strength chart ${ex.exerciseName}`}
                    style={[
                      styles.exerciseChip,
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
                        {
                          color: active ? colors.onPrimary : colors.textPrimary,
                          fontWeight: '700',
                        },
                      ]}
                    >
                      {ex.exerciseName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {activeStrengthExercise && (
              <>
                <Text style={[typography.labelMd, styles.tabular, { color: colors.textPrimary }]}>
                  Latest est. 1RM:{' '}
                  {kgToDisplayWeight(activeStrengthExercise.latest1RmKg, displayUnit)} {displayUnit}{' '}
                  · Best set:{' '}
                  {kgToDisplayWeight(activeStrengthExercise.bestSetWeightKg, displayUnit)}{' '}
                  {displayUnit} × {activeStrengthExercise.bestSetReps}
                </Text>
                <ProgressChart
                  points={activeStrengthExercise.points.map((p) => ({
                    day: p.day,
                    label: p.label,
                    value: kgToDisplayWeight(p.estimated1RmKg, displayUnit),
                  }))}
                  unit={`${displayUnit} 1RM`}
                  emptyMessage="Log this exercise across multiple workouts to chart 1RM."
                  accessibilityLabel={`Estimated 1RM chart for ${activeStrengthExercise.exerciseName}`}
                />
              </>
            )}

            {strengthSummary.topRecords.slice(0, 3).map((rec) => (
              <View
                key={rec.exerciseId}
                style={[
                  styles.rowCard,
                  { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
                ]}
              >
                <Text style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}>
                  {rec.exerciseName}
                </Text>
                <Text
                  style={[
                    typography.labelSm,
                    styles.tabular,
                    { color: colors.primary, fontWeight: '700' },
                  ]}
                >
                  PR: {kgToDisplayWeight(rec.bestWeightKg, displayUnit)} {displayUnit} ×{' '}
                  {rec.bestRepsAtBestWeight} (1RM{' '}
                  {kgToDisplayWeight(rec.estimated1RmKg, displayUnit)} {displayUnit})
                </Text>
              </View>
            ))}
          </View>
        )}
      </GlassCard>

      {/* 4. NUTRITION (hidden for blocked or sensitive users) */}
      {!hideWeightAndCalories && (
        <GlassCard
          tier="translucent"
          title="4. Nutrition"
          badge={
            nutritionSummary.avg30d.adherenceRatePct !== null
              ? `${nutritionSummary.avg30d.adherenceRatePct}% adherence`
              : '7d & 30d'
          }
        >
          {nutritionSummary.avg30d.daysLogged === 0 ? (
            <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
              No meals logged yet. Log food on the Food tab to compare calories and protein vs your
              target.
            </Text>
          ) : (
            <View style={styles.metricsWrap}>
              <View style={styles.metricCell}>
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  7-day avg ({nutritionSummary.avg7d.daysLogged}d)
                </Text>
                <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
                  {nutritionSummary.avg7d.avgCalories ?? '—'} kcal
                </Text>
                <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
                  {nutritionSummary.avg7d.avgProteinG ?? '—'} g protein
                  {proteinTarget ? ` / ${proteinTarget} g` : ''}
                </Text>
              </View>
              <View style={styles.metricCell}>
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  30-day avg ({nutritionSummary.avg30d.daysLogged}d)
                </Text>
                <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
                  {nutritionSummary.avg30d.avgCalories ?? '—'} kcal
                </Text>
                <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
                  Target {calorieTarget?.toLocaleString() ?? '—'} kcal · Adherence{' '}
                  {nutritionSummary.avg30d.adherenceRatePct !== null
                    ? `${nutritionSummary.avg30d.adherenceRatePct}%`
                    : '—'}
                </Text>
              </View>
            </View>
          )}
        </GlassCard>
      )}

      {/* 5. ACTIVITY (Steps + Estimated active calories) */}
      <GlassCard
        tier="translucent"
        title="5. Activity"
        badge={
          activitySummary.averageSteps !== null
            ? `${activitySummary.averageSteps.toLocaleString()} avg steps`
            : 'Steps & Burn'
        }
      >
        <ProgressChart
          points={activitySummary.stepsPoints.map((p) => ({
            day: p.day,
            label: p.label,
            value: p.steps,
          }))}
          unit="steps"
          goalValue={activitySummary.stepTarget}
          goalLabel={`Goal: ${activitySummary.stepTarget.toLocaleString()} steps`}
          emptyMessage="No step entries yet. Sync Health Connect or type today’s steps below."
          accessibilityLabel="Daily steps chart"
        />

        <View style={styles.weightInputsRow}>
          <TextInput
            value={stepsInput}
            onChangeText={setStepsInput}
            placeholder="Today steps (or tap + to sync)"
            placeholderTextColor={colors.outline}
            keyboardType="number-pad"
            accessibilityLabel="Daily steps input"
            style={[
              styles.weightInput,
              typography.bodyMd,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceHigh,
                borderColor: colors.glassBorder,
                borderRadius: radius.md,
              },
            ]}
          />
          <CircularAddButton
            accessibilityLabel="Save steps"
            onPress={() => void handleLogSteps()}
          />
        </View>

        {!hideWeightAndCalories && (
          <View
            style={[
              styles.rowCard,
              { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
            ]}
          >
            <View style={{ flex: 1, gap: 2 }}>
              <Text
                style={[
                  typography.labelMd,
                  styles.tabular,
                  { color: colors.textPrimary, fontWeight: '700' },
                ]}
              >
                Active burn (7d estimate):{' '}
                {activitySummary.weeklyActiveKcal !== null
                  ? `${activitySummary.weeklyActiveKcal.toLocaleString()} kcal`
                  : '0 kcal'}
              </Text>
              <Text style={[typography.labelSm, { color: colors.outline }]}>
                Labelled estimate (above resting) · never added to eating budget
              </Text>
            </View>
            <TouchableOpacity
              onPress={() =>
                setMethodModalEstimate(
                  estimateActivityCaloriesBurned({
                    activityType: 'walking',
                    durationMinutes: 30,
                    weightKg: currentWeightKg,
                    distanceKm: 2.5,
                  }),
                )
              }
              accessibilityRole="button"
              accessibilityLabel="Explain active burn estimate"
              style={styles.iconBtn48}
            >
              <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}>
                How?
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </GlassCard>

      {/* 6. BODY MEASUREMENTS & PRIVATE PHOTOS */}
      <GlassCard
        tier="translucent"
        title="6. Body Measurements & Private Photos"
        subtitle="Photos stored on this device only"
      >
        <ProgressChart
          points={waistPoints}
          unit="cm"
          emptyMessage="No waist measurements logged yet. Enter waist cm when logging weight above."
          accessibilityLabel="Waist measurements chart"
          height={124}
        />

        <View style={styles.weightInputsRow}>
          <TextInput
            value={chestInput}
            onChangeText={setChestInput}
            placeholder="Chest cm"
            placeholderTextColor={colors.outline}
            keyboardType="decimal-pad"
            accessibilityLabel="Chest cm"
            style={[
              styles.weightInput,
              typography.bodyMd,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceHigh,
                borderColor: colors.glassBorder,
                borderRadius: radius.md,
              },
            ]}
          />
          <TextInput
            value={armInput}
            onChangeText={setArmInput}
            placeholder="Arm cm"
            placeholderTextColor={colors.outline}
            keyboardType="decimal-pad"
            accessibilityLabel="Arm cm"
            style={[
              styles.weightInput,
              typography.bodyMd,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceHigh,
                borderColor: colors.glassBorder,
                borderRadius: radius.md,
              },
            ]}
          />
          <CircularAddButton
            accessibilityLabel="Save body measurements"
            onPress={() => void handleSaveMeasurements()}
          />
        </View>

        {bodyMeasurements.slice(0, 3).map((m) => (
          <View
            key={m.id}
            style={[
              styles.rowCard,
              { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
            ]}
          >
            <Text style={[typography.labelSm, { color: colors.textSecondary, flex: 1 }]}>
              {m.day} · {m.chestCm ? `Chest ${m.chestCm} cm ` : ''}
              {m.armCm ? `Arm ${m.armCm} cm` : ''}
            </Text>
            {user?.id && (
              <TouchableOpacity
                onPress={() => void deleteBodyMeasurementOffline(user.id, m.id)}
                accessibilityRole="button"
                accessibilityLabel={`Delete measurement ${m.day}`}
                style={styles.iconBtn48}
              >
                <Trash2 color={colors.outline} size={18} />
              </TouchableOpacity>
            )}
          </View>
        ))}

        <View style={styles.angleTabsRow}>
          {(['front', 'side', 'back'] as PhotoAngle[]).map((ang) => {
            const active = photoAngle === ang;
            return (
              <TouchableOpacity
                key={ang}
                style={[
                  styles.angleTab,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: active ? colors.primaryContainer : colors.surfaceHigh,
                  },
                ]}
                onPress={() => setPhotoAngle(ang)}
              >
                <Text
                  style={[
                    typography.labelSm,
                    {
                      color: active ? colors.onPrimaryContainer : colors.textSecondary,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {ang.toUpperCase()}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <TouchableOpacity
          onPress={() => void handleAddPrivatePhoto()}
          accessibilityRole="button"
          accessibilityLabel={`Add ${photoAngle} private photo`}
          style={[
            styles.addPhotoBtn,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.outlineVariant,
              borderRadius: radius.pill,
            },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
            Add {photoAngle.toUpperCase()} Private Photo
          </Text>
        </TouchableOpacity>

        {privatePhotos.length > 0 && (
          <View style={{ gap: 8 }}>
            {privatePhotos.slice(0, 4).map((p) => (
              <View
                key={p.id}
                style={[
                  styles.rowCard,
                  { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
                ]}
              >
                <Image
                  source={{ uri: p.uri }}
                  style={{ width: 40, height: 40, borderRadius: radius.sm }}
                />
                <Text style={[typography.labelSm, { color: colors.textPrimary, flex: 1 }]}>
                  {p.angle.toUpperCase()} · {p.day} (on device)
                </Text>
                {user?.id && (
                  <TouchableOpacity
                    onPress={() => void deletePrivatePhotoOffline(user.id, p.id)}
                    accessibilityRole="button"
                    accessibilityLabel={`Delete photo ${p.day}`}
                    style={styles.iconBtn48}
                  >
                    <Trash2 color={colors.outline} size={18} />
                  </TouchableOpacity>
                )}
              </View>
            ))}
          </View>
        )}
      </GlassCard>

      {/* 7. WEEKLY REVIEW */}
      <GlassCard
        tier="blur"
        title="7. Weekly Review"
        badge={appliedCheckIn ? 'Saved' : hideWeightAndCalories ? 'Habit Check' : 'Ready'}
      >
        {hideWeightAndCalories || !adaptation ? (
          <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
            Focus on completing your planned training days and steady daily habits. Calorie target
            changes stay paused for your safety settings.
          </Text>
        ) : (
          <>
            <View style={styles.adherenceSelect}>
              <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                Weekly Consistency Check:
              </Text>
              <View style={styles.adherencePills}>
                {[65, 80, 88, 95].map((pct) => {
                  const active = adherencePct === pct;
                  return (
                    <TouchableOpacity
                      key={pct}
                      style={[
                        styles.adhPill,
                        {
                          borderRadius: radius.pill,
                          backgroundColor: active ? colors.primaryContainer : colors.surfaceHigh,
                        },
                      ]}
                      onPress={() => {
                        setAdherencePct(pct);
                        setAppliedCheckIn(false);
                      }}
                    >
                      <Text
                        style={[
                          typography.labelSm,
                          {
                            color: active ? colors.onPrimaryContainer : colors.textSecondary,
                            fontWeight: active ? '700' : '500',
                          },
                        ]}
                      >
                        {pct}%
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.ratingsGrid}>
              {[
                { label: 'Energy', value: energyRating, setter: setEnergyRating },
                { label: 'Hunger', value: hungerRating, setter: setHungerRating },
                { label: 'Soreness', value: sorenessRating, setter: setSorenessRating },
              ].map((row) => (
                <View key={row.label} style={styles.ratingRow}>
                  <Text style={[typography.labelSm, { color: colors.textSecondary, width: 64 }]}>
                    {row.label}
                  </Text>
                  <View style={[styles.adherencePills, { flex: 1 }]}>
                    {([1, 2, 3, 4, 5] as RatingValue[]).map((val) => {
                      const active = row.value === val;
                      return (
                        <TouchableOpacity
                          key={val}
                          style={[
                            styles.adhPill,
                            {
                              borderRadius: radius.pill,
                              backgroundColor: active
                                ? colors.primaryContainer
                                : colors.surfaceHigh,
                            },
                          ]}
                          onPress={() => {
                            row.setter(val);
                            setAppliedCheckIn(false);
                          }}
                        >
                          <Text
                            style={[
                              typography.labelSm,
                              {
                                color: active ? colors.onPrimaryContainer : colors.textSecondary,
                                fontWeight: active ? '700' : '500',
                              },
                            ]}
                          >
                            {val}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>

            {adaptation.reason ? (
              <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: 12 }]}>
                {adaptation.reason}
              </Text>
            ) : null}

            {adaptation.eligibleForAdjustment && adaptation.newCalories !== null && (
              <TouchableOpacity
                style={[
                  styles.acceptBtn,
                  {
                    backgroundColor: appliedCheckIn ? colors.success : colors.primary,
                    borderRadius: radius.pill,
                  },
                ]}
                onPress={() => void handleApplyAdjustment()}
                activeOpacity={0.85}
              >
                <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                  {appliedCheckIn
                    ? `Saved Check-In • ${adaptation.newCalories.toLocaleString()} kcal`
                    : adaptation.isSuggestionOnly
                      ? `Apply Suggestion (${adaptation.calorieChange > 0 ? '+' : ''}${adaptation.calorieChange} kcal → ${adaptation.newCalories} kcal)`
                      : adaptation.calorieChange === 0
                        ? `Submit Check-In (${adaptation.newCalories.toLocaleString()} kcal)`
                        : `Accept ${adaptation.calorieChange > 0 ? '+' : ''}${adaptation.calorieChange} kcal (${adaptation.newCalories} kcal)`}
                </Text>
              </TouchableOpacity>
            )}

            {checkIns.length > 0 && (
              <View style={{ gap: 6, marginTop: 12 }}>
                <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                  Recent Saved Check-Ins ({checkIns.length})
                </Text>
                {checkIns.slice(0, 3).map((ci) => (
                  <View
                    key={ci.id}
                    style={[
                      styles.rowCard,
                      { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
                    ]}
                  >
                    <Text style={[typography.labelSm, { color: colors.outline }]}>{ci.day}</Text>
                    <Text
                      style={[typography.labelSm, styles.tabular, { color: colors.textPrimary }]}
                    >
                      {ci.proposed_calories ?? ci.previous_calories} kcal · {ci.adherence_percent}%
                      adh
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </GlassCard>

      <CalorieMethodModal
        visible={Boolean(methodModalEstimate)}
        estimate={methodModalEstimate}
        activityLabel="Activity estimate"
        onClose={() => setMethodModalEstimate(null)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  rangeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  rangePill: {
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  sensitiveBox: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  metricsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  metricCell: { minWidth: 100, flex: 1, gap: 2 },
  weightInputsRow: { flexDirection: 'row', gap: 10, alignItems: 'center' },
  weightInput: { flex: 1, minHeight: 48, paddingHorizontal: 12, borderWidth: 1 },
  rowCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 10,
  },
  iconBtn48: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statChip: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 6 },
  exerciseChip: {
    borderWidth: 1,
    minHeight: 48,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  calDot: { width: 14, height: 14, borderRadius: 4 },
  adherenceSelect: { gap: 6, marginBottom: 10 },
  adherencePills: { flexDirection: 'row', gap: 8 },
  adhPill: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  ratingsGrid: { gap: 6, marginBottom: 10 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  acceptBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  angleTabsRow: { flexDirection: 'row', gap: 10 },
  angleTab: { flex: 1, minHeight: 48, justifyContent: 'center', alignItems: 'center' },
  addPhotoBtn: { minHeight: 48, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
});
