import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Alert } from 'react-native';
import { Camera, CheckCircle, Scale, ShieldCheck, Trash2 } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { adaptByWeighInCadence, allocateMacros } from '@calopace/engine';
import { GlassCard, GlassSurface } from '@/components/glass';
import { CircularAddButton } from '@/components/ui/CircularAddButton';
import { Screen } from '@/components/ui/Screen';
import { Sparkline } from '@/components/ui/Sparkline';
import { SyncStatusPill } from '@/components/ui/SyncStatusPill';
import { UndoToastBanner } from '@/components/ui/UndoToastBanner';
import { useAuthStore } from '@/stores/authStore';
import { useTodayStore } from '@/stores/todayStore';
import { useProgressStore } from '@/stores/userActivityStores';
import { useTheme } from '@/theme';
import { persistAdaptedTargets } from '@/lib/sessionData';
import {
  deleteWeightLogOffline,
  loadAllUserActivityFromLocalDb,
  logWeeklyCheckInOffline,
  logWeightOffline,
  restoreDeletedRecordOffline,
} from '@/lib/syncEngine';
import { computeWeeklyTrendWeights, getLocalDayString } from '@/lib/syncTypes';

type PhotoAngle = 'front' | 'side' | 'back';
type RatingValue = 1 | 2 | 3 | 4 | 5;

