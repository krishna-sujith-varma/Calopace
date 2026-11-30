import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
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
import { useTheme } from '../../src/theme';
import { GlassSurface } from '../../src/components/glass';
import {
  CalorieArcGauge,
  Screen,
  WeekAdherenceStrip,
  QuickLogModal,
} from '../../src/components/ui';
import { useTodayStore } from '../../src/stores/todayStore';
import { useAuthStore } from '../../src/stores/authStore';

export default function TodayScreen() {
  const router = useRouter();
  const { colors, radius, spacing, typography, reduceMotion } = useTheme();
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

  const { sensitiveMode, allowsCalorieTargets, allowsWeightTargets, streakDays } = useAuthStore();
  const hideCalorieMetrics = sensitiveMode || !allowsCalorieTargets;

  const stepPercent = Math.min(Math.round((stepCount / (stepTarget || 1)) * 100), 100);
  const waterPercent = Math.min(Math.round((waterMl / (waterTargetMl || 1)) * 100), 100);
  const carbsPercent = Math.min(Math.round((carbsLogged / (carbsTarget || 1)) * 100), 100);
  const fatPercent = Math.min(Math.round((fatLogged / (fatTarget || 1)) * 100), 100);
  const proteinPercent = Math.min(Math.round((proteinLogged / (proteinTarget || 1)) * 100), 100);

  const handleWaterPress = () => {
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    logWater(250);
  };

  const handleDinnerCheck = () => {
    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    toggleComingUpDinner();
  };

  return (
    <Screen contentContainerStyle={{ paddingBottom: 96 }}>
      {/* Greeting Header */}
      <View style={styles.headerRow}>
        <View>
          <View style={styles.titleRow}>
            <Text style={[typography.headlineLg, { color: colors.textPrimary }]}>Hi, Arjun!</Text>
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
          </View>
          <Text style={[typography.bodyMd, { color: colors.textSecondary, marginTop: 2 }]}>
            Sunday, 29 Nov • Sapphire
          </Text>
        </View>

        <TouchableOpacity
          style={[
            styles.avatar,
            {
              borderRadius: radius.pill,
              backgroundColor: colors.secondaryContainer,
              borderColor: colors.glassBorderHighlight,
            },
          ]}
          activeOpacity={0.8}
          onPress={() => router.push('/(tabs)/me')}
          accessibilityRole="button"
          accessibilityLabel="Open profile settings"
        >
          <Text
            style={[typography.labelLg, { color: colors.onPrimaryContainer, fontWeight: '800' }]}
          >
            AR
          </Text>
        </TouchableOpacity>
      </View>

      {/* 7-Day Strip */}
      <WeekAdherenceStrip />

      {/* Centered 270° Arc Gauge */}
      <CalorieArcGauge
        eaten={caloriesLogged}
        planned={calorieTarget}
        sensitiveMode={sensitiveMode}
        allowsCalorieTargets={allowsCalorieTargets}
      />

      {/* 3-Column Macro Glass Tiles (completely omitted when Sensitive Mode or Blocked) */}
      {!hideCalorieMetrics && (
        <View style={[styles.macroTilesRow, { gap: spacing.gutter12 }]}>
          {[
            {
              label: 'Carbs',
              pct: carbsPercent,
              val: `${Math.round(carbsLogged)} / ${carbsTarget ?? 0}g`,
              color: colors.macroCarbs,
              bg: colors.macroCarbsBg,
              icon: <Wheat color={colors.macroCarbs} size={14} />,
            },
            {
              label: 'Fat',
              pct: fatPercent,
              val: `${Math.round(fatLogged)} / ${fatTarget ?? 0}g`,
              color: colors.macroFat,
              bg: colors.macroFatBg,
              icon: <Droplets color={colors.macroFat} size={14} />,
            },
            {
              label: 'Protein',
              pct: proteinPercent,
              val: `${Math.round(proteinLogged)} / ${proteinTarget ?? 0}g`,
              color: colors.macroProtein,
              bg: colors.macroProteinBg,
              icon: <Dumbbell color={colors.macroProtein} size={14} />,
            },
          ].map((tile) => (
            <GlassSurface
              key={tile.label}
              tier="translucent"
              radius={radius.xl}
              style={styles.flex1}
            >
              <View style={styles.macroTileHeader}>
                <View style={[styles.macroIconBox, { backgroundColor: tile.bg }]}>{tile.icon}</View>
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
              {hideCalorieMetrics
                ? 'Ask AI Coach • Habit Check-in'
                : 'Ask AI Coach • +28g Protein Idea'}
            </Text>
          </View>
          <ChevronRight color={colors.primary} size={18} />
        </GlassSurface>
      </TouchableOpacity>

      {/* Coming Up Meal Card */}
      <View style={{ gap: spacing.sm }}>
        <View style={styles.sectionHeaderRow}>
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>Coming Up</Text>
          <TouchableOpacity onPress={() => router.push('/(tabs)/food')}>
            <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '600' }]}>
              Log meal
            </Text>
          </TouchableOpacity>
        </View>

        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.comingUpContent}>
          <View style={styles.comingUpLeft}>
            <View
              style={[
                styles.mealThumbCircle,
                { backgroundColor: colors.surfaceHigh, borderColor: colors.glassBorderHighlight },
              ]}
            >
              <Text style={styles.mealThumbEmoji}>🍲</Text>
            </View>
            <View style={styles.comingUpInfo}>
              <Text style={[typography.labelSm, styles.tabular, { color: colors.primary }]}>
                {hideCalorieMetrics ? 'Dinner • Balanced' : 'Dinner • 540 kcal'}
              </Text>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                Dal Tadka & 2 Phulkas
              </Text>
              {!hideCalorieMetrics && (
                <Text style={[typography.labelSm, styles.tabular, { color: colors.outline }]}>
                  P 22g • C 68g • F 14g
                </Text>
              )}
            </View>
          </View>
          <TouchableOpacity
            style={[
              styles.checkCircleBtn,
              {
                backgroundColor: dinnerLogged ? colors.primary : colors.overlayPill,
                borderColor: colors.glassBorderHighlight,
              },
            ]}
            activeOpacity={0.8}
            onPress={handleDinnerCheck}
            accessibilityRole="button"
            accessibilityLabel="Mark dinner as eaten"
          >
            <Check color={dinnerLogged ? colors.onPrimary : colors.primary} size={18} />
          </TouchableOpacity>
        </GlassSurface>
      </View>

      {/* Steps & Water Grid */}
      <View style={[styles.macroTilesRow, { gap: spacing.gutter12 }]}>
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
              {stepCount.toLocaleString()}
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline }]}>
              {' '}
              / {(stepTarget / 1000).toFixed(0)}k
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
        </GlassSurface>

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
            <View>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                Upper Body Strength
              </Text>
              <Text style={[typography.labelMd, styles.tabular, { color: colors.outline }]}>
                45 min • 75% complete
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
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>Resume</Text>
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
        onLogWater={() => logWater(250)}
        onLogWeight={() => router.push('/(tabs)/progress')}
        onStartWorkout={() => router.push('/(tabs)/train')}
        allowsWeightTargets={allowsWeightTargets && !sensitiveMode}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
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
  macroTilesRow: { flexDirection: 'row' },
  flex1: { flex: 1 },
  macroTileHeader: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 },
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
  },
  coachLeft: { flexDirection: 'row', alignItems: 'center' },
  coachIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  comingUpContent: {
    flexDirection: 'row',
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
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  pillBadge: { paddingHorizontal: 8, paddingVertical: 2 },
  statLine: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 10 },
  miniTrack: { width: '100%', height: 6, overflow: 'hidden' },
  miniFill: { height: '100%' },
  workoutContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
  },
  workoutLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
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
  tabular: { fontVariant: ['tabular-nums'] },
});
