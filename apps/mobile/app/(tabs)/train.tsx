import React, { useState, useEffect, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Dumbbell, Check, RotateCcw, Search, Sparkles } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { nextTarget, type WorkoutSet } from '@calopace/engine';
import { GlassCard, GlassSurface } from '@/components/glass';
import { TickProgressGauge } from '@/components/ui/TickProgressGauge';
import { SapphireBackdrop } from '@/components/ui/SapphireBackdrop';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { LOCAL_EXERCISE_CATALOG, type ExerciseCatalogItem } from '@/lib/catalog';

export default function TrainScreen() {
  const [selectedExercise, setSelectedExercise] = useState<ExerciseCatalogItem>(
    LOCAL_EXERCISE_CATALOG[1] ?? LOCAL_EXERCISE_CATALOG[0]!,
  );
  const [completedSets, setCompletedSets] = useState<WorkoutSet[]>([
    { setNumber: 1, weightKg: 22.5, reps: 10, rpe: 8 },
    { setNumber: 2, weightKg: 22.5, reps: 10, rpe: 8.5 },
  ]);
  const [currentWeight, setCurrentWeight] = useState('22.5');
  const [currentReps, setCurrentReps] = useState('10');
  const [rpe, setRpe] = useState('8.5');
  const [smartTracking, setSmartTracking] = useState(true);
  const [restSeconds, setRestSeconds] = useState(0);
  const [showLibrary, setShowLibrary] = useState(false);

  // Rest countdown timer
  useEffect(() => {
    if (restSeconds <= 0) return;
    const timer = setInterval(() => {
      setRestSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [restSeconds]);

  // Progressive Overload Engine target
  const nextSuggestion = useMemo(() => {
    return nextTarget(selectedExercise.id, completedSets, { min: 8, max: 12 });
  }, [selectedExercise.id, completedSets]);

  const progressPercent = Math.min(Math.round((completedSets.length / 4) * 100) + 25, 100);

  const handleLogSet = () => {
    const w = parseFloat(currentWeight) || 20;
    const r = parseInt(currentReps, 10) || 8;
    const rpeNum = parseFloat(rpe) || 8;

    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setCompletedSets((prev) => [
      ...prev,
      { setNumber: prev.length + 1, weightKg: w, reps: r, rpe: rpeNum },
    ]);
    setRestSeconds(90);
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <SapphireBackdrop />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* FitPulse-Style Header Banner */}
        <View style={styles.header}>
          <View style={styles.headerTopRow}>
            <View style={styles.weekPill}>
              <Text style={styles.weekPillText}>Week 4 • Hypertrophy</Text>
            </View>
          </View>
          <Text style={styles.screenTitle}>Strength Training</Text>
          <Text style={styles.screenSubtitle}>Upper Body Push & Pull</Text>
        </View>

        {/* 4 Circular Glass Stat Pills (Stitch Screen 05) */}
        <View style={styles.stats4Col}>
          <GlassSurface tier="translucent" radius={radius.xl} style={styles.statPill}>
            <Text style={styles.statVal}>45m</Text>
            <Text style={styles.statLabel}>Time</Text>
          </GlassSurface>
          <GlassSurface tier="translucent" radius={radius.xl} style={styles.statPill}>
            <Text style={styles.statVal}>6</Text>
            <Text style={styles.statLabel}>Moves</Text>
          </GlassSurface>
          <GlassSurface tier="translucent" radius={radius.xl} style={styles.statPill}>
            <Text style={styles.statVal}>{16 + completedSets.length}</Text>
            <Text style={styles.statLabel}>Sets</Text>
          </GlassSurface>
          <GlassSurface tier="translucent" radius={radius.xl} style={styles.statPill}>
            <Text style={[styles.statVal, { color: colors.dark.sapphireIce }]}>
              {300 + completedSets.length * 20}
            </Text>
            <Text style={styles.statLabel}>Kcal</Text>
          </GlassSurface>
        </View>

        {/* FitPulse-Style Radial Tick-Mark Progress Gauge */}
        <View style={styles.gaugeCenter}>
          <TickProgressGauge percent={progressPercent} label="Progress" />
        </View>

        {/* Duration, Calories Burned & Smart Tracking */}
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.summaryRows}>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Rest Timer</Text>
            <View style={styles.timerRow}>
              <Text style={styles.summaryVal}>
                {restSeconds > 0 ? formatTimer(restSeconds) : 'Ready'}
              </Text>
              {restSeconds > 0 && (
                <TouchableOpacity onPress={() => setRestSeconds(0)}>
                  <RotateCcw color={colors.dark.sapphireIce} size={15} />
                </TouchableOpacity>
              )}
            </View>
          </View>
          <View style={styles.summaryRow}>
            <Text style={styles.summaryLabel}>Next Session Overload</Text>
            <Text style={[styles.summaryVal, { color: colors.dark.sapphireIce }]}>
              {nextSuggestion.suggestedWeightKg} kg × {nextSuggestion.suggestedReps}
            </Text>
          </View>
          <View style={[styles.summaryRow, styles.summaryDivider]}>
            <Text style={styles.summaryLabelBold}>Smart Progression Engine</Text>
            <Switch
              value={smartTracking}
              onValueChange={setSmartTracking}
              trackColor={{ false: colors.dark.surfaceHigh, true: colors.dark.sapphireElectric }}
              thumbColor={smartTracking ? colors.dark.sapphireIce : '#FFFFFF'}
            />
          </View>
        </GlassSurface>

        {/* Active Exercise Card */}
        <GlassCard
          tier="blur"
          title={selectedExercise.name}
          subtitle={`${selectedExercise.primary_muscle} • ${selectedExercise.equipment}`}
          icon={<Dumbbell color={colors.dark.sapphireIce} size={20} />}
          badge="Active"
        >
          {/* Overload Advice Pill */}
          {smartTracking && (
            <View style={styles.overloadBanner}>
              <Sparkles color={colors.dark.sapphireIce} size={14} />
              <Text style={styles.overloadText}>{nextSuggestion.reason}</Text>
            </View>
          )}

          {/* Completed Sets */}
          <View style={styles.setsList}>
            {completedSets.map((s) => (
              <View key={s.setNumber} style={styles.setRowCompleted}>
                <Text style={styles.setNumText}>Set {s.setNumber}</Text>
                <Text style={styles.setMetricsText}>
                  {s.weightKg} kg × {s.reps} reps {s.rpe ? `• RPE ${s.rpe}` : ''}
                </Text>
                <View style={styles.checkCircle}>
                  <Check color={colors.dark.sapphireIce} size={14} />
                </View>
              </View>
            ))}

            {/* Next Set Input Row */}
            <View style={styles.setRowActive}>
              <Text style={styles.setNumTextActive}>Set {completedSets.length + 1}</Text>
              <View style={styles.inputsRow}>
                <View style={styles.inputBox}>
                  <TextInput
                    style={styles.numericInput}
                    keyboardType="numeric"
                    value={currentWeight}
                    onChangeText={setCurrentWeight}
                  />
                  <Text style={styles.unitText}>kg</Text>
                </View>
                <Text style={styles.multiplierText}>×</Text>
                <View style={styles.inputBox}>
                  <TextInput
                    style={styles.numericInput}
                    keyboardType="numeric"
                    value={currentReps}
                    onChangeText={setCurrentReps}
                  />
                  <Text style={styles.unitText}>reps</Text>
                </View>
              </View>
            </View>
          </View>

          {/* RPE Selector */}
          <View style={styles.rpeSection}>
            <Text style={styles.rpeLabel}>Set RPE (Exertion)</Text>
            <View style={styles.rpePillsRow}>
              {['7', '7.5', '8', '8.5', '9', '10'].map((val) => (
                <TouchableOpacity
                  key={val}
                  style={[styles.rpePill, rpe === val && styles.rpePillActive]}
                  onPress={() => setRpe(val)}
                >
                  <Text style={[styles.rpePillText, rpe === val && styles.rpePillTextActive]}>
                    {val}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Stitch Screen 05 Primary Pill CTA */}
          <TouchableOpacity style={styles.logSetCta} activeOpacity={0.85} onPress={handleLogSet}>
            <Text style={styles.logSetCtaText}>Log Set & Start 90s Rest</Text>
          </TouchableOpacity>
        </GlassCard>

        {/* Browse Verified Exercises */}
        <TouchableOpacity
          style={styles.libraryButton}
          activeOpacity={0.8}
          onPress={() => setShowLibrary((v) => !v)}
        >
          <Search color={colors.dark.sapphireIce} size={18} />
          <Text style={styles.libraryButtonText}>
            {showLibrary
              ? 'Hide Verified Exercise Library'
              : `Switch Exercise (${LOCAL_EXERCISE_CATALOG.length} Verified)`}
          </Text>
        </TouchableOpacity>

        {showLibrary && (
          <View style={styles.libraryList}>
            {LOCAL_EXERCISE_CATALOG.slice(0, 8).map((ex) => (
              <TouchableOpacity
                key={ex.id}
                onPress={() => {
                  setSelectedExercise(ex);
                  setShowLibrary(false);
                }}
              >
                <GlassSurface tier="translucent" radius={radius.lg} contentStyle={styles.exItem}>
                  <Text style={styles.exName}>{ex.name}</Text>
                  <Text style={styles.exMuscle}>
                    {ex.primary_muscle} • {ex.equipment}
                  </Text>
                </GlassSurface>
              </TouchableOpacity>
            ))}
          </View>
        )}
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
  header: { alignItems: 'center', gap: 4 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: 4 },
  weekPill: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.35)',
  },
  weekPillText: { ...typography.labelMd, color: colors.dark.sapphireIce },
  screenTitle: { ...typography.headlineMd, color: colors.dark.textPrimary },
  screenSubtitle: { ...typography.bodyMd, color: colors.dark.textSecondary },
  stats4Col: { flexDirection: 'row', gap: 8 },
  statPill: { flex: 1, alignItems: 'center' },
  statVal: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  statLabel: { ...typography.labelSm, color: colors.dark.outline, marginTop: 2 },
  gaugeCenter: { alignItems: 'center', justifyContent: 'center' },
  summaryRows: { gap: 10 },
  summaryRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  summaryDivider: {
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.1)',
  },
  summaryLabel: { ...typography.bodyMd, color: colors.dark.textSecondary },
  summaryLabelBold: { ...typography.labelLg, color: colors.dark.textPrimary },
  summaryVal: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  overloadBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radius.md,
    backgroundColor: 'rgba(25, 81, 252, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.25)',
    marginBottom: 10,
  },
  overloadText: { ...typography.labelSm, color: colors.dark.sapphireIce, flex: 1 },
  setsList: { gap: 8 },
  setRowCompleted: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  setNumText: { ...typography.labelMd, color: colors.dark.outline },
  setMetricsText: {
    ...typography.labelLg,
    color: colors.dark.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  setRowActive: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(25, 81, 252, 0.18)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.35)',
    borderRadius: radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  setNumTextActive: { ...typography.labelLg, color: colors.dark.sapphireIce, fontWeight: '700' },
  inputsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: colors.dark.surfaceHigh,
    borderRadius: radius.sm,
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
  },
  numericInput: {
    color: colors.dark.textPrimary,
    ...typography.titleMd,
    minWidth: 34,
    textAlign: 'center',
  },
  unitText: { ...typography.labelSm, color: colors.dark.outline },
  multiplierText: { ...typography.titleMd, color: colors.dark.outline },
  rpeSection: { marginTop: 12, gap: 6 },
  rpeLabel: { ...typography.labelSm, color: colors.dark.textSecondary },
  rpePillsRow: { flexDirection: 'row', gap: 6 },
  rpePill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    alignItems: 'center',
  },
  rpePillActive: {
    backgroundColor: colors.dark.sapphireElectric,
  },
  rpePillText: { ...typography.labelSm, color: colors.dark.textSecondary },
  rpePillTextActive: { color: '#FFFFFF', fontWeight: '700' },
  logSetCta: {
    marginTop: 14,
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logSetCtaText: { ...typography.labelLg, color: '#FFFFFF', fontWeight: '700' },
  libraryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceContainer,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  libraryButtonText: { ...typography.labelLg, color: colors.dark.sapphireIce },
  libraryList: { gap: 8 },
  exItem: { padding: 12, flexDirection: 'row', justifyContent: 'space-between' },
  exName: { ...typography.labelLg, color: colors.dark.textPrimary },
  exMuscle: { ...typography.labelSm, color: colors.dark.outline },
});
