import React, { useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Image,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { ShieldCheck, Trash2, X } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import {
  adaptByWeighInCadence,
  allocateMacros,
  checkWeightEntrySanity,
  computeActivityProgressSummary,
  computeNutritionProgressSummary,
  computeStepsOverview,
  computeStrengthProgressSummary,
  computeTrainingProgressSummary,
  computeWeightProgressSummary,
  estimateActivityCaloriesBurned,
  formatFriendlyDate,
  getStepGoalForActivityLevel,
  kgToDisplayWeight,
  type ActivityCalorieEstimateResult,
  type ActivityLevel,
  type ProgressRangeKey,
  type WorkoutSetType,
} from '@calopace/engine';
import { StepsRationaleModal, WhyZeroStepsModal } from '@/components/StepsModals';
import {
  HEALTH_CONNECT_ATTRIBUTION_LINE,
  formatLastSyncedLabel,
  hasStepsReadPermission,
  openHealthStepsSettings,
  requestStepsAccess,
  saveManualSteps,
  syncLast30DaysSteps,
} from '@/lib/stepsService';
import { GlassCard, GlassSurface } from '@/components/glass';
import { CircularAddButton } from '@/components/ui/CircularAddButton';
import { ProgressChart } from '@/components/ui/ProgressChart';
import { Screen } from '@/components/ui/Screen';
import { SyncStatusPill } from '@/components/ui/SyncStatusPill';
import { UndoToastBanner } from '@/components/ui/UndoToastBanner';
import { CalorieMethodModal } from '@/components/workout/CalorieMethodModal';
import { getCuratedExerciseById } from '@/lib/exerciseSearch';
import { persistAdaptedTargets } from '@/lib/sessionData';
import {
  deleteBodyMeasurementOffline,
  deletePrivatePhotoOffline,
  deleteWeightLogOffline,
  loadAllUserActivityFromLocalDb,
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
    finishedFoodDays,
    stepEntries,
    stepsLastSyncedAt,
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

  const todayDay = getLocalDayString();
  const lastLoggedWeightKg =
    weightEntries.length > 0 ? weightEntries[weightEntries.length - 1]!.weightKg : null;
  const lastLoggedWeightDay =
    weightEntries.length > 0 ? weightEntries[weightEntries.length - 1]!.day : null;

  const [range, setRange] = useState<ProgressRangeKey>('4w');
  const [selectedStrengthExerciseId, setSelectedStrengthExerciseId] = useState<string | null>(null);
  const [photoAngle, setPhotoAngle] = useState<PhotoAngle>('front');
  const [weightInput, setWeightInput] = useState(
    lastLoggedWeightKg !== null ? String(lastLoggedWeightKg) : '',
  );
  const [weightWarning, setWeightWarning] = useState<{
    pendingKg: number;
    suggestedKg: number | null;
    message: string;
  } | null>(null);
  const [measSheetOpen, setMeasSheetOpen] = useState(false);
  const [measDate, setMeasDate] = useState(todayDay);
  const [measWaist, setMeasWaist] = useState('');
  const [measChest, setMeasChest] = useState('');
  const [measArm, setMeasArm] = useState('');
  const [measHip, setMeasHip] = useState('');
  const [measThigh, setMeasThigh] = useState('');
  const [stepsInput, setStepsInput] = useState('');
  const [stepsWindow, setStepsWindow] = useState<'7d' | '30d'>('7d');
  const [stepsRationaleOpen, setStepsRationaleOpen] = useState(false);
  const [whyZeroStepsOpen, setWhyZeroStepsOpen] = useState(false);
  const [stepsStatusNote, setStepsStatusNote] = useState<string | null>(null);
  const [syncingSteps, setSyncingSteps] = useState(false);
  const [adherencePct, setAdherencePct] = useState(85);
  const [energyRating, setEnergyRating] = useState<RatingValue>(4);
  const [hungerRating, setHungerRating] = useState<RatingValue>(2);
  const [sorenessRating, setSorenessRating] = useState<RatingValue>(2);
  const [lastDeletedWeight, setLastDeletedWeight] = useState<{ id: string; day: string } | null>(
    null,
  );
  const [methodModalEstimate, setMethodModalEstimate] =
    useState<ActivityCalorieEstimateResult | null>(null);
  const [nutritionDetailOpen, setNutritionDetailOpen] = useState(false);

  // Prefill weight input strictly from the LAST LOGGED weight (not profile weight)
  useEffect(() => {
    if (lastLoggedWeightKg !== null) {
      setWeightInput(String(lastLoggedWeightKg));
    }
  }, [lastLoggedWeightKg]);

  useEffect(() => {
    if (user?.id) {
      void loadAllUserActivityFromLocalDb(user.id);
    }
  }, [user?.id]);

  const sex = profile?.sex ?? 'male';
  const goal = profile?.goal ?? 'fat_loss';
  const currentWeightKg = lastLoggedWeightKg ?? profile?.weight_kg ?? 70;

  const trend = useMemo(
    () => computeWeeklyTrendWeights(weightEntries, profile?.weight_kg ?? null, todayDay),
    [weightEntries, profile?.weight_kg, todayDay],
  );

  const exerciseMetaById = useMemo(() => {
    const map: Record<
      string,
      { name: string; primaryMuscle: string; equipment?: string; setType?: WorkoutSetType }
    > = {};
    for (const s of allHistoricalSets) {
      if (!s.exerciseId || map[s.exerciseId]) continue;
      const meta = getCuratedExerciseById(s.exerciseId, customExercises);
      map[s.exerciseId] = {
        name: meta?.displayName ?? meta?.name ?? s.exerciseId.replace(/[_-]+/g, ' ').trim(),
        primaryMuscle: meta?.primary_muscle ?? 'Other',
        equipment: meta?.equipment ?? '',
        setType: (s.setType ?? meta?.defaultSetType ?? 'weighted') as WorkoutSetType,
      };
    }
    return map;
  }, [allHistoricalSets, customExercises]);

  const weightSummary = useMemo(
    () =>
      computeWeightProgressSummary({
        entries: weightEntries,
        onboardingStartKg: profile?.weight_kg ?? null,
        goalKg: profile?.target_weight_kg ?? null,
        range,
        referenceDay: todayDay,
        hidden: hideWeightAndCalories,
      }),
    [
      weightEntries,
      profile?.weight_kg,
      profile?.target_weight_kg,
      range,
      todayDay,
      hideWeightAndCalories,
    ],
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
        weightEntries,
        fallbackBodyWeightKg: currentWeightKg,
        range,
        referenceDay: todayDay,
      }),
    [
      recentSessions,
      allHistoricalSets,
      exerciseMetaById,
      weightEntries,
      currentWeightKg,
      range,
      todayDay,
    ],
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
        finishedDays: finishedFoodDays,
        calorieTarget,
        proteinTargetG: proteinTarget,
        referenceDay: todayDay,
        hidden: hideWeightAndCalories,
      }),
    [allFoodLogs, finishedFoodDays, calorieTarget, proteinTarget, todayDay, hideWeightAndCalories],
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
    const combined: Array<{ day: string; waistCm: number }> = [];
    for (const w of weightEntries) {
      if (typeof w.waistCm === 'number' && w.waistCm > 0) {
        combined.push({ day: w.day, waistCm: w.waistCm });
      }
    }
    for (const m of bodyMeasurements) {
      if (typeof m.waistCm === 'number' && m.waistCm > 0) {
        combined.push({ day: m.day, waistCm: m.waistCm });
      }
    }
    combined.sort((a, b) => a.day.localeCompare(b.day));
    return combined.map((w) => ({
      day: w.day,
      label: formatFriendlyDate(w.day, todayDay),
      value: w.waistCm,
    }));
  }, [weightEntries, bodyMeasurements, todayDay]);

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

  const saveValidatedWeight = async (kgValue: number) => {
    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (user?.id) {
      await logWeightOffline({ userId: user.id, weightKg: kgValue });
      setWeightWarning(null);
      setAppliedCheckIn(false);
    }
  };

  const handleLogWeight = async () => {
    if (!consents.health_data) {
      Alert.alert(
        'Consent Required',
        'Health Data consent is withdrawn. Re-enable it in Me -> Privacy Consents to log weight.',
      );
      return;
    }
    const parsedWeight = Number.parseFloat(weightInput);
    const sanity = checkWeightEntrySanity({
      valueKg: parsedWeight,
      lastLoggedKg: lastLoggedWeightKg,
      lastLoggedDay: lastLoggedWeightDay,
      entryDay: todayDay,
    });
    if (sanity.status === 'reject') {
      Alert.alert('Invalid Weight', sanity.message ?? 'Enter a weight between 20 and 300 kg.');
      return;
    }
    if (sanity.status === 'warn' && sanity.message) {
      setWeightWarning({
        pendingKg: parsedWeight,
        suggestedKg: sanity.suggestedKg,
        message: sanity.message,
      });
      return;
    }
    await saveValidatedWeight(parsedWeight);
  };

  const effectiveStepGoal =
    stepTarget > 0
      ? stepTarget
      : getStepGoalForActivityLevel(profile?.activity_level as ActivityLevel | undefined);

  const stepsOverview = useMemo(
    () =>
      computeStepsOverview({
        entries: stepEntries,
        goal: effectiveStepGoal,
        referenceDay: todayDay,
        weightKg: currentWeightKg,
        hideCalories: hideWeightAndCalories,
      }),
    [stepEntries, effectiveStepGoal, todayDay, currentWeightKg, hideWeightAndCalories],
  );
  const activeStepWindow =
    stepsWindow === '7d' ? stepsOverview.last7Days : stepsOverview.last30Days;

  const handleSyncStepsWithRationale = async () => {
    if (!user?.id || syncingSteps) return;
    const granted = await hasStepsReadPermission();
    if (!granted) {
      setStepsRationaleOpen(true);
      return;
    }
    setSyncingSteps(true);
    try {
      const outcome = await syncLast30DaysSteps({ userId: user.id });
      setStepsStatusNote(outcome.message);
      if (outcome.status === 'no_data') {
        setWhyZeroStepsOpen(true);
      }
    } finally {
      setSyncingSteps(false);
    }
  };

  const handleConfirmStepsRationale = async () => {
    setStepsRationaleOpen(false);
    if (!user?.id) return;
    const perm = await requestStepsAccess();
    if (!perm.granted) {
      setStepsStatusNote(perm.message);
      if (perm.status === 'not_installed' || perm.status === 'needs_update') {
        Alert.alert('Health Connect needed', perm.message, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Play Store', onPress: () => void openHealthStepsSettings() },
        ]);
      }
      return;
    }
    setSyncingSteps(true);
    try {
      const outcome = await syncLast30DaysSteps({ userId: user.id });
      setStepsStatusNote(outcome.message);
      if (outcome.status === 'no_data') {
        setWhyZeroStepsOpen(true);
      }
    } finally {
      setSyncingSteps(false);
    }
  };

  const handleLogSteps = async () => {
    if (!user?.id) return;
    const parsed = Number.parseInt(stepsInput, 10);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 150_000) {
      const res = await saveManualSteps({
        userId: user.id,
        steps: parsed,
        day: todayDay,
        allowOverwriteMeasured: false,
      });
      if (res.needsConfirmation && res.existing) {
        const srcLabel =
          res.existing.source === 'health_connect'
            ? 'Health Connect'
            : res.existing.source === 'healthkit'
              ? 'Apple Health'
              : 'measured';
        Alert.alert(
          'Replace measured steps?',
          `Today already has ${res.existing.steps.toLocaleString()} steps from ${srcLabel}. Replace that with ${parsed.toLocaleString()} manual steps?`,
          [
            { text: 'Keep measured', style: 'cancel' },
            {
              text: 'Replace with manual',
              onPress: () => {
                void saveManualSteps({
                  userId: user.id,
                  steps: parsed,
                  day: todayDay,
                  allowOverwriteMeasured: true,
                }).then(() => setStepsInput(''));
              },
            },
          ],
        );
        return;
      }
      setStepsInput('');
      return;
    }
    await handleSyncStepsWithRationale();
  };

  const handleSaveMeasurementsSheet = async () => {
    if (!user?.id) return;
    const parseOpt = (raw: string) => {
      const n = Number.parseFloat(raw.trim());
      return Number.isFinite(n) && n > 0 ? n : null;
    };
    const waistCm = parseOpt(measWaist);
    const chestCm = parseOpt(measChest);
    const armCm = parseOpt(measArm);
    const hipCm = parseOpt(measHip);
    const thighCm = parseOpt(measThigh);
    if (!waistCm && !chestCm && !armCm && !hipCm && !thighCm) {
      Alert.alert('Add a measurement', 'Enter at least one measurement in cm.');
      return;
    }
    await saveBodyMeasurementOffline({
      userId: user.id,
      day: measDate.trim() || todayDay,
      waistCm,
      chestCm,
      armCm,
      hipCm,
      thighCm,
    });
    setMeasWaist('');
    setMeasChest('');
    setMeasArm('');
    setMeasHip('');
    setMeasThigh('');
    setMeasSheetOpen(false);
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
              <Text style={[typography.labelSm, { color: colors.outline }]}>
                {weightSummary.usingRawValues ? 'Latest (raw)' : '7-day average'}
              </Text>
              <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
                {weightSummary.usingRawValues
                  ? weightSummary.latestKg !== null
                    ? `${kgToDisplayWeight(weightSummary.latestKg, displayUnit)} ${displayUnit}`
                    : '—'
                  : weightSummary.average7dKg !== null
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

          {weightSummary.goalProgressPct !== null && weightGoalDisplay !== null && (
            <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
              Goal progress: {weightSummary.goalProgressPct}% toward {weightGoalDisplay}{' '}
              {displayUnit}
            </Text>
          )}

          <ProgressChart
            points={weightChartRawPoints}
            secondaryPoints={weightChart7dPoints}
            unit={displayUnit}
            goalValue={weightGoalDisplay}
            goalLabel={
              weightGoalDisplay !== null ? `Goal: ${weightGoalDisplay} ${displayUnit}` : undefined
            }
            countLabel={`${weightSummary.weighInCount} weigh-in${weightSummary.weighInCount === 1 ? '' : 's'}`}
            emptyMessage="No weigh-ins in this range yet. Log a weight below to start your trend."
            accessibilityLabel="Weight progress chart"
          />

          <View style={styles.weightInputsRow}>
            <TextInput
              value={weightInput}
              onChangeText={(txt) => {
                setWeightInput(txt);
                setWeightWarning(null);
              }}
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
            <CircularAddButton
              accessibilityLabel="Log weight"
              onPress={() => void handleLogWeight()}
            />
          </View>

          {weightWarning && (
            <View
              style={[
                styles.warningBox,
                { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
              ]}
            >
              <Text style={[typography.bodySm, { color: colors.textPrimary }]}>
                {weightWarning.message}
              </Text>
              <View style={styles.rowGap12}>
                {weightWarning.suggestedKg !== null && (
                  <TouchableOpacity
                    onPress={() => {
                      const val = weightWarning.suggestedKg!;
                      setWeightInput(String(val));
                      void saveValidatedWeight(val);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Use suggested weight ${weightWarning.suggestedKg} kg`}
                    style={[
                      styles.smallActionBtn,
                      { backgroundColor: colors.primary, borderRadius: radius.pill },
                    ]}
                  >
                    <Text
                      style={[typography.labelSm, { color: colors.onPrimary, fontWeight: '700' }]}
                    >
                      Use {weightWarning.suggestedKg} kg
                    </Text>
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={() => void saveValidatedWeight(weightWarning.pendingKg)}
                  accessibilityRole="button"
                  accessibilityLabel="Confirm entered weight"
                  style={[
                    styles.smallActionBtn,
                    {
                      borderWidth: 1,
                      borderColor: colors.outlineVariant,
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Text style={[typography.labelSm, { color: colors.textPrimary }]}>
                    Save {weightWarning.pendingKg} kg
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          )}

          {lastDeletedWeight && user?.id && (
            <UndoToastBanner
              message={`Removed ${formatFriendlyDate(lastDeletedWeight.day, todayDay)} entry`}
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
                      {formatFriendlyDate(entry.day, todayDay)}
                    </Text>
                    <Text
                      style={[
                        typography.labelMd,
                        styles.tabular,
                        { color: colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {entry.weightKg} kg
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
        badge={
          trainingSummary.hasEnoughWorkoutHistory && trainingSummary.workoutsPerWeek !== null
            ? `${trainingSummary.workoutsPerWeek} / wk vs ${trainingSummary.targetPerWeek}`
            : `${trainingSummary.totalWorkouts} workout${trainingSummary.totalWorkouts === 1 ? '' : 's'}`
        }
      >
        <View style={styles.metricsWrap}>
          <View style={styles.metricCell}>
            <Text style={[typography.labelSm, { color: colors.outline }]}>Workouts / week</Text>
            <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
              {trainingSummary.hasEnoughWorkoutHistory && trainingSummary.workoutsPerWeek !== null
                ? `${trainingSummary.workoutsPerWeek} / ${trainingSummary.targetPerWeek}`
                : 'Not enough data yet'}
            </Text>
          </View>
          <View style={styles.metricCell}>
            <Text style={[typography.labelSm, { color: colors.outline }]}>Completed</Text>
            <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
              {trainingSummary.totalWorkouts}
            </Text>
          </View>
        </View>

        {/* Hard sets per muscle group shown as the MAIN training metric */}
        {trainingSummary.hardSetsPerMuscleThisWeek.length > 0 && (
          <View style={{ gap: 6 }}>
            <Text style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '700' }]}>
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

        <View style={{ gap: 4 }}>
          <Text style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '700' }]}>
            Weekly volume ({displayUnit} lifted)
          </Text>
          <Text style={[typography.labelSm, { color: colors.outline }]}>
            Only weighted working sets count (warm-ups excluded).
          </Text>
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
                  accessibilityLabel={`${formatFriendlyDate(d.day, todayDay)} ${d.hasWorkout ? 'workout' : d.hasCardio ? 'cardio' : 'rest'}`}
                  style={[
                    styles.calCell,
                    {
                      backgroundColor: bg,
                      borderWidth: d.isToday ? 2 : 0,
                      borderColor: d.isToday ? colors.textPrimary : 'transparent',
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.labelSm,
                      {
                        fontSize: 9,
                        color: d.hasWorkout || d.hasCardio ? colors.onPrimary : colors.outline,
                      },
                    ]}
                  >
                    {d.weekdayLabel}
                  </Text>
                </View>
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
            ? `${strengthSummary.topRecords.length} record${strengthSummary.topRecords.length === 1 ? '' : 's'}`
            : 'Exercise-aware'
        }
      >
        {strengthSummary.exercises.length === 0 ? (
          <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
            No strength sets logged yet. Log sets on Train to track progress and personal records.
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
                  {activeStrengthExercise.latestMetricLabel} · Best set:{' '}
                  {activeStrengthExercise.bestSetLabel}
                </Text>
                <ProgressChart
                  points={activeStrengthExercise.points.map((p) => ({
                    day: p.day,
                    label: p.label,
                    value:
                      activeStrengthExercise.setType === 'timed' ||
                      activeStrengthExercise.setType === 'bodyweight'
                        ? p.metricValue
                        : kgToDisplayWeight(p.metricValue, displayUnit),
                  }))}
                  unit={
                    activeStrengthExercise.setType === 'timed'
                      ? 's'
                      : activeStrengthExercise.setType === 'bodyweight'
                        ? 'reps'
                        : activeStrengthExercise.setType === 'assisted'
                          ? `${displayUnit} assist`
                          : activeStrengthExercise.latest1RmKg !== null
                            ? `${displayUnit} 1RM`
                            : displayUnit
                  }
                  emptyMessage="Log this exercise across multiple workouts to chart progress."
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
                  {rec.label}
                </Text>
              </View>
            ))}
          </View>
        )}
      </GlassCard>

      {/* 4. NUTRITION (hidden for blocked or sensitive users; uses FINISHED days only!) */}
      {!hideWeightAndCalories && (
        <GlassCard
          tier="translucent"
          title="4. Nutrition"
          badge={
            nutritionSummary.avg30d.calorieAdherencePct !== null
              ? `${nutritionSummary.avg30d.calorieAdherencePct}% adherence`
              : `Based on ${nutritionSummary.finishedDaysCount30d} finished days`
          }
        >
          {nutritionSummary.finishedDaysCount30d < 3 ? (
            <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
              Need at least 3 finished days to show nutrition averages (based on{' '}
              {nutritionSummary.finishedDaysCount30d} finished day
              {nutritionSummary.finishedDaysCount30d === 1 ? '' : 's'}). Tap &ldquo;Finish
              day&rdquo; at the bottom of your Food diary when you finish eating for the day.
            </Text>
          ) : (
            <TouchableOpacity
              onPress={() => setNutritionDetailOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="View nutrition items behind totals"
              style={styles.metricsWrap}
            >
              <View style={styles.metricCell}>
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  7-day average (based on {nutritionSummary.finishedDaysCount7d} finished days)
                </Text>
                <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
                  {nutritionSummary.avg7d.avgCalories !== null
                    ? `${nutritionSummary.avg7d.avgCalories} kcal`
                    : 'Not enough finished days'}
                </Text>
                {nutritionSummary.avg7d.avgProteinG !== null && (
                  <Text
                    style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}
                  >
                    {nutritionSummary.avg7d.avgProteinG} g protein
                    {proteinTarget ? ` / ${proteinTarget} g` : ''}
                  </Text>
                )}
              </View>
              <View style={styles.metricCell}>
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  30-day average (based on {nutritionSummary.finishedDaysCount30d} finished days)
                </Text>
                <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
                  {nutritionSummary.avg30d.avgCalories !== null
                    ? `${nutritionSummary.avg30d.avgCalories} kcal`
                    : '—'}
                </Text>
                <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
                  Calories within 90–110%: {nutritionSummary.avg30d.calorieAdherencePct ?? '—'}%
                </Text>
                <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
                  Protein at or above 90%: {nutritionSummary.avg30d.proteinAdherencePct ?? '—'}%
                </Text>
              </View>
            </TouchableOpacity>
          )}
        </GlassCard>
      )}

      {/* 5. ACTIVITY (Steps 7d/30d + Health Connect + separate labelled steps estimate) */}
      <GlassCard
        tier="translucent"
        title="5. Activity"
        badge={
          activeStepWindow.daysWithData > 0
            ? `${activeStepWindow.averageSteps.toLocaleString()} avg steps`
            : 'Steps'
        }
      >
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
          }}
        >
          <View style={{ flexDirection: 'row', gap: 6 }}>
            {(['7d', '30d'] as const).map((win) => {
              const active = stepsWindow === win;
              return (
                <TouchableOpacity
                  key={win}
                  accessibilityRole="button"
                  accessibilityLabel={`${win === '7d' ? '7 day' : '30 day'} steps trend`}
                  onPress={() => setStepsWindow(win)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 6,
                    borderRadius: radius.pill,
                    backgroundColor: active ? colors.primary : colors.surfaceHigh,
                  }}
                >
                  <Text
                    style={[
                      typography.labelSm,
                      { color: active ? colors.bgStart : colors.textSecondary, fontWeight: '700' },
                    ]}
                  >
                    {win === '7d' ? '7 days' : '30 days'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Why is this 0?"
              onPress={() => setWhyZeroStepsOpen(true)}
            >
              <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '600' }]}>
                Why is this 0?
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              accessibilityRole="button"
              accessibilityLabel="Sync steps"
              disabled={syncingSteps}
              onPress={() => void handleSyncStepsWithRationale()}
            >
              <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}>
                {syncingSteps ? 'Syncing...' : 'Sync'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        <ProgressChart
          points={activeStepWindow.days
            .filter((d) => d.source !== null)
            .map((p) => ({
              day: p.day,
              label: p.label,
              value: p.steps,
            }))}
          unit="steps"
          goalValue={activeStepWindow.daysWithData > 0 ? stepsOverview.goal : null}
          goalLabel={`Goal: ${stepsOverview.goal.toLocaleString()} steps`}
          emptyMessage="Connect steps to see this"
          accessibilityLabel="Daily steps chart"
        />

        <View
          style={{
            flexDirection: 'row',
            flexWrap: 'wrap',
            justifyContent: 'space-between',
            gap: 8,
            paddingHorizontal: 4,
          }}
        >
          <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
            Avg: {activeStepWindow.averageSteps.toLocaleString()} steps
          </Text>
          <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
            Days at goal: {activeStepWindow.daysAtGoal} / {stepsWindow === '7d' ? 7 : 30}
          </Text>
          <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
            {stepsOverview.streak.currentStreakDays > 0
              ? `Streak: ${stepsOverview.streak.currentStreakDays}d`
              : 'Streak: 0d'}
          </Text>
        </View>

        <Text style={[typography.bodySm, { color: colors.outline }]}>
          {stepsOverview.streak.encouragement}
        </Text>

        <Text style={[typography.labelSm, { color: colors.outline }]}>
          {formatLastSyncedLabel(stepsLastSyncedAt)} · {HEALTH_CONNECT_ATTRIBUTION_LINE}
        </Text>

        {stepsStatusNote && (
          <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
            {stepsStatusNote}
          </Text>
        )}

        {!hideWeightAndCalories && stepsOverview.todayEstimatedCalories !== null && (
          <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
            Steps estimate today: ~{stepsOverview.todayEstimatedCalories.toLocaleString()} kcal
            (separate estimate — not added to workout calories or eating budget. A logged walk or
            run is already counted in your steps.)
          </Text>
        )}

        <View style={styles.weightInputsRow}>
          <TextInput
            value={stepsInput}
            onChangeText={setStepsInput}
            placeholder="Manual steps today (labelled manual)"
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

        <StepsRationaleModal
          visible={stepsRationaleOpen}
          onContinue={() => void handleConfirmStepsRationale()}
          onClose={() => setStepsRationaleOpen(false)}
        />
        <WhyZeroStepsModal
          visible={whyZeroStepsOpen}
          onOpenSettings={() => void openHealthStepsSettings()}
          onClose={() => setWhyZeroStepsOpen(false)}
        />

        {!hideWeightAndCalories &&
          activitySummary.weeklyActiveKcal !== null &&
          activitySummary.weeklyActiveKcal > 0 && (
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
                  Active burn (7d estimate): {activitySummary.weeklyActiveKcal.toLocaleString()}{' '}
                  kcal
                </Text>
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  Shown separately from steps — not added to eating budget. A logged walk or run is
                  already counted in your steps.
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
          emptyMessage="No waist measurements logged yet. Tap Log measurements below."
          accessibilityLabel="Waist measurements chart"
          height={124}
        />

        <TouchableOpacity
          onPress={() => {
            setMeasDate(todayDay);
            setMeasSheetOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Open log measurements sheet"
          style={[
            styles.addPhotoBtn,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.outlineVariant,
              borderRadius: radius.pill,
            },
          ]}
        >
          <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
            Log measurements
          </Text>
        </TouchableOpacity>

        {bodyMeasurements.slice(0, 3).map((m) => (
          <View
            key={m.id}
            style={[
              styles.rowCard,
              { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
            ]}
          >
            <Text style={[typography.labelSm, { color: colors.textSecondary, flex: 1 }]}>
              {formatFriendlyDate(m.day, todayDay)}
              {m.waistCm ? ` · Waist ${m.waistCm} cm` : ''}
              {m.chestCm ? ` · Chest ${m.chestCm} cm` : ''}
              {m.armCm ? ` · Arm ${m.armCm} cm` : ''}
              {m.hipCm ? ` · Hips ${m.hipCm} cm` : ''}
              {m.thighCm ? ` · Thigh ${m.thighCm} cm` : ''}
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

        <View
          style={[
            styles.segmentedControl,
            { backgroundColor: colors.surfaceContainer, borderRadius: radius.pill },
          ]}
        >
          {(['front', 'side', 'back'] as PhotoAngle[]).map((ang) => {
            const active = photoAngle === ang;
            const label = ang === 'front' ? 'Front' : ang === 'side' ? 'Side' : 'Back';
            return (
              <TouchableOpacity
                key={ang}
                style={[
                  styles.angleTab,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: active ? colors.primary : 'transparent',
                  },
                ]}
                onPress={() => setPhotoAngle(ang)}
              >
                <Text
                  style={[
                    typography.labelSm,
                    {
                      color: active ? colors.onPrimary : colors.textSecondary,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {label}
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
            Add photo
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
                  {p.angle.toUpperCase()} · {formatFriendlyDate(p.day, todayDay)} (on device)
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
        tier="translucent"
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
                    <Text style={[typography.labelSm, { color: colors.outline }]}>
                      {formatFriendlyDate(ci.day, todayDay)}
                    </Text>
                    <Text
                      style={[typography.labelSm, styles.tabular, { color: colors.textPrimary }]}
                    >
                      {ci.proposed_calories ?? ci.previous_calories} kcal · {ci.adherence_percent}%
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </>
        )}
      </GlassCard>

      {/* Single Log Measurements Sheet */}
      <Modal
        visible={measSheetOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setMeasSheetOpen(false)}
      >
        <View style={[styles.sheetBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.outlineVariant,
                borderRadius: radius.xl,
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[typography.titleLg, { color: colors.textPrimary, flex: 1 }]}>
                Log measurements
              </Text>
              <TouchableOpacity
                onPress={() => setMeasSheetOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close measurements sheet"
                style={styles.iconBtn48}
              >
                <X color={colors.textPrimary} size={22} />
              </TouchableOpacity>
            </View>
            <View style={{ gap: 10 }}>
              {[
                {
                  label: 'Date (YYYY-MM-DD)',
                  value: measDate,
                  set: setMeasDate,
                  kb: 'default' as const,
                },
                {
                  label: 'Waist (cm)',
                  value: measWaist,
                  set: setMeasWaist,
                  kb: 'decimal-pad' as const,
                },
                {
                  label: 'Chest (cm)',
                  value: measChest,
                  set: setMeasChest,
                  kb: 'decimal-pad' as const,
                },
                { label: 'Arm (cm)', value: measArm, set: setMeasArm, kb: 'decimal-pad' as const },
                { label: 'Hips (cm)', value: measHip, set: setMeasHip, kb: 'decimal-pad' as const },
                {
                  label: 'Thigh (cm)',
                  value: measThigh,
                  set: setMeasThigh,
                  kb: 'decimal-pad' as const,
                },
              ].map((field) => (
                <TextInput
                  key={field.label}
                  value={field.value}
                  onChangeText={field.set}
                  placeholder={field.label}
                  placeholderTextColor={colors.outline}
                  keyboardType={field.kb}
                  accessibilityLabel={field.label}
                  style={[
                    styles.sheetInput,
                    typography.bodyMd,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surfaceContainer,
                      borderColor: colors.outlineVariant,
                      borderRadius: radius.md,
                    },
                  ]}
                />
              ))}
              <TouchableOpacity
                onPress={() => void handleSaveMeasurementsSheet()}
                accessibilityRole="button"
                accessibilityLabel="Save all body measurements"
                style={[
                  styles.acceptBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '700' }]}>
                  Save measurements
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      {/* Nutrition Items Breakdown Modal (Part 3) */}
      <Modal
        visible={nutritionDetailOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setNutritionDetailOpen(false)}
      >
        <View style={[styles.sheetBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.sheetCard,
              {
                backgroundColor: colors.surface,
                borderColor: colors.outlineVariant,
                borderRadius: radius.xl,
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[typography.titleLg, { color: colors.textPrimary, flex: 1 }]}>
                Finished day totals
              </Text>
              <TouchableOpacity
                onPress={() => setNutritionDetailOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close nutrition details"
                style={styles.iconBtn48}
              >
                <X color={colors.textPrimary} size={22} />
              </TouchableOpacity>
            </View>
            <View style={{ gap: 8 }}>
              {finishedFoodDays
                .slice(-7)
                .reverse()
                .map((dayKey) => {
                  const items = allFoodLogs.filter((r) => r.day === dayKey);
                  const dayKcal = Math.round(items.reduce((s, r) => s + r.calories, 0));
                  const dayProtein = Math.round(items.reduce((s, r) => s + r.protein, 0) * 10) / 10;
                  return (
                    <View
                      key={dayKey}
                      style={[
                        styles.rowCard,
                        { backgroundColor: colors.surfaceContainer, borderRadius: radius.md },
                      ]}
                    >
                      <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                        {formatFriendlyDate(dayKey, todayDay)}
                      </Text>
                      <Text
                        style={[typography.labelSm, styles.tabular, { color: colors.textPrimary }]}
                      >
                        {dayKcal} kcal · {dayProtein} g protein
                      </Text>
                    </View>
                  );
                })}
            </View>
          </View>
        </View>
      </Modal>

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
  warningBox: { padding: 12, gap: 8 },
  rowGap12: { flexDirection: 'row', gap: 12, flexWrap: 'wrap' },
  smallActionBtn: {
    minHeight: 48,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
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
  calCell: {
    width: 22,
    height: 22,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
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
  segmentedControl: { flexDirection: 'row', padding: 4, gap: 4 },
  angleTab: { flex: 1, minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  addPhotoBtn: { minHeight: 48, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  sheetBackdrop: { flex: 1, justifyContent: 'flex-end' },
  sheetCard: { borderTopWidth: 1, padding: 18, gap: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetInput: { minHeight: 48, borderWidth: 1, paddingHorizontal: 12 },
  tabular: { fontVariant: ['tabular-nums'] },
});
