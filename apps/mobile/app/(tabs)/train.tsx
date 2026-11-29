import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Dumbbell, Check, RotateCcw, Search, Flame, ChevronRight } from 'lucide-react-native';
import { GlassCard } from '@/components/glass/GlassCard';
import { ProgressRing } from '@/components/ui/ProgressRing';
import { colors, radius, spacing, typography } from '@/theme/tokens';

export default function TrainScreen() {
  const [currentWeight, setCurrentWeight] = useState('24');
  const [currentReps, setCurrentReps] = useState('10');
  const [rpe, setRpe] = useState('8.5');

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Train</Text>
          <Text style={styles.screenSubtitle}>Upper Body Strength • Progression Ready</Text>
        </View>

        {/* Current Active Exercise Card */}
        <GlassCard
          tier="blur"
          title="Dumbbell Bench Press"
          subtitle="Target: 3 sets • Progressive Overload Engine"
          icon={<Dumbbell color={colors.dark.primary} size={20} />}
          badge="Chest & Triceps"
        >
          {/* Sets List */}
          <View style={styles.setsTable}>
            {/* Set 1 */}
            <View style={styles.setRowCompleted}>
              <Text style={styles.setNumText}>Set 1</Text>
              <Text style={styles.setMetricsText}>24 kg × 12 reps</Text>
              <View style={styles.checkCircle}>
                <Check color={colors.dark.progress} size={14} />
              </View>
            </View>

            {/* Set 2 */}
            <View style={[styles.setRowCompleted, styles.rowMargin]}>
              <Text style={styles.setNumText}>Set 2</Text>
              <Text style={styles.setMetricsText}>24 kg × 12 reps</Text>
              <View style={styles.checkCircle}>
                <Check color={colors.dark.progress} size={14} />
              </View>
            </View>

            {/* Set 3 (Active / In-Progress) */}
            <View style={[styles.setRowActive, styles.rowMargin]}>
              <Text style={styles.setNumTextActive}>Set 3</Text>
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
              <TouchableOpacity style={styles.completeSetBtn} activeOpacity={0.8}>
                <Check color="#FFFFFF" size={16} />
              </TouchableOpacity>
            </View>
          </View>

          {/* Rest Timer Card */}
          <View style={styles.timerRow}>
            <View style={styles.timerRingBox}>
              <ProgressRing
                size={52}
                strokeWidth={5}
                current={75}
                target={120}
                color={colors.dark.stepsNeon}
                showCenterText={false}
              />
              <Text style={styles.timerRingText}>01:15</Text>
            </View>
            <View style={styles.timerMeta}>
              <Text style={styles.timerTitle}>Rest Interval</Text>
              <Text style={styles.timerSub}>Optimal ATP recovery for set 3</Text>
            </View>
            <TouchableOpacity style={styles.timerResetBtn} activeOpacity={0.7}>
              <RotateCcw color={colors.dark.textMuted} size={16} />
            </TouchableOpacity>
          </View>

          {/* RPE Selector */}
          <View style={styles.rpeSection}>
            <Text style={styles.rpeLabel}>Set RPE (Exertion):</Text>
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
        </GlassCard>

        {/* Next Exercise Queue Card */}
        <GlassCard
          tier="translucent"
          title="Up Next: Incline Dumbbell Press"
          subtitle="3 sets • 20 kg target"
          icon={<Flame color={colors.dark.calories} size={18} />}
          badge="Set 1/3"
        >
          <View style={styles.nextExerciseRow}>
            <Text style={styles.nextExerciseDesc}>
              Upper chest hypertrophy focus. Rest 90s between sets.
            </Text>
            <ChevronRight color={colors.dark.textMuted} size={18} />
          </View>
        </GlassCard>

        {/* Exercise Library Quick Finder */}
        <TouchableOpacity style={styles.libraryButton} activeOpacity={0.8}>
          <Search color={colors.dark.primary} size={18} />
          <Text style={styles.libraryButtonText}>Browse 16+ Verified Exercises</Text>
        </TouchableOpacity>
      </ScrollView>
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
    paddingBottom: spacing.xxl * 2,
    gap: spacing.md,
  },
  header: {
    marginBottom: spacing.xs,
  },
  screenTitle: {
    ...typography.headlineLg,
    color: colors.dark.textPrimary,
  },
  screenSubtitle: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  setsTable: {
    marginVertical: spacing.xs,
  },
  setRowCompleted: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  rowMargin: {
    marginTop: spacing.xs,
  },
  setNumText: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
    width: 48,
  },
  setMetricsText: {
    ...typography.labelMd,
    color: colors.dark.textPrimary,
    fontWeight: '700',
    flex: 1,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(0, 230, 118, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  setRowActive: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(37, 99, 235, 0.10)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
    borderWidth: 1.5,
    borderColor: colors.dark.primaryContainer,
  },
  setNumTextActive: {
    ...typography.labelSm,
    color: colors.dark.primary,
    fontWeight: '800',
    width: 48,
  },
  inputsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    flex: 1,
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: radius.sm,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  numericInput: {
    color: colors.dark.textPrimary,
    fontWeight: '800',
    fontSize: 16,
    minWidth: 26,
    textAlign: 'center',
    padding: 0,
  },
  unitText: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
    marginLeft: 3,
  },
  multiplierText: {
    color: colors.dark.textMuted,
    fontWeight: '700',
  },
  completeSetBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: colors.dark.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderRadius: radius.md,
    padding: spacing.sm,
    marginTop: spacing.md,
    gap: spacing.md,
  },
  timerRingBox: {
    position: 'relative',
    width: 52,
    height: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  timerRingText: {
    position: 'absolute',
    fontSize: 11,
    fontWeight: '800',
    color: colors.dark.stepsNeon,
  },
  timerMeta: {
    flex: 1,
  },
  timerTitle: {
    ...typography.labelMd,
    color: colors.dark.textPrimary,
  },
  timerSub: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  timerResetBtn: {
    padding: 8,
  },
  rpeSection: {
    marginTop: spacing.md,
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  rpeLabel: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
    marginBottom: spacing.xs,
  },
  rpePillsRow: {
    flexDirection: 'row',
    gap: 6,
  },
  rpePill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
  },
  rpePillActive: {
    backgroundColor: colors.dark.stepsNeon,
    borderColor: colors.dark.stepsNeon,
  },
  rpePillText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.dark.textSecondary,
  },
  rpePillTextActive: {
    color: '#070B14',
  },
  nextExerciseRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.xs,
  },
  nextExerciseDesc: {
    ...typography.bodySm,
    color: colors.dark.textSecondary,
    flex: 1,
  },
  libraryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    paddingVertical: 14,
  },
  libraryButtonText: {
    ...typography.labelMd,
    color: colors.dark.primary,
    fontWeight: '700',
  },
});
