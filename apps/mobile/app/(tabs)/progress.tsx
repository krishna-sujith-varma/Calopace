import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Camera, CheckCircle, ShieldCheck } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { adaptWeekly, allocateMacros } from '@calopace/engine';
import { GlassCard, GlassSurface } from '@/components/glass';
import { Screen } from '@/components/ui/Screen';
import { Sparkline } from '@/components/ui/Sparkline';
import { useAuthStore } from '@/stores/authStore';
import { useTodayStore } from '@/stores/todayStore';
import { useProgressStore } from '@/stores/userActivityStores';
import { useTheme } from '@/theme';

type PhotoAngle = 'front' | 'side' | 'back';

export default function ProgressScreen() {
  const { colors, radius, typography, reduceMotion } = useTheme();
  const { sensitiveMode, allowsCalorieTargets, allowsWeightTargets, profile, consents } =
    useAuthStore();
  const { calorieTarget, waterTargetMl, stepTarget, setTargets } = useTodayStore();
  const { weightEntries, appliedCheckIn, setAppliedCheckIn } = useProgressStore();

  const hideWeightAndCalories =
    sensitiveMode || !allowsCalorieTargets || !allowsWeightTargets || calorieTarget === null;

  const [photoAngle, setPhotoAngle] = useState<PhotoAngle>('front');
  const [adherencePct, setAdherencePct] = useState(80);

  const sex = profile?.sex ?? 'male';
  const goal = profile?.goal ?? 'fat_loss';
  const weightKg =
    weightEntries.length > 0
      ? weightEntries[weightEntries.length - 1]!.weightKg
      : (profile?.weight_kg ?? null);
  const previousWeight =
    weightEntries.length > 1 ? weightEntries[weightEntries.length - 2]!.weightKg : weightKg;

  const adaptation = useMemo(() => {
    if (
      hideWeightAndCalories ||
      calorieTarget === null ||
      weightKg === null ||
      previousWeight === null
    ) {
      return null;
    }
    return adaptWeekly({
      currentWeightKg: weightKg,
      previousWeightKg: previousWeight,
      previousCalories: calorieTarget,
      goal,
      sex,
      energyRating: 4,
      hungerRating: 2,
      sorenessRating: 2,
      adherencePercent: adherencePct,
      daysSinceCheckIn: 7,
    });
  }, [hideWeightAndCalories, calorieTarget, weightKg, previousWeight, goal, sex, adherencePct]);

  const handleApplyAdjustment = () => {
    if (!adaptation || weightKg === null || !consents.health_data) return;
    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const updatedMacros = allocateMacros(adaptation.newCalories, weightKg, goal);
    setTargets({
      calories: adaptation.newCalories,
      protein: updatedMacros.proteinGrams,
      carbs: updatedMacros.carbsGrams,
      fat: updatedMacros.fatGrams,
      water: waterTargetMl,
      steps: stepTarget,
    });
    setAppliedCheckIn(true);
  };

  return (
    <Screen>
      <View style={styles.headerRow}>
        <View>
          <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>Progress</Text>
          <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
            {weightEntries.length > 0 ? 'Logged Check-Ins' : 'Baseline Profile'}
          </Text>
        </View>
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
              {weightKg !== null ? `${weightKg} kg` : '—'}
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline, marginTop: 4 }]}>
              {profile?.target_weight_kg ? `Goal: ${profile.target_weight_kg} kg` : 'No target set'}
            </Text>
          </GlassSurface>

          <GlassSurface tier="translucent" radius={radius.xl} style={styles.halfCard}>
            <View style={styles.metricTop}>
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Adherence</Text>
            </View>
            <Text style={[typography.headlineMd, styles.tabular, { color: colors.textPrimary }]}>
              {weightEntries.length > 0 ? `${adherencePct}%` : '—'}
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline, marginTop: 4 }]}>
              {weightEntries.length > 0 ? 'Check-in input' : 'No weekly check-ins yet'}
            </Text>
          </GlassSurface>
        </View>
      )}

      {!hideWeightAndCalories && (
        <GlassCard
          tier="translucent"
          title="Weight Trend"
          badge={
            weightEntries.length >= 2 && previousWeight !== null && weightKg !== null
              ? `${previousWeight} → ${weightKg} kg`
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
          badge={appliedCheckIn ? 'Applied' : 'Ready'}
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

          <Text style={[typography.bodyMd, { color: colors.textSecondary, marginBottom: 12 }]}>
            {adaptation.reason}
          </Text>

          <TouchableOpacity
            style={[
              styles.acceptBtn,
              {
                backgroundColor: appliedCheckIn ? colors.success : colors.primary,
                borderRadius: radius.pill,
              },
            ]}
            onPress={handleApplyAdjustment}
            activeOpacity={0.85}
          >
            <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
              {appliedCheckIn
                ? `Confirmed • ${adaptation.newCalories.toLocaleString()} kcal`
                : adaptation.calorieChange === 0
                  ? `Maintain ${adaptation.newCalories.toLocaleString()} kcal`
                  : `Accept ${adaptation.calorieChange > 0 ? '+' : ''}${adaptation.calorieChange} kcal (${adaptation.newCalories} kcal)`}
            </Text>
          </TouchableOpacity>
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
  pillSm: { paddingHorizontal: 8, paddingVertical: 2 },
  adherenceSelect: { gap: 6, marginBottom: 10 },
  adherencePills: { flexDirection: 'row', gap: 6 },
  adhPill: { flex: 1, paddingVertical: 6, alignItems: 'center' },
  acceptBtn: { height: 44, alignItems: 'center', justifyContent: 'center' },
  angleTabsRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  angleTab: { flex: 1, paddingVertical: 7, alignItems: 'center' },
  addPhotoBtn: { height: 42, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
});
