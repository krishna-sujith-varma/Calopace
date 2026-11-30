import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Svg, { Path, Defs, LinearGradient, Stop, Circle } from 'react-native-svg';
import { Camera, CheckCircle, ShieldCheck } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { adaptWeekly } from '@calopace/engine';
import { GlassCard, GlassSurface } from '@/components/glass';
import { SapphireBackdrop } from '@/components/ui/SapphireBackdrop';
import { useAuthStore } from '@/stores/authStore';
import { useTodayStore } from '@/stores/todayStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';

type PhotoAngle = 'front' | 'side' | 'back';

export default function ProgressScreen() {
  const { sensitiveMode, profile } = useAuthStore();
  const {
    calorieTarget,
    proteinTarget,
    carbsTarget,
    fatTarget,
    waterTargetMl,
    stepTarget,
    setTargets,
  } = useTodayStore();

  const [photoAngle, setPhotoAngle] = useState<PhotoAngle>('front');
  const [adherencePct, setAdherencePct] = useState(88);
  const [appliedCheckIn, setAppliedCheckIn] = useState(false);

  const sex = profile?.sex ?? 'male';
  const goal = profile?.goal ?? 'fat_loss';
  const currentWeight = 74.2;
  const previousWeight = 74.8;

  const adaptation = useMemo(() => {
    return adaptWeekly({
      currentWeightKg: currentWeight,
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
  }, [calorieTarget, goal, sex, adherencePct]);

  const handleApplyAdjustment = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setTargets({
      calories: adaptation.newCalories,
      protein: proteinTarget,
      carbs: Math.max(50, carbsTarget + Math.round(adaptation.calorieChange / 4)),
      fat: fatTarget,
      water: waterTargetMl,
      steps: stepTarget,
    });
    setAppliedCheckIn(true);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <SapphireBackdrop />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.screenTitle}>Progress</Text>
            <Text style={styles.screenSubtitle}>Week 4 • Steady Pace</Text>
          </View>
          <View style={styles.onTrackPill}>
            <Text style={styles.onTrackText}>On Track</Text>
          </View>
        </View>

        {/* Vaulta-Style 2-Column Metric Glass Cards */}
        {sensitiveMode ? (
          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.sensitiveBox}>
            <ShieldCheck color={colors.dark.sapphireIce} size={22} />
            <View style={{ flex: 1 }}>
              <Text style={styles.sensitiveTitle}>Adherence: {adherencePct}% (6 / 7 Days)</Text>
              <Text style={styles.sensitiveSub}>
                Scale weight metrics are concealed in Sensitive Mode.
              </Text>
            </View>
          </GlassSurface>
        ) : (
          <View style={styles.grid2Col}>
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.halfCard}>
              <View style={styles.metricTop}>
                <Text style={styles.metricTitle}>Weight</Text>
                <View style={styles.deltaPill}>
                  <Text style={styles.deltaPillText}>-0.6 kg</Text>
                </View>
              </View>
              <Text style={styles.metricBig}>{currentWeight} kg</Text>
              <Text style={styles.metricGoal}>Goal: {profile?.target_weight_kg ?? 71.0} kg</Text>
            </GlassSurface>

            <GlassSurface tier="translucent" radius={radius.xl} style={styles.halfCard}>
              <View style={styles.metricTop}>
                <Text style={styles.metricTitle}>Adherence</Text>
                <View style={styles.icePill}>
                  <Text style={styles.icePillText}>+4%</Text>
                </View>
              </View>
              <Text style={styles.metricBig}>{adherencePct}%</Text>
              <Text style={styles.metricGoal}>6 / 7 days hit</Text>
            </GlassSurface>
          </View>
        )}

        {/* Sapphire Sparkline Trend Card */}
        {!sensitiveMode && (
          <GlassCard
            tier="translucent"
            title="7-Day Weight Trend"
            badge={`${previousWeight} → ${currentWeight} kg`}
          >
            <Svg width="100%" height={110} viewBox="0 0 320 100">
              <Defs>
                <LinearGradient id="sparkArea" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0%" stopColor={colors.dark.sapphireAzure} stopOpacity="0.45" />
                  <Stop offset="100%" stopColor={colors.dark.sapphireDeep} stopOpacity="0" />
                </LinearGradient>
                <LinearGradient id="sparkLine" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0%" stopColor={colors.dark.sapphireElectric} />
                  <Stop offset="100%" stopColor={colors.dark.sapphireIce} />
                </LinearGradient>
              </Defs>
              <Path
                d="M10 28 C60 32, 95 45, 140 42 C185 39, 230 62, 310 74 L310 95 L10 95 Z"
                fill="url(#sparkArea)"
              />
              <Path
                d="M10 28 C60 32, 95 45, 140 42 C185 39, 230 62, 310 74"
                stroke="url(#sparkLine)"
                strokeWidth={3}
                strokeLinecap="round"
                fill="none"
              />
              <Circle cx={310} cy={74} r={4.5} fill={colors.dark.sapphireIce} />
            </Svg>
          </GlassCard>
        )}

        {/* Weekly Check-In Adaptation Card (Engine adaptWeekly) */}
        <GlassCard
          tier="blur"
          title="Weekly Check-In Adaptation"
          icon={<CheckCircle color={colors.dark.sapphireIce} size={18} />}
          badge={appliedCheckIn ? 'Applied' : 'Ready'}
        >
          <View style={styles.adherenceSelect}>
            <Text style={styles.adherenceLabel}>Weekly Consistency Check:</Text>
            <View style={styles.adherencePills}>
              {[65, 80, 88, 95].map((pct) => (
                <TouchableOpacity
                  key={pct}
                  style={[styles.adhPill, adherencePct === pct && styles.adhPillActive]}
                  onPress={() => {
                    setAdherencePct(pct);
                    setAppliedCheckIn(false);
                  }}
                >
                  <Text
                    style={[styles.adhPillText, adherencePct === pct && styles.adhPillTextActive]}
                  >
                    {pct}%
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          <Text style={styles.adaptationReason}>{adaptation.reason}</Text>

          {!sensitiveMode && (
            <TouchableOpacity
              style={[styles.acceptBtn, appliedCheckIn && styles.acceptBtnDone]}
              onPress={handleApplyAdjustment}
              activeOpacity={0.85}
            >
              <Text style={styles.acceptBtnText}>
                {appliedCheckIn
                  ? `Confirmed • ${adaptation.newCalories.toLocaleString()} kcal`
                  : adaptation.calorieChange === 0
                    ? `Maintain ${adaptation.newCalories.toLocaleString()} kcal`
                    : `Accept ${adaptation.calorieChange > 0 ? '+' : ''}${adaptation.calorieChange} kcal (${adaptation.newCalories} kcal)`}
              </Text>
            </TouchableOpacity>
          )}
        </GlassCard>

        {/* On-Device Progress Photos */}
        <GlassCard
          tier="translucent"
          title="Progress Photos (On-Device)"
          subtitle="Front & Side • Encrypted locally"
          icon={<Camera color={colors.dark.sapphireIce} size={18} />}
        >
          <View style={styles.angleTabsRow}>
            {(['front', 'side', 'back'] as PhotoAngle[]).map((ang) => (
              <TouchableOpacity
                key={ang}
                style={[styles.angleTab, photoAngle === ang && styles.angleTabActive]}
                onPress={() => setPhotoAngle(ang)}
              >
                <Text
                  style={[styles.angleTabText, photoAngle === ang && styles.angleTabTextActive]}
                >
                  {ang.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TouchableOpacity style={styles.addPhotoBtn} activeOpacity={0.8}>
            <Text style={styles.addPhotoText}>Add {photoAngle.toUpperCase()} Ghost Photo</Text>
          </TouchableOpacity>
        </GlassCard>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.dark.bgStart },
  scrollContent: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.xs,
    paddingBottom: spacing.xxl * 2,
    gap: spacing.md,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  screenTitle: { ...typography.headlineMd, color: colors.dark.textPrimary },
  screenSubtitle: { ...typography.labelMd, color: colors.dark.textSecondary },
  onTrackPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
  },
  onTrackText: { ...typography.labelSm, color: colors.dark.sapphireIce, fontWeight: '700' },
  sensitiveBox: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sensitiveTitle: { ...typography.titleMd, color: colors.dark.textPrimary },
  sensitiveSub: { ...typography.bodySm, color: colors.dark.textSecondary },
  grid2Col: { flexDirection: 'row', gap: spacing.gutter12 },
  halfCard: { flex: 1 },
  metricTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  metricTitle: { ...typography.labelMd, color: colors.dark.textSecondary },
  deltaPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.3)',
  },
  deltaPillText: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontVariant: ['tabular-nums'],
  },
  icePill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(203, 233, 253, 0.2)',
  },
  icePillText: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontVariant: ['tabular-nums'],
  },
  metricBig: {
    ...typography.headlineMd,
    color: colors.dark.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  metricGoal: { ...typography.labelSm, color: colors.dark.outline, marginTop: 4 },
  adherenceSelect: { gap: 6, marginBottom: 10 },
  adherenceLabel: { ...typography.labelSm, color: colors.dark.textSecondary },
  adherencePills: { flexDirection: 'row', gap: 6 },
  adhPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    alignItems: 'center',
  },
  adhPillActive: { backgroundColor: colors.dark.sapphireElectric },
  adhPillText: { ...typography.labelSm, color: colors.dark.textSecondary },
  adhPillTextActive: { color: '#FFFFFF', fontWeight: '700' },
  adaptationReason: { ...typography.bodyMd, color: colors.dark.textSecondary, marginBottom: 12 },
  acceptBtn: {
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.sapphireIce,
    alignItems: 'center',
    justifyContent: 'center',
  },
  acceptBtnDone: { backgroundColor: colors.dark.success },
  acceptBtnText: {
    ...typography.labelLg,
    color: colors.dark.sapphireDeep,
    fontWeight: '800',
  },
  angleTabsRow: { flexDirection: 'row', gap: 6, marginBottom: 12 },
  angleTab: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    alignItems: 'center',
  },
  angleTabActive: { backgroundColor: colors.dark.sapphireElectric },
  angleTabText: { ...typography.labelSm, color: colors.dark.textSecondary },
  angleTabTextActive: { color: '#FFFFFF', fontWeight: '700' },
  addPhotoBtn: {
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  addPhotoText: { ...typography.labelMd, color: colors.dark.sapphireIce, fontWeight: '700' },
});
