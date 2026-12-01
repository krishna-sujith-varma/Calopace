import React, { useState, useEffect, useMemo } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Switch, Alert } from 'react-native';
import { Dumbbell, Check, RotateCcw, Search, Sparkles } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { nextTarget } from '@calopace/engine';
import { GlassCard, GlassSurface } from '@/components/glass';
import { Screen } from '@/components/ui/Screen';
import { TickProgressGauge } from '@/components/ui/TickProgressGauge';
import { useTheme } from '@/theme';
import { LOCAL_EXERCISE_CATALOG, type ExerciseCatalogItem } from '@/lib/catalog';
import { useWorkoutStore } from '@/stores/userActivityStores';
import { useAuthStore } from '@/stores/authStore';

export default function TrainScreen() {
  const { colors, radius, typography, reduceMotion } = useTheme();
  const { consents } = useAuthStore();
  const { completedSets, addCompletedSet, selectedExerciseId, setSelectedExerciseId } =
    useWorkoutStore();

  const selectedExercise: ExerciseCatalogItem =
    LOCAL_EXERCISE_CATALOG.find((ex) => ex.id === selectedExerciseId) ??
    LOCAL_EXERCISE_CATALOG[1] ??
    LOCAL_EXERCISE_CATALOG[0]!;

  const [currentWeight, setCurrentWeight] = useState('20');
  const [currentReps, setCurrentReps] = useState('10');
  const [rpe, setRpe] = useState('8');
  const [smartTracking, setSmartTracking] = useState(true);
  const [restSeconds, setRestSeconds] = useState(0);
  const [showLibrary, setShowLibrary] = useState(false);

  useEffect(() => {
    if (restSeconds <= 0) return;
    const timer = setInterval(() => {
      setRestSeconds((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [restSeconds]);

  const nextSuggestion = useMemo(() => {
    return nextTarget(selectedExercise.id, completedSets, { min: 8, max: 12 });
  }, [selectedExercise.id, completedSets]);

  const progressPercent = Math.min(Math.round((completedSets.length / 4) * 100), 100);

  const handleLogSet = () => {
    if (!consents.health_data) {
      Alert.alert(
        'Consent Required',
        'Health Data consent is withdrawn. Re-enable it in Me → Privacy Consents to log workout sets.',
      );
      return;
    }
    const w = parseFloat(currentWeight) || 20;
    const r = parseInt(currentReps, 10) || 8;
    const rpeNum = parseFloat(rpe) || 8;

    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addCompletedSet({
      setNumber: completedSets.length + 1,
      weightKg: w,
      reps: r,
      rpe: rpeNum,
    });
    setRestSeconds(90);
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <Screen>
      <View style={styles.header}>
        <View style={styles.headerTopRow}>
          <View
            style={[
              styles.weekPill,
              {
                backgroundColor: colors.overlayPill,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Text style={[typography.labelMd, { color: colors.primary }]}>Active Session</Text>
          </View>
        </View>
        <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>
          Strength Training
        </Text>
        <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
          {selectedExercise.name}
        </Text>
      </View>

      <View style={styles.stats4Col}>
        {[
          { val: `${completedSets.length}`, label: 'Sets', accent: false },
          {
            val: `${completedSets.reduce((acc, s) => acc + s.reps, 0)}`,
            label: 'Reps',
            accent: false,
          },
          {
            val: `${Math.round(completedSets.reduce((acc, s) => acc + s.weightKg * s.reps, 0))}`,
            label: 'Vol (kg)',
            accent: true,
          },
        ].map((st) => (
          <GlassSurface
            key={st.label}
            tier="translucent"
            radius={radius.xl}
            style={styles.statPill}
          >
            <Text
              style={[
                typography.titleMd,
                styles.tabular,
                { color: st.accent ? colors.primary : colors.textPrimary },
              ]}
            >
              {st.val}
            </Text>
            <Text style={[typography.labelSm, { color: colors.outline, marginTop: 2 }]}>
              {st.label}
            </Text>
          </GlassSurface>
        ))}
      </View>

      <View style={styles.gaugeCenter}>
        <TickProgressGauge percent={progressPercent} label="Progress" />
      </View>

      <GlassSurface tier="translucent" radius={radius.xl} contentStyle={{ gap: 10 }}>
        <View style={styles.summaryRow}>
          <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>Rest Timer</Text>
          <View style={styles.timerRow}>
            <Text style={[typography.titleMd, styles.tabular, { color: colors.textPrimary }]}>
              {restSeconds > 0 ? formatTimer(restSeconds) : 'Ready'}
            </Text>
            {restSeconds > 0 && (
              <TouchableOpacity onPress={() => setRestSeconds(0)}>
                <RotateCcw color={colors.primary} size={15} />
              </TouchableOpacity>
            )}
          </View>
        </View>
        <View style={styles.summaryRow}>
          <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
            Next Session Overload
          </Text>
          <Text style={[typography.titleMd, styles.tabular, { color: colors.primary }]}>
            {nextSuggestion.suggestedWeightKg} kg × {nextSuggestion.suggestedReps}
          </Text>
        </View>
        <View
          style={[styles.summaryRow, styles.summaryDivider, { borderTopColor: colors.divider }]}
        >
          <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
            Smart Progression Engine
          </Text>
          <Switch
            value={smartTracking}
            onValueChange={setSmartTracking}
            trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
            thumbColor={smartTracking ? colors.onPrimaryContainer : colors.outline}
          />
        </View>
      </GlassSurface>

      <GlassCard
        tier="blur"
        title={selectedExercise.name}
        subtitle={`${selectedExercise.primary_muscle} • ${selectedExercise.equipment}`}
        icon={<Dumbbell color={colors.primary} size={20} />}
        badge="Active"
      >
        {smartTracking && (
          <View
            style={[
              styles.overloadBanner,
              {
                backgroundColor: colors.overlayPill,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.md,
              },
            ]}
          >
            <Sparkles color={colors.primary} size={14} />
            <Text style={[typography.labelSm, { color: colors.primary, flex: 1 }]}>
              {nextSuggestion.reason}
            </Text>
          </View>
        )}

        <View style={{ gap: 8 }}>
          {completedSets.map((s) => (
            <View
              key={s.setNumber}
              style={[
                styles.setRowCompleted,
                { backgroundColor: colors.glassTranslucent, borderRadius: radius.md },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.outline }]}>Set {s.setNumber}</Text>
              <Text style={[typography.labelLg, styles.tabular, { color: colors.textSecondary }]}>
                {s.weightKg} kg × {s.reps} reps {s.rpe ? `• RPE ${s.rpe}` : ''}
              </Text>
              <View style={[styles.checkCircle, { backgroundColor: colors.overlayPill }]}>
                <Check color={colors.primary} size={14} />
              </View>
            </View>
          ))}

          <View
            style={[
              styles.setRowActive,
              {
                backgroundColor: colors.overlayPill,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.md,
              },
            ]}
          >
            <Text style={[typography.labelLg, { color: colors.primary, fontWeight: '700' }]}>
              Set {completedSets.length + 1}
            </Text>
            <View style={styles.inputsRow}>
              <View
                style={[
                  styles.inputBox,
                  { backgroundColor: colors.surfaceHigh, borderRadius: radius.sm },
                ]}
              >
                <TextInput
                  style={[typography.titleMd, styles.numericInput, { color: colors.textPrimary }]}
                  keyboardType="numeric"
                  value={currentWeight}
                  onChangeText={setCurrentWeight}
                />
                <Text style={[typography.labelSm, { color: colors.outline }]}>kg</Text>
              </View>
              <Text style={[typography.titleMd, { color: colors.outline }]}>×</Text>
              <View
                style={[
                  styles.inputBox,
                  { backgroundColor: colors.surfaceHigh, borderRadius: radius.sm },
                ]}
              >
                <TextInput
                  style={[typography.titleMd, styles.numericInput, { color: colors.textPrimary }]}
                  keyboardType="numeric"
                  value={currentReps}
                  onChangeText={setCurrentReps}
                />
                <Text style={[typography.labelSm, { color: colors.outline }]}>reps</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={styles.rpeSection}>
          <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
            Set RPE (Exertion)
          </Text>
          <View style={styles.rpePillsRow}>
            {['7', '7.5', '8', '8.5', '9', '10'].map((val) => {
              const active = rpe === val;
              return (
                <TouchableOpacity
                  key={val}
                  style={[
                    styles.rpePill,
                    {
                      borderRadius: radius.pill,
                      backgroundColor: active ? colors.primaryContainer : colors.surfaceHigh,
                    },
                  ]}
                  onPress={() => setRpe(val)}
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

        <TouchableOpacity
          style={[
            styles.logSetCta,
            {
              backgroundColor: colors.glassCapsule,
              borderColor: colors.glassBorderHighlight,
              borderRadius: radius.pill,
            },
          ]}
          activeOpacity={0.85}
          onPress={handleLogSet}
        >
          <Text style={[typography.labelLg, { color: colors.textPrimary, fontWeight: '700' }]}>
            Log Set & Start 90s Rest
          </Text>
        </TouchableOpacity>
      </GlassCard>

      <TouchableOpacity
        style={[
          styles.libraryButton,
          {
            backgroundColor: colors.surfaceContainer,
            borderColor: colors.glassBorder,
            borderRadius: radius.pill,
          },
        ]}
        activeOpacity={0.8}
        onPress={() => setShowLibrary((v) => !v)}
      >
        <Search color={colors.primary} size={18} />
        <Text style={[typography.labelLg, { color: colors.primary }]}>
          {showLibrary
            ? 'Hide Verified Exercise Library'
            : `Switch Exercise (${LOCAL_EXERCISE_CATALOG.length} Verified)`}
        </Text>
      </TouchableOpacity>

      {showLibrary && (
        <View style={{ gap: 8 }}>
          {LOCAL_EXERCISE_CATALOG.slice(0, 8).map((ex) => (
            <TouchableOpacity
              key={ex.id}
              onPress={() => {
                setSelectedExerciseId(ex.id);
                setShowLibrary(false);
              }}
            >
              <GlassSurface tier="translucent" radius={radius.lg} contentStyle={styles.exItem}>
                <Text style={[typography.labelLg, { color: colors.textPrimary }]}>{ex.name}</Text>
                <Text style={[typography.labelSm, { color: colors.outline }]}>
                  {ex.primary_muscle} • {ex.equipment}
                </Text>
              </GlassSurface>
            </TouchableOpacity>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { alignItems: 'center', gap: 4 },
  headerTopRow: { flexDirection: 'row', justifyContent: 'center', marginBottom: 4 },
  weekPill: { paddingHorizontal: 12, paddingVertical: 4, borderWidth: 1 },
  stats4Col: { flexDirection: 'row', gap: 8 },
  statPill: { flex: 1, alignItems: 'center' },
  gaugeCenter: { alignItems: 'center', justifyContent: 'center' },
  summaryRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  summaryDivider: { paddingTop: 10, borderTopWidth: 1 },
  timerRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  overloadBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderWidth: 1,
    marginBottom: 10,
  },
  setRowCompleted: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  checkCircle: {
    width: 24,
    height: 24,
    borderRadius: 9999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  setRowActive: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inputsRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'baseline',
    paddingHorizontal: 10,
    paddingVertical: 4,
    gap: 4,
  },
  numericInput: { minWidth: 34, textAlign: 'center' },
  rpeSection: { marginTop: 12, gap: 6 },
  rpePillsRow: { flexDirection: 'row', gap: 6 },
  rpePill: { flex: 1, paddingVertical: 6, alignItems: 'center' },
  logSetCta: {
    marginTop: 14,
    height: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  libraryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 46,
    borderWidth: 1,
  },
  exItem: { padding: 12, flexDirection: 'row', justifyContent: 'space-between' },
  tabular: { fontVariant: ['tabular-nums'] },
});
