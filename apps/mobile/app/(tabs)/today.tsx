import React from 'react';
import {
  Image,
  Modal,
  Alert,
  PixelRatio,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from 'react-native';
import {
  ProfileAvatar,
  resolveAvatarVariant,
  type AvatarVariant,
} from '../../src/components/ui/ProfileAvatar';
import { getSyncMeta } from '../../src/lib/localDb';
import mealDalImg from '../../assets/stitch/meal_dal.png';
import { useRouter } from 'expo-router';
import {
  Zap,
  Sparkles,
  Dumbbell,
  ChevronRight,
  Utensils,
  Wheat,
  Droplets,
  Moon,
  Plus,
  Sun,
  X,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../src/theme';
import { GlassSurface } from '../../src/components/glass';
import {
  CalorieArcGauge,
  CircularAddButton,
  Screen,
  QuickLogModal,
  SyncStatusPill,
} from '../../src/components/ui';
import {
  computeStepsOverview,
  evaluateWeighInDue,
  getStepGoalForActivityLevel,
  type ActivityLevel,
} from '@calopace/engine';
import {
  ManualStepsModal,
  StepsRationaleModal,
  WhyZeroStepsModal,
} from '../../src/components/StepsModals';
import {
  formatLastSyncedLabel,
  hasStepsReadPermission,
  openHealthStepsSettings,
  requestStepsAccess,
  saveManualSteps,
  syncLast30DaysSteps,
} from '../../src/lib/stepsService';
import { DayHistoryStrip } from '../../src/components/ui/DayHistoryStrip';
import { DailyCheckinCard } from '../../src/components/ui/DailyCheckinCard';
import { QuickWeightSheet } from '../../src/components/ui/QuickWeightSheet';
import { useTodayStore } from '../../src/stores/todayStore';
import { useAuthStore } from '../../src/stores/authStore';
import { useProgressStore, useWorkoutStore } from '../../src/stores/userActivityStores';
import { getLocalDayString } from '../../src/lib/syncTypes';
import {
  getWeighInReminderLocalMeta,
  skipWeighInThisCycle,
  snoozeWeighInReminder,
} from '../../src/lib/weighInReminders';
import {
  getDisplayNameOffline,
  loadAllUserActivityFromLocalDb,
  logWaterOffline,
  logWeightOffline,
  skipDailyCheckinOffline,
  submitDailyCheckinOffline,
  undoDailyCheckinCalorieFlexOffline,
} from '../../src/lib/syncEngine';

export default function TodayScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography, reduceMotion, isDark, setThemeMode } = useTheme();
  const { width } = useWindowDimensions();
  const fontScale = PixelRatio.getFontScale();
  const wrapTilesAtScale = fontScale >= 1.6 && width < 480;
  const {
    caloriesLogged,
    calorieTarget,
    proteinLogged,
    proteinTarget,
    carbsLogged,
    carbsTarget,
    fatLogged,
    fatTarget,
    waterMl,
    waterTargetMl,
    stepCount,
    stepTarget,
    loggedFoods,
    quickLogOpen,
    setQuickLogOpen,
    logWater,
    selectedDateKey,
    dailyCheckins,
  } = useTodayStore();

  const {
    user,
    profile,
    consents,
    sensitiveMode,
    allowsCalorieTargets,
    allowsWeightTargets,
    streakDays,
  } = useAuthStore();
  const { completedSets } = useWorkoutStore();
  const { weightEntries, stepEntries, stepsLastSyncedAt } = useProgressStore();
  const hideCalorieMetrics = sensitiveMode || !allowsCalorieTargets || calorieTarget === null;
  const hideWeightMetrics =
    sensitiveMode || !allowsWeightTargets || Boolean(profile?.eating_disorder_history);
  const [weightSheetOpen, setWeightSheetOpen] = React.useState(false);
  const [weighInSkippedDate, setWeighInSkippedDate] = React.useState<string | null>(null);
  const [weighInSnoozedUntil, setWeighInSnoozedUntil] = React.useState<string | null>(null);
  const [savedLocalDisplayName, setSavedLocalDisplayName] = React.useState<string | null>(null);
  const [avatarOverride, setAvatarOverride] = React.useState<AvatarVariant | null>(null);
  const [nutritionSheetMetric, setNutritionSheetMetric] = React.useState<
    'Calories' | 'Carbs' | 'Fat' | 'Protein' | null
  >(null);
  const [stepsRationaleOpen, setStepsRationaleOpen] = React.useState(false);
  const [whyZeroStepsOpen, setWhyZeroStepsOpen] = React.useState(false);
  const [manualStepsOpen, setManualStepsOpen] = React.useState(false);

  const selectedDayCheckin =
    dailyCheckins.find((entry) => entry.local_date === selectedDateKey) ?? null;
  const effectiveCalorieTarget =
    !hideCalorieMetrics && calorieTarget !== null
      ? selectedDayCheckin &&
        !selectedDayCheckin.skipped &&
        !selectedDayCheckin.calorie_flex_undone &&
        selectedDayCheckin.adjusted_calories !== null
        ? selectedDayCheckin.adjusted_calories
        : calorieTarget
      : null;

  React.useEffect(() => {
    if (user?.id) {
      void loadAllUserActivityFromLocalDb(user.id);
      void getDisplayNameOffline(user.id).then((name) => setSavedLocalDisplayName(name));
      void getSyncMeta(`avatar_variant_${user.id}`).then((val) => {
        if (val === 'male' || val === 'female' || val === 'neutral') {
          setAvatarOverride(val);
        }
      });
      void getWeighInReminderLocalMeta(user.id).then((meta) => {
        setWeighInSkippedDate(meta.skippedForDate);
        setWeighInSnoozedUntil(meta.snoozedUntilIso);
      });
    }
  }, [user?.id]);

  const nowDate = new Date();
  const currentTimeHhMm = `${String(nowDate.getHours()).padStart(2, '0')}:${String(nowDate.getMinutes()).padStart(2, '0')}`;
  const todayLocalKey = getLocalDayString(nowDate);
  const weighInDue = evaluateWeighInDue({
    frequency: profile?.weigh_in_frequency ?? 'weekly',
    weighInDay: profile?.weigh_in_day ?? 1,
    weighInTime: profile?.weigh_in_time ?? '07:30',
    currentLocalDate: todayLocalKey,
    currentTimeHhMm,
    loggedWeightDates: weightEntries.map((w) => w.day),
    allowsWeightTargets: !hideWeightMetrics,
    sensitiveMode,
    eatingDisorderHistory: Boolean(profile?.eating_disorder_history),
    skippedForDate: weighInSkippedDate,
    snoozedUntilIso: weighInSnoozedUntil,
    nowIso: nowDate.toISOString(),
  });
  const latestLoggedWeightKg =
    weightEntries.length > 0
      ? weightEntries[weightEntries.length - 1]!.weightKg
      : (profile?.weight_kg ?? null);

  const rawChosenName =
    profile?.display_name?.trim() ||
    (typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name.trim()
      : '') ||
    (typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : '') ||
    (savedLocalDisplayName ?? '').trim();
  const cleanFirstWord = rawChosenName ? rawChosenName.split(/\s+/)[0] || '' : '';
  const displayName = cleanFirstWord
    ? cleanFirstWord.charAt(0).toUpperCase() + cleanFirstWord.slice(1)
    : 'Member';
  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });

  const effectiveStepGoal =
    stepTarget > 0
      ? stepTarget
      : getStepGoalForActivityLevel(profile?.activity_level as ActivityLevel | undefined);
  const latestWeightForSteps =
    weightEntries.length > 0
      ? weightEntries[weightEntries.length - 1]!.weightKg
      : (profile?.weight_kg ?? null);
  const stepsSummary = React.useMemo(
    () =>
      computeStepsOverview({
        entries: stepEntries,
        goal: effectiveStepGoal,
        referenceDay: selectedDateKey || getLocalDayString(),
        weightKg: latestWeightForSteps,
        hideCalories: hideCalorieMetrics,
      }),
    [stepEntries, effectiveStepGoal, selectedDateKey, latestWeightForSteps, hideCalorieMetrics],
  );
  const displayStepsCount = stepsSummary.todaySource ? stepsSummary.todaySteps : stepCount;
  const stepPercent =
    effectiveStepGoal > 0
      ? Math.min(Math.round((displayStepsCount / effectiveStepGoal) * 100), 100)
      : 0;
  const stepsSourceLabel =
    stepsSummary.todaySource === 'health_connect'
      ? 'Health Connect'
      : stepsSummary.todaySource === 'healthkit'
        ? 'Apple Health'
        : stepsSummary.todaySource === 'manual'
          ? 'manual'
          : null;

  const handleStepsTilePress = async () => {
    if (!user?.id) return;
    const granted = await hasStepsReadPermission();
    if (granted) {
      setManualStepsOpen(true);
    } else {
      setStepsRationaleOpen(true);
    }
  };

  const handleConnectSteps = async () => {
    setStepsRationaleOpen(false);
    if (!user?.id) return;
    const perm = await requestStepsAccess();
    if (perm.granted) {
      const outcome = await syncLast30DaysSteps({ userId: user.id });
      if (outcome.status === 'no_data') {
        setWhyZeroStepsOpen(true);
      }
    } else if (perm.status === 'not_installed' || perm.status === 'needs_update') {
      Alert.alert('Health Connect needed', perm.message, [
        { text: 'Enter manually', onPress: () => setManualStepsOpen(true) },
        { text: 'Open Play Store', onPress: () => void openHealthStepsSettings() },
      ]);
    } else if (perm.status === 'permission_denied') {
      Alert.alert('Steps permission denied', perm.message, [
        { text: 'Enter manually', onPress: () => setManualStepsOpen(true) },
        { text: 'OK' },
      ]);
    } else {
      setManualStepsOpen(true);
    }
  };
  const waterPercent =
    waterTargetMl > 0 ? Math.min(Math.round((waterMl / waterTargetMl) * 100), 100) : 0;
  const carbsPercent =
    carbsTarget !== null && carbsTarget > 0
      ? Math.min(Math.round((carbsLogged / carbsTarget) * 100), 100)
      : 0;
  const fatPercent =
    fatTarget !== null && fatTarget > 0
      ? Math.min(Math.round((fatLogged / fatTarget) * 100), 100)
      : 0;
  const proteinPercent =
    proteinTarget !== null && proteinTarget > 0
      ? Math.min(Math.round((proteinLogged / proteinTarget) * 100), 100)
      : 0;

  const handleWaterPress = () => {
    if (!consents.health_data) {
      Alert.alert(
        'Consent Required',
        'Health Data consent is withdrawn. Re-enable it in Me → Privacy Consents to log water.',
      );
      return;
    }
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (user?.id) {
      void logWaterOffline(user.id, 250);
    } else {
      logWater(250);
    }
  };

  const latestFood = loggedFoods[0] ?? null;

  return (
    <Screen contentContainerStyle={{ paddingBottom: 96 }}>
      {/* Greeting Header */}
      <View style={styles.headerRow}>
        <View style={styles.headerGreetingCol}>
          <View style={styles.titleRow}>
            <Text style={[typography.headlineLg, { color: colors.textPrimary }]}>
              Hi, {displayName}!
            </Text>
            {streakDays > 0 && (
              <View
                style={[
                  styles.streakBadge,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: colors.overlayPill,
                    borderColor: colors.glassBorderHighlight,
                  },
                ]}
              >
                <Zap color={colors.primary} size={13} fill={colors.primary} />
                <Text
                  style={[
                    typography.labelSm,
                    styles.tabular,
                    { color: colors.primary, fontWeight: '700' },
                  ]}
                >
                  {streakDays}d
                </Text>
              </View>
            )}
          </View>
          <Text style={[typography.bodyMd, { color: colors.textSecondary, marginTop: 2 }]}>
            {todayLabel}
          </Text>
          <View style={{ marginTop: 6 }}>
            <SyncStatusPill compact />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <TouchableOpacity
            style={[
              styles.avatar,
              {
                borderRadius: radius.pill,
                backgroundColor: colors.glassTranslucent,
                borderColor: colors.glassBorderHighlight,
                borderWidth: 1,
              },
            ]}
            activeOpacity={0.8}
            onPress={() => setThemeMode(isDark ? 'light' : 'dark')}
            accessibilityRole="button"
            accessibilityLabel="Toggle light or dark theme"
          >
            {isDark ? (
              <Sun color={colors.sapphireIce} size={18} />
            ) : (
              <Moon color={colors.primary} size={18} />
            )}
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => router.push('/(tabs)/me')}
            accessibilityRole="button"
            accessibilityLabel="Open profile"
          >
            <ProfileAvatar
              size={44}
              variant={resolveAvatarVariant(profile?.sex, avatarOverride)}
              initials={displayName.slice(0, 2).toUpperCase() || 'CP'}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Single 7-Day Interactive History Strip (with Today marked + Calendar jump) */}
      <DayHistoryStrip />

      {/* Daily Check-in Card (only when viewing today!) */}
      {selectedDateKey === todayLocalKey && (
        <DailyCheckinCard
          checkin={selectedDayCheckin}
          hideCalorieMetrics={hideCalorieMetrics}
          onSubmit={async (values) => {
            if (!user?.id) return;
            await submitDailyCheckinOffline({
              userId: user.id,
              localDate: selectedDateKey,
              ...values,
            });
          }}
          onSkip={async () => {
            if (!user?.id) return;
            await skipDailyCheckinOffline(user.id, selectedDateKey);
          }}
          onUndoCalorieFlex={async () => {
            if (!user?.id) return;
            await undoDailyCheckinCalorieFlexOffline(user.id, selectedDateKey);
          }}
          onReviewWeeklyCheckin={() => router.push('/(tabs)/progress')}
        />
      )}

      {/* Quiet Log Weight Card when scheduled weigh-in is due/overdue (hidden for blocked/ED) */}
      {!hideWeightMetrics && weighInDue.showCard && (
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.weighInCard}>
          <View style={styles.weighInTextCol}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>Log weight</Text>
            {weighInDue.message ? (
              <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
                {weighInDue.message}
              </Text>
            ) : null}
          </View>
          <View style={styles.weighInActionsRow}>
            <TouchableOpacity
              onPress={() => setWeightSheetOpen(true)}
              accessibilityRole="button"
              accessibilityLabel="Open quick weight log"
              style={[
                styles.weighInPrimaryBtn,
                { backgroundColor: colors.primary, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.onPrimary, fontWeight: '700' }]}>
                Log weight
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                if (!user?.id) return;
                void snoozeWeighInReminder(user.id, 3, {
                  allowsWeightTargets,
                  sensitiveMode,
                  eatingDisorderHistory: Boolean(profile?.eating_disorder_history),
                }).then((untilIso) => setWeighInSnoozedUntil(untilIso));
              }}
              accessibilityRole="button"
              accessibilityLabel="Snooze weigh-in reminder"
              style={[
                styles.weighInSecondaryBtn,
                { borderColor: colors.outlineVariant, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Snooze</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => {
                if (!user?.id) return;
                void skipWeighInThisCycle(user.id, todayLocalKey).then(() =>
                  setWeighInSkippedDate(todayLocalKey),
                );
              }}
              accessibilityRole="button"
              accessibilityLabel="Skip weigh-in this time"
              style={[
                styles.weighInSecondaryBtn,
                { borderColor: colors.outlineVariant, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
                Skip this time
              </Text>
            </TouchableOpacity>
          </View>
        </GlassSurface>
      )}

      {/* Centered 270° Arc Gauge (tap to see items behind total) */}
      <TouchableOpacity
        disabled={hideCalorieMetrics}
        activeOpacity={hideCalorieMetrics ? 1 : 0.85}
        accessibilityRole={hideCalorieMetrics ? undefined : 'button'}
        accessibilityLabel={
          hideCalorieMetrics ? undefined : 'View logged foods behind calorie total'
        }
        onPress={() => setNutritionSheetMetric('Calories')}
      >
        <CalorieArcGauge
          eaten={caloriesLogged}
          planned={effectiveCalorieTarget}
          sensitiveMode={sensitiveMode}
          allowsCalorieTargets={allowsCalorieTargets}
        />
      </TouchableOpacity>

      {/* 3-Column Macro Glass Tiles (completely omitted when Sensitive Mode or Blocked) */}
      {!hideCalorieMetrics && (
        <View style={[styles.macroTilesRow, { gap: spacing.gutter12 }]}>
          {[
            {
              label: 'Carbs',
              pct: carbsPercent,
              val:
                carbsTarget !== null
                  ? `${Math.round(carbsLogged)} / ${carbsTarget}g`
                  : `${Math.round(carbsLogged)}g`,
              color: colors.macroCarbs,
              bg: colors.macroCarbsBg,
              icon: <Wheat color={colors.macroCarbs} size={14} />,
            },
            {
              label: 'Fat',
              pct: fatPercent,
              val:
                fatTarget !== null
                  ? `${Math.round(fatLogged)} / ${fatTarget}g`
                  : `${Math.round(fatLogged)}g`,
              color: colors.macroFat,
              bg: colors.macroFatBg,
              icon: <Droplets color={colors.macroFat} size={14} />,
            },
            {
              label: 'Protein',
              pct: proteinPercent,
              val:
                proteinTarget !== null
                  ? `${Math.round(proteinLogged)} / ${proteinTarget}g`
                  : `${Math.round(proteinLogged)}g`,
              color: colors.macroProtein,
              bg: colors.macroProteinBg,
              icon: <Dumbbell color={colors.macroProtein} size={14} />,
            },
          ].map((tile) => (
            <TouchableOpacity
              key={tile.label}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel={`View foods contributing to ${tile.label}`}
              onPress={() => setNutritionSheetMetric(tile.label as 'Carbs' | 'Fat' | 'Protein')}
              style={wrapTilesAtScale ? styles.macroTileWrapped : styles.flex1}
            >
              <GlassSurface tier="translucent" radius={radius.xl}>
                <View style={styles.macroTileHeader}>
                  <View style={[styles.macroIconBox, { backgroundColor: tile.bg }]}>
                    {tile.icon}
                  </View>
                  <Text
                    style={[typography.labelMd, { color: colors.textPrimary, fontWeight: '600' }]}
                  >
                    {tile.label}
                  </Text>
                </View>
                <View
                  style={[
                    styles.macroTrack,
                    { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill },
                  ]}
                >
                  <View
                    style={[
                      styles.macroFill,
                      {
                        width: `${tile.pct}%`,
                        backgroundColor: tile.color,
                        borderRadius: radius.pill,
                      },
                    ]}
                  />
                </View>
                <Text style={[typography.labelSm, styles.tabular, { color: colors.textSecondary }]}>
                  {tile.val}
                </Text>
              </GlassSurface>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Ask AI Coach Pill */}
      <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => {
          if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          router.push('/coach');
        }}
      >
        <GlassSurface tier="capsule" radius={radius.pill} contentStyle={styles.coachPillContent}>
          <View style={[styles.coachLeft, { gap: spacing.sm }]}>
            <View style={[styles.coachIconCircle, { backgroundColor: colors.overlayPill }]}>
              <Sparkles color={colors.primary} size={16} />
            </View>
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
              {!consents.ai_processing
                ? 'AI Coach Disabled (Consent Withdrawn)'
                : hideCalorieMetrics
                  ? 'Ask AI Coach • Habit Check-in'
                  : 'Ask AI Coach'}
            </Text>
          </View>
          <ChevronRight color={colors.primary} size={18} />
        </GlassSurface>
      </TouchableOpacity>

      {/* Latest Logged Meal / Empty State */}
      <View style={{ gap: spacing.sm }}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>Today's Meals</Text>
          <CircularAddButton
            onPress={() => router.push('/(tabs)/food')}
            accessibilityLabel="Log meal"
          />
        </View>

        <GlassSurface tier="blur" radius={radius.xl} contentStyle={styles.comingUpContent}>
          {latestFood ? (
            <View style={styles.comingUpLeft}>
              <View
                style={[
                  styles.mealThumbCircle,
                  {
                    backgroundColor: colors.surfaceHigh,
                    borderColor: colors.glassBorderHighlight,
                    overflow: 'hidden',
                  },
                ]}
              >
                <Image
                  source={mealDalImg}
                  style={{ width: '100%', height: '100%' }}
                  resizeMode="cover"
                />
              </View>
              <View style={styles.comingUpInfo}>
                <Text style={[typography.labelSm, styles.tabular, { color: colors.primary }]}>
                  {hideCalorieMetrics
                    ? `${latestFood.mealSlot} • ${latestFood.loggedAt}`
                    : `${latestFood.mealSlot} • ${latestFood.calories} kcal`}
                </Text>
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                  {latestFood.name}
                </Text>
                {!hideCalorieMetrics && (
                  <Text style={[typography.labelSm, styles.tabular, { color: colors.outline }]}>
                    P {latestFood.protein}g • C {latestFood.carbs}g • F {latestFood.fat}g
                  </Text>
                )}
              </View>
            </View>
          ) : (
            <View style={styles.comingUpLeft}>
              <View
                style={[
                  styles.mealThumbCircle,
                  { backgroundColor: colors.surfaceHigh, borderColor: colors.glassBorderHighlight },
                ]}
              >
                <Utensils color={colors.outline} size={20} />
              </View>
              <View style={styles.comingUpInfo}>
                <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                  No meals logged yet today
                </Text>
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  Tap Log meal or Quick Log to record your first meal.
                </Text>
              </View>
            </View>
          )}
        </GlassSurface>
      </View>

      {/* Steps & Water Grid */}
      <View
        style={[
          styles.macroTilesRow,
          wrapTilesAtScale && styles.verticalStack,
          { gap: spacing.gutter12 },
        ]}
      >
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => void handleStepsTilePress()}
          accessibilityRole="button"
          accessibilityLabel="Steps tile"
          style={styles.flex1}
        >
          <GlassSurface tier="translucent" radius={radius.xl} style={styles.flex1}>
            <View style={styles.halfHeader}>
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Steps</Text>
              <View
                style={[
                  styles.pillBadge,
                  { backgroundColor: colors.overlayPill, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelSm, styles.tabular, { color: colors.primary }]}>
                  {stepPercent}%
                </Text>
              </View>
            </View>
            <View style={styles.statLine}>
              <Text style={[typography.headlineMd, styles.tabular, { color: colors.textPrimary }]}>
                {displayStepsCount.toLocaleString()}
              </Text>
              <Text style={[typography.labelSm, { color: colors.outline }]}>
                {' '}
                {effectiveStepGoal > 0 ? `/ ${(effectiveStepGoal / 1000).toFixed(0)}k` : ''}
              </Text>
            </View>
            <View
              style={[
                styles.miniTrack,
                { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill },
              ]}
            >
              <View
                style={[
                  styles.miniFill,
                  {
                    width: `${stepPercent}%`,
                    backgroundColor: colors.steps,
                    borderRadius: radius.pill,
                  },
                ]}
              />
            </View>
            <Text
              style={[typography.labelSm, { color: colors.outline, marginTop: 4 }]}
              numberOfLines={1}
            >
              {stepsSourceLabel ? `${stepsSourceLabel} · ` : ''}
              {stepsSummary.streak.currentStreakDays > 0
                ? `${stepsSummary.streak.currentStreakDays}d streak`
                : formatLastSyncedLabel(stepsLastSyncedAt)}
            </Text>
            {!hideCalorieMetrics && stepsSummary.todayEstimatedCalories !== null && (
              <Text style={[typography.labelSm, { color: colors.textSecondary }]} numberOfLines={2}>
                Steps est.: ~{stepsSummary.todayEstimatedCalories} kcal (separate · logged
                walks/runs are already counted in steps)
              </Text>
            )}
          </GlassSurface>
        </TouchableOpacity>

        <TouchableOpacity activeOpacity={0.85} onPress={handleWaterPress} style={styles.flex1}>
          <GlassSurface tier="translucent" radius={radius.xl} style={styles.flex1}>
            <View style={styles.halfHeader}>
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Water</Text>
              <View
                style={[
                  styles.pillBadge,
                  { backgroundColor: colors.overlayPill, borderRadius: radius.pill },
                ]}
              >
                <Text
                  style={[
                    typography.labelSm,
                    styles.tabular,
                    { color: colors.water, fontWeight: '700' },
                  ]}
                >
                  +250ml
                </Text>
              </View>
            </View>
            <View style={styles.statLine}>
              <Text style={[typography.headlineMd, styles.tabular, { color: colors.textPrimary }]}>
                {waterMl.toLocaleString()}
              </Text>
              <Text style={[typography.labelSm, { color: colors.outline }]}> ml</Text>
            </View>
            <View
              style={[
                styles.miniTrack,
                { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill },
              ]}
            >
              <View
                style={[
                  styles.miniFill,
                  {
                    width: `${waterPercent}%`,
                    backgroundColor: colors.water,
                    borderRadius: radius.pill,
                  },
                ]}
              />
            </View>
          </GlassSurface>
        </TouchableOpacity>
      </View>

      {/* Workout Card */}
      <TouchableOpacity activeOpacity={0.85} onPress={() => router.push('/(tabs)/train')}>
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.workoutContent}>
          <View style={styles.workoutLeft}>
            <View
              style={[
                styles.workoutThumb,
                { backgroundColor: colors.overlayPill, borderColor: colors.glassBorderHighlight },
              ]}
            >
              <Dumbbell color={colors.primary} size={20} />
            </View>
            <View style={styles.workoutTextCol}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                Strength Training
              </Text>
              <Text style={[typography.labelMd, styles.tabular, { color: colors.outline }]}>
                {completedSets.length > 0
                  ? `${completedSets.length} set${completedSets.length === 1 ? '' : 's'} logged today`
                  : 'No sets logged today'}
              </Text>
            </View>
          </View>
          <View
            style={[
              styles.resumePill,
              {
                backgroundColor: colors.glassCapsule,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
              {completedSets.length > 0 ? 'Resume' : 'Start'}
            </Text>
          </View>
        </GlassSurface>
      </TouchableOpacity>

      {/* Quick Log FAB */}
      <View style={styles.fabContainer} pointerEvents="box-none">
        <TouchableOpacity
          style={[
            styles.fabButton,
            { backgroundColor: colors.ctaSurface, shadowColor: colors.sapphireElectric },
          ]}
          activeOpacity={0.85}
          onPress={() => {
            if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setQuickLogOpen(true);
          }}
          accessibilityRole="button"
          accessibilityLabel="Quick log"
        >
          <Plus color={colors.ctaText} size={26} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

      <QuickLogModal
        visible={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        onScanMeal={() => router.push('/(tabs)/food')}
        onSearchFood={() => router.push('/(tabs)/food')}
        onBarcode={() => router.push('/(tabs)/food')}
        onLogWater={handleWaterPress}
        onLogWeight={() => {
          if (!hideWeightMetrics) {
            setWeightSheetOpen(true);
          }
        }}
        onStartWorkout={() => router.push('/(tabs)/train')}
        allowsWeightTargets={!hideWeightMetrics}
      />

      {!hideWeightMetrics && (
        <QuickWeightSheet
          visible={weightSheetOpen}
          lastWeightKg={latestLoggedWeightKg}
          defaultUnit={profile?.weight_unit ?? 'kg'}
          onClose={() => setWeightSheetOpen(false)}
          onSaveWeightKg={async (weightKg) => {
            if (!user?.id) return;
            await logWeightOffline({
              userId: user.id,
              weightKg,
              day: selectedDateKey,
            });
          }}
        />
      )}
      {!hideCalorieMetrics && (
        <Modal
          visible={nutritionSheetMetric !== null}
          animationType="slide"
          transparent
          onRequestClose={() => setNutritionSheetMetric(null)}
        >
          <View
            style={{
              flex: 1,
              justifyContent: 'flex-end',
              backgroundColor: colors.modalBackdrop,
            }}
          >
            <View
              style={{
                backgroundColor: colors.surface,
                borderTopWidth: 1,
                borderColor: colors.outlineVariant,
                borderRadius: radius.xl,
                padding: 18,
                gap: 12,
              }}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Text style={[typography.titleLg, { color: colors.textPrimary, flex: 1 }]}>
                  {nutritionSheetMetric ?? 'Calories'} breakdown
                </Text>
                <TouchableOpacity
                  onPress={() => setNutritionSheetMetric(null)}
                  accessibilityRole="button"
                  accessibilityLabel="Close nutrition breakdown sheet"
                  style={{
                    minWidth: 48,
                    minHeight: 48,
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <X color={colors.textPrimary} size={22} />
                </TouchableOpacity>
              </View>
              {loggedFoods.length === 0 ? (
                <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                  No foods logged yet for this day.
                </Text>
              ) : (
                loggedFoods.map((item) => {
                  const valueText =
                    nutritionSheetMetric === 'Protein'
                      ? `${item.protein} g`
                      : nutritionSheetMetric === 'Carbs'
                        ? `${item.carbs} g`
                        : nutritionSheetMetric === 'Fat'
                          ? `${item.fat} g`
                          : `${item.calories} kcal`;
                  return (
                    <View
                      key={item.id}
                      style={{
                        flexDirection: 'row',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        backgroundColor: colors.surfaceContainer,
                        borderRadius: radius.md,
                        paddingHorizontal: 12,
                        paddingVertical: 10,
                      }}
                    >
                      <Text style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}>
                        {item.name}
                      </Text>
                      <Text
                        style={[
                          typography.labelMd,
                          styles.tabular,
                          { color: colors.primary, fontWeight: '700' },
                        ]}
                      >
                        {valueText}
                      </Text>
                    </View>
                  );
                })
              )}
            </View>
          </View>
        </Modal>
      )}
      <StepsRationaleModal
        visible={stepsRationaleOpen}
        onContinue={() => void handleConnectSteps()}
        onClose={() => setStepsRationaleOpen(false)}
      />
      <WhyZeroStepsModal
        visible={whyZeroStepsOpen}
        onOpenSettings={() => void openHealthStepsSettings()}
        onClose={() => setWhyZeroStepsOpen(false)}
      />
      <ManualStepsModal
        visible={manualStepsOpen}
        initialSteps={displayStepsCount}
        existingSource={stepsSummary.todaySource}
        onClose={() => setManualStepsOpen(false)}
        onSave={(steps, confirmOverwrite) => {
          if (!user?.id) return;
          void saveManualSteps({
            userId: user.id,
            steps,
            day: selectedDateKey || getLocalDayString(),
            allowOverwriteMeasured: confirmOverwrite,
          });
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  headerGreetingCol: { flex: 1, minWidth: 160 },
  titleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderWidth: 1,
  },
  avatar: {
    width: 44,
    height: 44,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  macroTilesRow: { flexDirection: 'row', flexWrap: 'wrap' },
  verticalStack: { flexDirection: 'column' },
  flex1: { flex: 1, minWidth: 96 },
  macroTileWrapped: { flexGrow: 1, flexBasis: '46%', minWidth: 140 },
  macroTileHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  macroIconBox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  macroTrack: { width: '100%', height: 6, overflow: 'hidden', marginBottom: 8 },
  macroFill: { height: '100%' },
  coachPillContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
    gap: 8,
  },
  coachLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, flexShrink: 1 },
  coachIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  comingUpContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  comingUpLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  mealThumbCircle: {
    width: 52,
    height: 52,
    borderRadius: 9999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealThumbEmoji: { fontSize: 22 },
  comingUpInfo: { flex: 1, gap: 2 },
  checkCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: 9999,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  halfHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 4,
    marginBottom: 8,
  },
  pillBadge: { paddingHorizontal: 8, paddingVertical: 2 },
  statLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  miniTrack: { width: '100%', height: 6, overflow: 'hidden' },
  miniFill: { height: '100%' },
  workoutContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    gap: 8,
  },
  workoutLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1, minWidth: 180 },
  workoutTextCol: { flex: 1, minWidth: 120 },
  workoutThumb: {
    width: 48,
    height: 48,
    borderRadius: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resumePill: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  fabContainer: { position: 'absolute', bottom: 20, right: 20 },
  fabButton: {
    width: 54,
    height: 54,
    borderRadius: 9999,
    justifyContent: 'center',
    alignItems: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.4,
    shadowRadius: 14,
    elevation: 8,
  },
  weighInCard: { padding: 14, gap: 10 },
  weighInTextCol: { gap: 4 },
  weighInActionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  weighInPrimaryBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  weighInSecondaryBtn: {
    minHeight: 48,
    paddingHorizontal: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
