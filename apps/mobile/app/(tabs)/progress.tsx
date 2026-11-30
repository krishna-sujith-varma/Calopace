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
import { useTheme } from '@/theme';

type PhotoAngle = 'front' | 'side' | 'back';

export default function ProgressScreen() {
  const { colors, radius, typography, reduceMotion } = useTheme();
  const { sensitiveMode, allowsCalorieTargets, allowsWeightTargets, profile } = useAuthStore();
  const { calorieTarget, waterTargetMl, stepTarget, setTargets } = useTodayStore();

  const hideWeightAndCalories =
    sensitiveMode || !allowsCalorieTargets || !allowsWeightTargets || calorieTarget === null;

  const [photoAngle, setPhotoAngle] = useState<PhotoAngle>('front');
  const [adherencePct, setAdherencePct] = useState(88);
  const [appliedCheckIn, setAppliedCheckIn] = useState(false);

  const sex = profile?.sex ?? 'male';
  const goal = profile?.goal ?? 'fat_loss';
  const weightKg = profile?.weight_kg ?? 74.2;
  const previousWeight = 74.8;

  const adaptation = useMemo(() => {
    if (hideWeightAndCalories || calorieTarget === null) return null;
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
  }, [hideWeightAndCalories, calorieTarget, weightKg, goal, sex, adherencePct]);

  const handleApplyAdjustment = () => {
    if (!adaptation) return;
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
            Week 4 • Steady Pace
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
            On Track
          </Text>
        </View>
      </View>

      {hideWeightAndCalories ? (
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.sensitiveBox}>
          <ShieldCheck color={colors.primary} size={22} />
          <View style={{ flex: 1 }}>
            <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
              Adherence: {adherencePct}% (6 / 7 Days)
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
              <View
                style={[
                  styles.pillSm,
                  { backgroundColor: colors.overlayPill, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelSm, styles.tabular, { color: colors.primary }]}>
                  -0.6 kg
                </Text>
              </View>
            </View>
            <Text style={[typography.headlineMd, styles.tabular, { color: colors.textPrimary }]}>
              {weightKg} kg
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline, marginTop: 4 }]}>
              Goal: {profile?.target_weight_kg ?? 71.0} kg
            </Text>
          </GlassSurface>

          <GlassSurface tier="translucent" radius={radius.xl} style={styles.halfCard}>
            <View style={styles.metricTop}>
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Adherence</Text>
              <View
                style={[
                  styles.pillSm,
                  { backgroundColor: colors.overlayPill, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelSm, styles.tabular, { color: colors.primary }]}>
                  +4%
                </Text>
              </View>
            </View>
            <Text style={[typography.headlineMd, styles.tabular, { color: colors.textPrimary }]}>
              {adherencePct}%
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline, marginTop: 4 }]}>
              6 / 7 days hit
            </Text>
          </GlassSurface>
        </View>
      )}

      {!hideWeightAndCalories && (
        <GlassCard
          tier="translucent"
          title="7-Day Weight Trend"
          badge={`${previousWeight} → ${weightKg} kg`}
        >
          <Sparkline values={[75.0, 74.9, 74.8, 74.7, 74.5, 74.3, weightKg]} />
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
