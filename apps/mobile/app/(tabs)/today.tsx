import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Flame, Footprints, Droplets, Sparkles, Dumbbell, ChevronRight } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography } from '../../src/theme/tokens';
import { GlassCard, GlassSurface } from '../../src/components/glass';
import { ProgressRing, MacroBar, WeekAdherenceStrip, QuickLogModal } from '../../src/components/ui';
import { useTodayStore } from '../../src/stores/todayStore';
import { useAuthStore } from '../../src/stores/authStore';

export default function TodayScreen() {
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
    quickLogOpen,
    setQuickLogOpen,
    logWater,
  } = useTodayStore();

  const { sensitiveMode, streakDays } = useAuthStore();

  const caloriesLeft = Math.max(0, calorieTarget - caloriesLogged);

  const handleWaterPress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logWater(250);
  };

  const stepsHistogram = [
    { height: 45 },
    { height: 75 },
    { height: 50 },
    { height: 85 },
    { height: 60 },
    { height: 90 },
    { height: 78, active: true },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* iOS Large-Title Header */}
        <View style={styles.headerRow}>
          <View>
            <View style={styles.titleRow}>
              <Text style={styles.headerTitle}>Today</Text>
              <View style={styles.streakBadge}>
                <Flame color={colors.dark.stepsNeon} size={14} fill={colors.dark.stepsNeon} />
                <Text style={styles.streakText}>{streakDays}</Text>
              </View>
            </View>
            <Text style={styles.headerSubtitle}>Sunday, 29 November • iOS Adaptive</Text>
          </View>

          <View style={styles.avatar}>
            <Text style={styles.avatarText}>AR</Text>
          </View>
        </View>

        {/* 7-Day Week Adherence Strip */}
        <WeekAdherenceStrip />

        {/* Nutrition Hero Card (Blur Tier) */}
        <GlassCard tier="blur" style={styles.sectionMargin}>
          <View style={styles.cardHeader}>
            <View style={styles.cardTitleGroup}>
              <Flame color={colors.dark.calories} size={20} fill={colors.dark.calories} />
              <Text style={styles.cardTitle}>Nutrition</Text>
            </View>
            <View style={styles.remainingPill}>
              <Text style={styles.remainingPillText}>
                {sensitiveMode ? 'On Target' : `${caloriesLeft.toLocaleString()} kcal left`}
              </Text>
            </View>
          </View>

          <View style={styles.nutritionRow}>
            <View style={styles.calorieTexts}>
              {sensitiveMode ? (
                <Text style={styles.calorieValue}>Consistent</Text>
              ) : (
                <View style={styles.calorieNumbers}>
                  <Text style={styles.calorieValue}>{caloriesLogged.toLocaleString()}</Text>
                  <Text style={styles.calorieTarget}> / {calorieTarget.toLocaleString()} kcal</Text>
                </View>
              )}
              <Text style={styles.calorieSubtext}>Dal tadka, 2 rotis & paneer logged</Text>
            </View>

            <ProgressRing
              size={64}
              strokeWidth={7}
              current={caloriesLogged}
              target={calorieTarget}
              color={colors.dark.calories}
              showCenterText={!sensitiveMode}
            />
          </View>

          {/* Macro Breakdown Bars */}
          {!sensitiveMode && (
            <View style={styles.macroGrid}>
              <View style={styles.macroCol}>
                <MacroBar
                  label="Protein"
                  currentGrams={proteinLogged}
                  targetGrams={proteinTarget}
                  color={colors.dark.macroProtein}
                />
              </View>
              <View style={styles.macroCol}>
                <MacroBar
                  label="Carbs"
                  currentGrams={carbsLogged}
                  targetGrams={carbsTarget}
                  color={colors.dark.macroCarbs}
                />
              </View>
              <View style={styles.macroCol}>
                <MacroBar
                  label="Fat"
                  currentGrams={fatLogged}
                  targetGrams={fatTarget}
                  color={colors.dark.macroFat}
                />
              </View>
            </View>
          )}
        </GlassCard>

        {/* 2-Column Grid: Steps & Water */}
        <View style={styles.grid2Col}>
          {/* Steps Card */}
          <GlassSurface tier="translucent" style={styles.halfCard}>
            <View style={styles.halfCardInner}>
              <View style={styles.halfCardHeader}>
                <View style={styles.cardTitleGroup}>
                  <Footprints color={colors.dark.steps} size={16} />
                  <Text style={styles.halfCardTitle}>Steps</Text>
                </View>
                <Text style={styles.badgeText}>HealthKit</Text>
              </View>

              {/* Mini Histogram */}
              <View style={styles.histogram}>
                {stepsHistogram.map((bar, i) => (
                  <View
                    key={i}
                    style={[
                      styles.histBar,
                      { height: `${bar.height}%` },
                      bar.active && styles.histBarActive,
                    ]}
                  />
                ))}
              </View>

              <View style={styles.statLine}>
                <Text style={styles.statBig}>{stepCount.toLocaleString()}</Text>
                <Text style={styles.statSub}>/ {(stepTarget / 1000).toFixed(0)}k</Text>
              </View>
            </View>
          </GlassSurface>

          {/* Water Card (Interactive: tap to add 250ml) */}
          <TouchableOpacity activeOpacity={0.8} onPress={handleWaterPress} style={styles.halfCard}>
            <GlassSurface tier="translucent" style={styles.fillHeight}>
              <View style={styles.halfCardInner}>
                <View style={styles.halfCardHeader}>
                  <View style={styles.cardTitleGroup}>
                    <Droplets color={colors.dark.water} size={16} />
                    <Text style={styles.halfCardTitle}>Water</Text>
                  </View>
                  <Text style={[styles.badgeText, { color: colors.dark.water, fontWeight: '700' }]}>
                    +250 ml
                  </Text>
                </View>

                <View style={styles.ringCenter}>
                  <ProgressRing
                    size={46}
                    strokeWidth={5}
                    current={waterMl}
                    target={waterTargetMl}
                    color={colors.dark.water}
                    showCenterText={true}
                  />
                </View>

                <View style={styles.statLine}>
                  <Text style={styles.statBig}>{waterMl.toLocaleString()}</Text>
                  <Text style={styles.statSub}>/ {(waterTargetMl / 1000).toFixed(1)} L</Text>
                </View>
              </View>
            </GlassSurface>
          </TouchableOpacity>
        </View>

        {/* AI Coach Suggestion Pill Card */}
        <TouchableOpacity activeOpacity={0.8}>
          <GlassSurface tier="translucent" radius={radius.pill} style={styles.coachPill}>
            <View style={styles.coachPillInner}>
              <View style={styles.coachLeft}>
                <Sparkles color={colors.dark.stepsNeon} size={18} />
                <Text style={styles.coachText}>Ask coach: "Swap dinner for protein?"</Text>
              </View>
              <ChevronRight color={colors.dark.textMuted} size={16} />
            </View>
          </GlassSurface>
        </TouchableOpacity>

        {/* Today's Workout Card */}
        <GlassCard tier="blur" style={styles.workoutCard}>
          <View style={styles.workoutHeader}>
            <View>
              <Text style={styles.workoutTag}>TODAY'S WORKOUT</Text>
              <Text style={styles.workoutTitle}>Upper Body Strength</Text>
            </View>
            <View style={styles.timeBadge}>
              <Text style={styles.timeBadgeText}>45 min</Text>
            </View>
          </View>
          <View style={styles.workoutFooter}>
            <Text style={styles.workoutSubtitle}>5 exercises • Progression ready</Text>
            <TouchableOpacity
              style={styles.startButton}
              activeOpacity={0.8}
              onPress={() => {
                void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              }}
            >
              <Dumbbell color="#FFFFFF" size={14} />
              <Text style={styles.startButtonText}>Start</Text>
            </TouchableOpacity>
          </View>
        </GlassCard>
      </ScrollView>

      {/* Floating Center Action Button for Quick Log */}
      <View style={styles.fabContainer} pointerEvents="box-none">
        <TouchableOpacity
          style={styles.fabButton}
          activeOpacity={0.85}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setQuickLogOpen(true);
          }}
        >
          <Text style={styles.fabIcon}>+</Text>
        </TouchableOpacity>
      </View>

      {/* Quick Log Modal Sheet */}
      <QuickLogModal
        visible={quickLogOpen}
        onClose={() => setQuickLogOpen(false)}
        onLogWater={() => logWater(250)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.dark.bgStart,
  },
  scrollContent: {
    paddingHorizontal: spacing.pageMargin,
    paddingTop: spacing.xs,
    paddingBottom: 90,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  headerTitle: {
    ...typography.headlineLg,
    color: colors.dark.textPrimary,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.dark.outlineVariant,
  },
  streakText: {
    ...typography.labelSm,
    fontWeight: '800',
    color: colors.dark.stepsNeon,
  },
  headerSubtitle: {
    ...typography.bodyMd,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.dark.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    ...typography.labelMd,
    fontWeight: '800',
    color: colors.dark.primary,
  },
  sectionMargin: {
    marginTop: spacing.xs,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cardTitle: {
    ...typography.titleLg,
    color: colors.dark.textPrimary,
  },
  remainingPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  remainingPillText: {
    ...typography.labelSm,
    color: colors.dark.textSecondary,
    fontWeight: '600',
  },
  nutritionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.xs,
  },
  calorieTexts: {
    flex: 1,
  },
  calorieNumbers: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  calorieValue: {
    ...typography.displayLg,
    color: colors.dark.textPrimary,
  },
  calorieTarget: {
    ...typography.bodyMd,
    color: colors.dark.textMuted,
    marginLeft: 4,
  },
  calorieSubtext: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  macroGrid: {
    flexDirection: 'row',
    gap: spacing.sm,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  macroCol: {
    flex: 1,
  },
  grid2Col: {
    flexDirection: 'row',
    gap: spacing.md,
  },
  halfCard: {
    flex: 1,
    borderRadius: radius.xl,
  },
  fillHeight: {
    flex: 1,
    borderRadius: radius.xl,
  },
  halfCardInner: {
    padding: spacing.md,
    gap: spacing.sm,
  },
  halfCardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  halfCardTitle: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
  },
  badgeText: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
  },
  histogram: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 38,
    paddingHorizontal: 2,
  },
  histBar: {
    width: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(37, 99, 235, 0.35)',
  },
  histBarActive: {
    backgroundColor: colors.dark.steps,
  },
  ringCenter: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 2,
  },
  statLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  statBig: {
    ...typography.titleLg,
    fontWeight: '800',
    color: colors.dark.textPrimary,
  },
  statSub: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
  },
  coachPill: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm + 2,
  },
  coachPillInner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  coachLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  coachText: {
    ...typography.labelMd,
    color: colors.dark.textPrimary,
    fontWeight: '600',
  },
  workoutCard: {
    marginBottom: spacing.sm,
  },
  workoutHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  workoutTag: {
    ...typography.labelSm,
    color: colors.dark.primary,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  workoutTitle: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
    marginTop: 2,
  },
  timeBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(0, 0, 0, 0.4)',
  },
  timeBadgeText: {
    ...typography.labelSm,
    color: colors.dark.textSecondary,
    fontWeight: '700',
  },
  workoutFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.xs,
  },
  workoutSubtitle: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radius.md,
    backgroundColor: colors.dark.primaryContainer,
  },
  startButtonText: {
    ...typography.labelMd,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  fabContainer: {
    position: 'absolute',
    bottom: 24,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  fabButton: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.dark.primaryContainer,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: colors.dark.primaryContainer,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 14,
    elevation: 10,
  },
  fabIcon: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
    lineHeight: 32,
  },
});