export default function ProgressScreen() {
  const { colors, radius, typography, reduceMotion } = useTheme();
  const { sensitiveMode, allowsCalorieTargets, allowsWeightTargets, profile, consents, user } =
    useAuthStore();
  const { calorieTarget, waterTargetMl, stepTarget, setTargets } = useTodayStore();
  const { weightEntries, checkIns, appliedCheckIn, setAppliedCheckIn } = useProgressStore();

  const hideWeightAndCalories =
    sensitiveMode ||
    !allowsCalorieTargets ||
    !allowsWeightTargets ||
    Boolean(profile?.eating_disorder_history) ||
    calorieTarget === null;

  const [photoAngle, setPhotoAngle] = useState<PhotoAngle>('front');
  const [weightInput, setWeightInput] = useState(
    profile?.weight_kg ? String(profile.weight_kg) : '',
  );
  const [waistInput, setWaistInput] = useState('');
  const [adherencePct, setAdherencePct] = useState(85);
  const [energyRating, setEnergyRating] = useState<RatingValue>(4);
  const [hungerRating, setHungerRating] = useState<RatingValue>(2);
  const [sorenessRating, setSorenessRating] = useState<RatingValue>(2);
  const [lastDeletedWeight, setLastDeletedWeight] = useState<{ id: string; day: string } | null>(
    null,
  );

  useEffect(() => {
    if (user?.id) {
      void loadAllUserActivityFromLocalDb(user.id);
    }
  }, [user?.id]);

  const sex = profile?.sex ?? 'male';
  const goal = profile?.goal ?? 'fat_loss';

  const trend = useMemo(
    () => computeWeeklyTrendWeights(weightEntries, profile?.weight_kg ?? null),
    [weightEntries, profile?.weight_kg],
  );

  const displayWeightKg = trend.latestWeightKg ?? profile?.weight_kg ?? null;

  const weighInFrequency = profile?.weigh_in_frequency ?? 'weekly';
  const latestCheckinDay = checkIns[0]?.day;
  const daysSinceLastAdaptation = latestCheckinDay
    ? Math.max(
        0,
        Math.round((Date.parse(getLocalDayString()) - Date.parse(latestCheckinDay)) / 86_400_000),
      )
    : undefined;

  const adaptation = useMemo(() => {
    if (hideWeightAndCalories || calorieTarget === null) {
      return null;
    }
    return adaptByWeighInCadence({
      frequency: weighInFrequency,
      entries: weightEntries.map((w) => ({ day: w.day, weightKg: w.weightKg })),
      referenceDay: getLocalDayString(),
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
        'Health Data consent is withdrawn. Re-enable it in Me → Privacy Consents to log weight.',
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
          'Health Data consent is withdrawn. Re-enable it in Me → Privacy Consents to save check-ins.',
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

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View style={{ gap: 4 }}>
          <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>Progress</Text>
          <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
            {weightEntries.length > 0 ? 'Logged Check-Ins' : 'Baseline Profile'}
          </Text>
        </View>
        <View style={{ alignItems: 'flex-end', gap: 6 }}>
          <SyncStatusPill compact />
          <View
            style={[
              styles.onTrackPill,
              {
                backgroundColor: colors.overlayPill,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}>
              {appliedCheckIn ? 'Updated' : 'Active'}
            </Text>
          </View>
        </View>
      </View>

      {hideWeightAndCalories ? (
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.sensitiveBox}>
          <ShieldCheck color={colors.primary} size={22} />
          <View style={{ flex: 1 }}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              Habit Adherence Tracking
            </Text>
            <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
              Weight and calorie targets are withheld for your safety mode settings.
            </Text>
          </View>
        </GlassSurface>
      ) : (
        <View style={styles.grid2Col}>
          <GlassSurface tier="translucent" radius={radius.xl} style={styles.halfCard}>
            <View style={styles.metricTop}>
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Weight</Text>
            </View>
            <Text style={[typography.headlineMd, styles.tabular, { color: colors.textPrimary }]}>
              {displayWeightKg !== null ? `${displayWeightKg} kg` : '—'}
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline, marginTop: 4 }]}>
              {trend.currentTrendKg !== null
                ? `7d trend: ${trend.currentTrendKg} kg`
                : profile?.target_weight_kg
                  ? `Goal: ${profile.target_weight_kg} kg`
                  : 'No target set'}
            </Text>
          </GlassSurface>

          <GlassSurface tier="translucent" radius={radius.xl} style={styles.halfCard}>
            <View style={styles.metricTop}>
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Adherence</Text>
            </View>
            <Text style={[typography.headlineMd, styles.tabular, { color: colors.textPrimary }]}>
              {weightEntries.length > 0 || checkIns.length > 0 ? `${adherencePct}%` : '—'}
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline, marginTop: 4 }]}>
              {checkIns.length > 0
                ? `${checkIns.length} check-in${checkIns.length === 1 ? '' : 's'} saved`
                : 'No weekly check-ins yet'}
            </Text>
          </GlassSurface>
        </View>
      )}

      {!hideWeightAndCalories && (
        <GlassCard
          tier="translucent"
          title="Log Weight"
          badge={weightEntries.length > 0 ? `${weightEntries.length} logged` : 'Local-first'}
          icon={<Scale color={colors.primary} size={18} />}
        >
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
          <Text style={[typography.labelSm, { color: colors.textMuted, marginTop: 8 }]}>
            Daily weigh-ins are smoothed into a 7-day average so normal water shifts do not skew
            your plan.
          </Text>

          {lastDeletedWeight && user?.id && (
            <View style={{ marginTop: 10 }}>
              <UndoToastBanner
                message={`Removed ${lastDeletedWeight.day} entry`}
                onUndo={() => {
                  const id = lastDeletedWeight.id;
                  setLastDeletedWeight(null);
                  void restoreDeletedRecordOffline('weight_logs', user.id, id);
                }}
                onDismiss={() => setLastDeletedWeight(null)}
              />
            </View>
          )}

          {weightEntries.length > 0 && (
            <View style={{ gap: 6, marginTop: 12 }}>
              {[...weightEntries]
                .slice(-5)
                .reverse()
                .map((entry, idx) => (
                  <View
                    key={entry.id ?? `${entry.day}-${idx}`}
                    style={[
                      styles.weightEntryRow,
                      { backgroundColor: colors.glassTranslucent, borderRadius: radius.md },
                    ]}
                  >
                    <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
                      {entry.day}
                    </Text>
                    <Text
                      style={[
                        typography.labelLg,
                        styles.tabular,
                        { color: colors.textPrimary, fontWeight: '700' },
                      ]}
                    >
                      {entry.weightKg} kg{entry.waistCm ? ` • ${entry.waistCm} cm` : ''}
                    </Text>
                    {user?.id && entry.id && (
                      <TouchableOpacity
                        onPress={() => {
                          setLastDeletedWeight({ id: entry.id!, day: entry.day });
                          void deleteWeightLogOffline(user.id, entry.id!);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Delete weight ${entry.day}`}
                        hitSlop={8}
                      >
                        <Trash2 color={colors.outline} size={15} />
                      </TouchableOpacity>
                    )}
                  </View>
                ))}
            </View>
          )}
        </GlassCard>
      )}

      {!hideWeightAndCalories && (
        <GlassCard
          tier="translucent"
          title="Weight Trend (7-Day Rolling)"
          badge={
            trend.currentTrendKg !== null && trend.previousTrendKg !== null
              ? `${trend.previousTrendKg} → ${trend.currentTrendKg} kg`
              : 'Baseline'
          }
        >
          {weightEntries.length >= 2 ? (
            <Sparkline values={weightEntries.map((w) => w.weightKg)} />
          ) : (
            <Text style={[typography.bodySm, { color: colors.textMuted }]}>
              No weight check-in trend yet. Log at least 2 weight entries to chart your trend.
            </Text>
          )}
        </GlassCard>
      )}

      {!hideWeightAndCalories && adaptation && (
        <GlassCard
          tier="blur"
          title="Weekly Check-In Adaptation"
          icon={<CheckCircle color={colors.primary} size={18} />}
          badge={appliedCheckIn ? 'Saved' : 'Ready'}
        >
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
                            backgroundColor: active ? colors.primaryContainer : colors.surfaceHigh,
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
                    styles.weightEntryRow,
                    { backgroundColor: colors.glassTranslucent, borderRadius: radius.md },
                  ]}
                >
                  <Text style={[typography.labelSm, { color: colors.outline }]}>{ci.day}</Text>
                  <Text style={[typography.labelSm, styles.tabular, { color: colors.textPrimary }]}>
                    {ci.proposed_calories ?? ci.previous_calories} kcal • {ci.adherence_percent}%
                    adh
                  </Text>
                </View>
              ))}
            </View>
          )}
        </GlassCard>
      )}

      <GlassCard
        tier="translucent"
        title="Progress Photos (On-Device)"
        subtitle="Front & Side • Encrypted locally"
        icon={<Camera color={colors.primary} size={18} />}
      >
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
                      fontWeight: active ? '700' : '500',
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
          style={[
            styles.addPhotoBtn,
            {
              backgroundColor: colors.overlayPill,
              borderColor: colors.glassBorderHighlight,
              borderRadius: radius.pill,
            },
          ]}
          activeOpacity={0.8}
        >
          <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
            Add {photoAngle.toUpperCase()} Ghost Photo
          </Text>
        </TouchableOpacity>
      </GlassCard>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  onTrackPill: { paddingHorizontal: 12, paddingVertical: 5, borderWidth: 1 },
  sensitiveBox: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  grid2Col: { flexDirection: 'row', gap: 12 },
  halfCard: { flex: 1 },
  metricTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  weightInputsRow: { flexDirection: 'row', gap: 8 },
  weightInput: {
    flex: 1,
    height: 44,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  weightEntryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  adherenceSelect: { gap: 6, marginBottom: 10 },
  adherencePills: { flexDirection: 'row', gap: 6 },
  adhPill: { flex: 1, paddingVertical: 6, alignItems: 'center' },
  ratingsGrid: { gap: 6, marginBottom: 10 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  acceptBtn: { height: 44, alignItems: 'center', justifyContent: 'center' },
  angleTabsRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  angleTab: { flex: 1, paddingVertical: 7, alignItems: 'center' },
  addPhotoBtn: { height: 42, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
});
