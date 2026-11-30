import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import {
  Zap,
  Sparkles,
  Dumbbell,
  ChevronRight,
  Check,
  Wheat,
  Droplets,
  Plus,
} from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography } from '../../src/theme/tokens';
import { GlassSurface } from '../../src/components/glass';
import {
  CalorieArcGauge,
  SapphireBackdrop,
  WeekAdherenceStrip,
  QuickLogModal,
} from '../../src/components/ui';
import { useTodayStore } from '../../src/stores/todayStore';
import { useAuthStore } from '../../src/stores/authStore';

export default function TodayScreen() {
  const router = useRouter();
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
    dinnerLogged,
    quickLogOpen,
    setQuickLogOpen,
    logWater,
    toggleComingUpDinner,
  } = useTodayStore();

  const { sensitiveMode, streakDays } = useAuthStore();

  const stepPercent = Math.min(Math.round((stepCount / (stepTarget || 1)) * 100), 100);
  const waterPercent = Math.min(Math.round((waterMl / (waterTargetMl || 1)) * 100), 100);
  const carbsPercent = Math.min(Math.round((carbsLogged / (carbsTarget || 1)) * 100), 100);
  const fatPercent = Math.min(Math.round((fatLogged / (fatTarget || 1)) * 100), 100);
  const proteinPercent = Math.min(Math.round((proteinLogged / (proteinTarget || 1)) * 100), 100);

  const handleWaterPress = () => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logWater(250);
  };

  const handleDinnerCheck = () => {
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toggleComingUpDinner();
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <SapphireBackdrop />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Calori-Style Greeting Header */}
        <View style={styles.headerRow}>
          <View>
            <View style={styles.titleRow}>
              <Text style={styles.headerTitle}>Hi, Arjun!</Text>
              <View style={styles.streakBadge}>
                <Zap color={colors.dark.sapphireIce} size={13} fill={colors.dark.sapphireIce} />
                <Text style={styles.streakText}>{streakDays}d</Text>
              </View>
            </View>
            <Text style={styles.headerSubtitle}>Sunday, 29 Nov • Sapphire</Text>
          </View>

          <TouchableOpacity
            style={styles.avatar}
            activeOpacity={0.8}
            onPress={() => router.push('/(tabs)/me')}
          >
            <Text style={styles.avatarText}>AR</Text>
          </TouchableOpacity>
        </View>

        {/* 7-Day Strip with Vertical Frosted Glass Capsule on Active Day */}
        <WeekAdherenceStrip />

        {/* Centered 270° Sapphire Calorie Arc Gauge flanked by Planned & Left */}
        <CalorieArcGauge
          eaten={caloriesLogged}
          planned={calorieTarget}
          sensitiveMode={sensitiveMode}
        />

        {/* 3-Column Frosted Macro Glass Tiles */}
        {!sensitiveMode && (
          <View style={styles.macroTilesRow}>
            {/* Carbs */}
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.macroTile}>
              <View style={styles.macroTileHeader}>
                <View
                  style={[styles.macroIconBox, { backgroundColor: 'rgba(55, 129, 252, 0.25)' }]}
                >
                  <Wheat color={colors.dark.macroCarbs} size={14} />
                </View>
                <Text style={styles.macroTileLabel}>Carbs</Text>
              </View>
              <View style={styles.macroTrack}>
                <View
                  style={[
                    styles.macroFill,
                    { width: `${carbsPercent}%`, backgroundColor: colors.dark.macroCarbs },
                  ]}
                />
              </View>
              <Text style={styles.macroTileNums}>
                {Math.round(carbsLogged)} / {carbsTarget}g
              </Text>
            </GlassSurface>

            {/* Fat */}
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.macroTile}>
              <View style={styles.macroTileHeader}>
                <View
                  style={[styles.macroIconBox, { backgroundColor: 'rgba(203, 233, 253, 0.20)' }]}
                >
                  <Droplets color={colors.dark.macroFat} size={14} />
                </View>
                <Text style={styles.macroTileLabel}>Fat</Text>
              </View>
              <View style={styles.macroTrack}>
                <View
                  style={[
                    styles.macroFill,
                    { width: `${fatPercent}%`, backgroundColor: colors.dark.macroFat },
                  ]}
                />
              </View>
              <Text style={styles.macroTileNums}>
                {Math.round(fatLogged)} / {fatTarget}g
              </Text>
            </GlassSurface>

            {/* Protein */}
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.macroTile}>
              <View style={styles.macroTileHeader}>
                <View style={[styles.macroIconBox, { backgroundColor: 'rgba(66, 45, 178, 0.55)' }]}>
                  <Dumbbell color={colors.dark.macroProtein} size={14} />
                </View>
                <Text style={styles.macroTileLabel}>Protein</Text>
              </View>
              <View style={styles.macroTrack}>
                <View
                  style={[
                    styles.macroFill,
                    { width: `${proteinPercent}%`, backgroundColor: colors.dark.macroProtein },
                  ]}
                />
              </View>
              <Text style={styles.macroTileNums}>
                {Math.round(proteinLogged)} / {proteinTarget}g
              </Text>
            </GlassSurface>
          </View>
        )}

        {/* Full-Width Frosted Glass Pill CTA (Ask AI Coach) */}
        <TouchableOpacity
          activeOpacity={0.85}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            router.push('/coach');
          }}
        >
          <GlassSurface tier="capsule" radius={radius.pill} contentStyle={styles.coachPillContent}>
            <View style={styles.coachLeft}>
              <View style={styles.coachIconCircle}>
                <Sparkles color={colors.dark.sapphireIce} size={16} />
              </View>
              <Text style={styles.coachText}>
                {sensitiveMode
                  ? 'Ask AI Coach • Habit Check-in'
                  : 'Ask AI Coach • +28g Protein Idea'}
              </Text>
            </View>
            <ChevronRight color={colors.dark.sapphireIce} size={18} />
          </GlassSurface>
        </TouchableOpacity>

        {/* Coming Up Meal Card */}
        <View style={styles.sectionBlock}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionHeading}>Coming Up</Text>
            <TouchableOpacity onPress={() => router.push('/(tabs)/food')}>
              <Text style={styles.sectionLink}>Log meal</Text>
            </TouchableOpacity>
          </View>

          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.comingUpContent}>
            <View style={styles.comingUpLeft}>
              <View style={styles.mealThumbCircle}>
                <Text style={styles.mealThumbEmoji}>🍲</Text>
              </View>
              <View style={styles.comingUpInfo}>
                <Text style={styles.comingUpTag}>
                  {sensitiveMode ? 'Dinner • Balanced' : 'Dinner • 540 kcal'}
                </Text>
                <Text style={styles.comingUpTitle}>Dal Tadka & 2 Phulkas</Text>
                {!sensitiveMode && <Text style={styles.comingUpMacros}>P 22g • C 68g • F 14g</Text>}
              </View>
            </View>
            <TouchableOpacity
              style={[styles.checkCircleBtn, dinnerLogged && styles.checkCircleBtnDone]}
              activeOpacity={0.8}
              onPress={handleDinnerCheck}
            >
              <Check color={dinnerLogged ? '#06080E' : colors.dark.sapphireIce} size={18} />
            </TouchableOpacity>
          </GlassSurface>
        </View>

        {/* 2-Column Steps & Hydration Glass Cards */}
        <View style={styles.grid2Col}>
          {/* Steps */}
          <GlassSurface tier="translucent" radius={radius.xl} style={styles.halfCard}>
            <View style={styles.halfHeader}>
              <Text style={styles.halfTitle}>Steps</Text>
              <View style={styles.stepPillBadge}>
                <Text style={styles.stepPillText}>{stepPercent}%</Text>
              </View>
            </View>
            <View style={styles.statLine}>
              <Text style={styles.statBig}>{stepCount.toLocaleString()}</Text>
              <Text style={styles.statSub}> / {(stepTarget / 1000).toFixed(0)}k</Text>
            </View>
            <View style={styles.miniProgressTrack}>
              <View
                style={[
                  styles.miniProgressFill,
                  { width: `${stepPercent}%`, backgroundColor: colors.dark.sapphireAzure },
                ]}
              />
            </View>
          </GlassSurface>

          {/* Water (Interactive +250ml) */}
          <TouchableOpacity activeOpacity={0.85} onPress={handleWaterPress} style={styles.halfCard}>
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.fillHeight}>
              <View style={styles.halfHeader}>
                <Text style={styles.halfTitle}>Water</Text>
                <View style={styles.waterAddPill}>
                  <Text style={styles.waterAddText}>+250ml</Text>
                </View>
              </View>
              <View style={styles.statLine}>
                <Text style={styles.statBig}>{waterMl.toLocaleString()}</Text>
                <Text style={styles.statSub}> ml</Text>
              </View>
              <View style={styles.miniProgressTrack}>
                <View
                  style={[
                    styles.miniProgressFill,
                    { width: `${waterPercent}%`, backgroundColor: colors.dark.sapphireIce },
                  ]}
                />
              </View>
            </GlassSurface>
          </TouchableOpacity>
        </View>

        {/* Today's Workout Preview */}
        <TouchableOpacity activeOpacity={0.85} onPress={() => router.push('/(tabs)/train')}>
          <GlassSurface
            tier="translucent"
            radius={radius.xl}
            contentStyle={styles.workoutPreviewContent}
          >
            <View style={styles.workoutLeft}>
              <View style={styles.workoutThumb}>
                <Dumbbell color={colors.dark.sapphireIce} size={20} />
              </View>
              <View>
                <Text style={styles.workoutTitle}>Upper Body Strength</Text>
                <Text style={styles.workoutSub}>45 min • 75% complete</Text>
              </View>
            </View>
            <View style={styles.resumePill}>
              <Text style={styles.resumeText}>Resume</Text>
            </View>
          </GlassSurface>
        </TouchableOpacity>
      </ScrollView>

      {/* Floating Quick Log FAB */}
      <View style={styles.fabContainer} pointerEvents="box-none">
        <TouchableOpacity
          style={styles.fabButton}
          activeOpacity={0.85}
          onPress={() => {
            void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            setQuickLogOpen(true);
          }}
        >
          <Plus color={colors.dark.sapphireDeep} size={26} strokeWidth={2.5} />
        </TouchableOpacity>
      </View>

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
    paddingBottom: 96,
    gap: spacing.md,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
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
    backgroundColor: 'rgba(25, 81, 252, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.25)',
  },
  streakText: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  headerSubtitle: {
    ...typography.bodyMd,
    color: colors.dark.textSecondary,
    marginTop: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.sapphireCobalt,
    borderWidth: 2,
    borderColor: 'rgba(203, 233, 253, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    ...typography.labelLg,
    color: colors.dark.sapphireIce,
    fontWeight: '800',
  },
  macroTilesRow: {
    flexDirection: 'row',
    gap: spacing.gutter12,
  },
  macroTile: {
    flex: 1,
  },
  macroTileHeader: {
    flexDirection: 'row',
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
  macroTileLabel: {
    ...typography.labelMd,
    color: colors.dark.textPrimary,
    fontWeight: '600',
  },
  macroTrack: {
    width: '100%',
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    overflow: 'hidden',
    marginBottom: 8,
  },
  macroFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  macroTileNums: {
    ...typography.labelSm,
    color: colors.dark.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  coachPillContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  coachLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  coachIconCircle: {
    width: 32,
    height: 32,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(203, 233, 253, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  coachText: {
    ...typography.labelLg,
    color: colors.dark.textPrimary,
  },
  sectionBlock: {
    gap: spacing.sm,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionHeading: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
  },
  sectionLink: {
    ...typography.labelMd,
    color: colors.dark.sapphireIce,
    fontWeight: '600',
  },
  comingUpContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  comingUpLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
  },
  mealThumbCircle: {
    width: 52,
    height: 52,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  mealThumbEmoji: {
    fontSize: 22,
  },
  comingUpInfo: {
    flex: 1,
    gap: 2,
  },
  comingUpTag: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontVariant: ['tabular-nums'],
  },
  comingUpTitle: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
  },
  comingUpMacros: {
    ...typography.labelSm,
    color: colors.dark.outline,
    fontVariant: ['tabular-nums'],
  },
  checkCircleBtn: {
    width: 42,
    height: 42,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.3)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkCircleBtnDone: {
    backgroundColor: colors.dark.sapphireIce,
  },
  grid2Col: {
    flexDirection: 'row',
    gap: spacing.gutter12,
  },
  halfCard: {
    flex: 1,
  },
  fillHeight: {
    flex: 1,
  },
  halfHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  halfTitle: {
    ...typography.labelMd,
    color: colors.dark.textSecondary,
  },
  stepPillBadge: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.3)',
  },
  stepPillText: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontVariant: ['tabular-nums'],
  },
  waterAddPill: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(203, 233, 253, 0.25)',
  },
  waterAddText: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  statLine: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  statBig: {
    ...typography.headlineMd,
    color: colors.dark.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statSub: {
    ...typography.labelSm,
    color: colors.dark.outline,
  },
  miniProgressTrack: {
    width: '100%',
    height: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    overflow: 'hidden',
  },
  miniProgressFill: {
    height: '100%',
    borderRadius: radius.pill,
  },
  workoutPreviewContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  workoutLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  workoutThumb: {
    width: 48,
    height: 48,
    borderRadius: radius.md,
    backgroundColor: 'rgba(11, 44, 177, 0.45)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  workoutTitle: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
  },
  workoutSub: {
    ...typography.labelMd,
    color: colors.dark.outline,
    fontVariant: ['tabular-nums'],
  },
  resumePill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
  },
  resumeText: {
    ...typography.labelLg,
    color: colors.dark.textPrimary,
  },
  fabContainer: {
    position: 'absolute',
    bottom: 20,
    right: 20,
  },
  fabButton: {
    width: 54,
    height: 54,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.sapphireIce,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: colors.dark.sapphireElectric,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.5,
    shadowRadius: 16,
    elevation: 8,
  },
});
