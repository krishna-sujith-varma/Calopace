import React, { useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { X } from 'lucide-react-native';
import type {
  DailyEnergyLevel,
  DailyHungerLevel,
  DailySleepQuality,
  DailySorenessLevel,
} from '@calopace/engine';
import { useTheme } from '../../theme';
import type { LocalDailyCheckinRow } from '../../lib/syncTypes';
import { GlassSurface } from '../glass';

export interface DailyCheckinSubmitValues {
  energy: DailyEnergyLevel;
  hunger: DailyHungerLevel;
  soreness: DailySorenessLevel;
  sleep: DailySleepQuality | null;
}

interface DailyCheckinCardProps {
  checkin: LocalDailyCheckinRow | null;
  hideCalorieMetrics: boolean;
  onSubmit: (values: DailyCheckinSubmitValues) => void | Promise<void>;
  onSkip: () => void | Promise<void>;
  onUndoCalorieFlex: () => void | Promise<void>;
  onReviewWeeklyCheckin: () => void;
}

const ENERGY_OPTIONS: Array<{ value: DailyEnergyLevel; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'ok', label: 'OK' },
  { value: 'high', label: 'High' },
];

const HUNGER_OPTIONS: Array<{ value: DailyHungerLevel; label: string }> = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
];

const SORENESS_OPTIONS: Array<{ value: DailySorenessLevel; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'some', label: 'Some' },
  { value: 'high', label: 'High' },
];

const SLEEP_OPTIONS: Array<{ value: DailySleepQuality; label: string }> = [
  { value: 'poor', label: 'Poor' },
  { value: 'ok', label: 'OK' },
  { value: 'good', label: 'Good' },
];

export const DailyCheckinCard: React.FC<DailyCheckinCardProps> = ({
  checkin,
  hideCalorieMetrics,
  onSubmit,
  onSkip,
  onUndoCalorieFlex,
  onReviewWeeklyCheckin,
}) => {
  const { colors, radius, typography } = useTheme();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [energy, setEnergy] = useState<DailyEnergyLevel>(checkin?.energy_level ?? 'ok');
  const [hunger, setHunger] = useState<DailyHungerLevel>(checkin?.hunger_level ?? 'normal');
  const [soreness, setSoreness] = useState<DailySorenessLevel>(checkin?.soreness_level ?? 'none');
  const [sleep, setSleep] = useState<DailySleepQuality | null>(checkin?.sleep_quality ?? null);
  const [saving, setSaving] = useState(false);

  if (checkin?.skipped) {
    return null;
  }

  const openSheet = () => {
    if (checkin) {
      setEnergy(checkin.energy_level);
      setHunger(checkin.hunger_level);
      setSoreness(checkin.soreness_level);
      setSleep(checkin.sleep_quality);
    }
    setSheetOpen(true);
  };

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSubmit({ energy, hunger, soreness, sleep });
      setSheetOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const showCalorieBanner =
    Boolean(checkin) &&
    !hideCalorieMetrics &&
    (checkin?.calorie_delta ?? 0) > 0 &&
    !checkin?.calorie_flex_undone &&
    checkin?.adjusted_calories !== null;

  const summaryBits = checkin
    ? [
        `Energy: ${checkin.energy_level}`,
        `Hunger: ${checkin.hunger_level}`,
        `Soreness: ${checkin.soreness_level}`,
        checkin.training_volume_reduction_percent > 0
          ? `${checkin.training_volume_reduction_percent}% lighter`
          : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <View style={styles.summaryStack}>
      {!checkin ? (
        <TouchableOpacity
          onPress={openSheet}
          accessibilityRole="button"
          accessibilityLabel="Daily check-in - 10 seconds - Start"
          activeOpacity={0.85}
        >
          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.compactRow}>
            <Text style={[typography.bodyMd, { color: colors.textPrimary, flex: 1 }]}>
              Daily check-in · 10 seconds
            </Text>
            <Text style={[typography.labelLg, { color: colors.primary, fontWeight: '700' }]}>
              Start
            </Text>
          </GlassSurface>
        </TouchableOpacity>
      ) : (
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.compactRow}>
          <Text
            numberOfLines={1}
            style={[typography.bodySm, { color: colors.textSecondary, flex: 1 }]}
          >
            Check-in: {summaryBits}
          </Text>
          <TouchableOpacity
            onPress={openSheet}
            accessibilityRole="button"
            accessibilityLabel="Edit daily check-in"
            style={styles.inlineBtn}
          >
            <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
              Edit
            </Text>
          </TouchableOpacity>
        </GlassSurface>
      )}

      {showCalorieBanner && checkin && checkin.adjusted_calories !== null && (
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.bannerContent}>
          <View
            style={styles.bannerRow}
            accessibilityLabel={`Today's target ${checkin.adjusted_calories.toLocaleString('en-US')} kcal (+${checkin.calorie_delta}, higher hunger)`}
          >
            <View style={styles.bannerTextCol}>
              <Text
                style={[
                  typography.titleMd,
                  styles.tabular,
                  { color: colors.textPrimary, fontWeight: '700' },
                ]}
              >
                {`Today's target ${checkin.adjusted_calories.toLocaleString('en-US')} kcal (+${checkin.calorie_delta}, higher hunger)`}
              </Text>
              {checkin.calorie_adjustment_reason ? (
                <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
                  {checkin.calorie_adjustment_reason}
                </Text>
              ) : null}
            </View>
            <TouchableOpacity
              onPress={() => void onUndoCalorieFlex()}
              accessibilityRole="button"
              accessibilityLabel="Undo hunger calorie adjustment"
              style={[
                styles.undoBtn,
                {
                  borderColor: colors.outlineVariant,
                  backgroundColor: colors.surfaceContainer,
                  borderRadius: radius.pill,
                },
              ]}
            >
              <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
                Undo
              </Text>
            </TouchableOpacity>
          </View>
        </GlassSurface>
      )}

      {checkin &&
        !hideCalorieMetrics &&
        checkin.suggest_weekly_increase &&
        checkin.suggested_weekly_increase_kcal !== null && (
          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.bannerContent}>
            <View style={styles.bannerRow}>
              <Text style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]}>
                High hunger 3 days in a row — review a +{checkin.suggested_weekly_increase_kcal}{' '}
                kcal increase in your weekly check-in.
              </Text>
              <TouchableOpacity
                onPress={onReviewWeeklyCheckin}
                accessibilityRole="button"
                accessibilityLabel="Review weekly check-in target adjustment"
                style={[
                  styles.undoBtn,
                  {
                    borderColor: colors.outlineVariant,
                    backgroundColor: colors.surfaceContainer,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
                  Review
                </Text>
              </TouchableOpacity>
            </View>
          </GlassSurface>
        )}

      <Modal
        visible={sheetOpen}
        animationType="slide"
        transparent
        onRequestClose={() => setSheetOpen(false)}
      >
        <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View
            style={[
              styles.sheet,
              {
                backgroundColor: colors.surface,
                borderColor: colors.outlineVariant,
                borderRadius: radius.xl,
              },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text style={[typography.titleLg, { color: colors.textPrimary, flex: 1 }]}>
                Daily check-in
              </Text>
              <TouchableOpacity
                onPress={() => setSheetOpen(false)}
                accessibilityRole="button"
                accessibilityLabel="Close daily check-in sheet"
                style={styles.closeBtn}
              >
                <X color={colors.textPrimary} size={22} />
              </TouchableOpacity>
            </View>

            {[
              { title: 'Energy', options: ENERGY_OPTIONS, current: energy, pick: setEnergy },
              { title: 'Hunger', options: HUNGER_OPTIONS, current: hunger, pick: setHunger },
              {
                title: 'Soreness',
                options: SORENESS_OPTIONS,
                current: soreness,
                pick: setSoreness,
              },
            ].map((group) => (
              <View key={group.title} style={styles.group}>
                <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
                  {group.title}
                </Text>
                <View style={styles.chipRow}>
                  {group.options.map((opt) => {
                    const active = group.current === opt.value;
                    return (
                      <TouchableOpacity
                        key={opt.value}
                        onPress={() => group.pick(opt.value as never)}
                        accessibilityRole="button"
                        accessibilityLabel={`${group.title} ${opt.label}`}
                        accessibilityState={{ selected: active }}
                        style={[
                          styles.chip,
                          {
                            borderRadius: radius.pill,
                            borderColor: active ? colors.primary : colors.outlineVariant,
                            backgroundColor: active ? colors.primary : colors.surfaceContainer,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.labelMd,
                            { color: active ? colors.onPrimary : colors.textPrimary },
                          ]}
                        >
                          {opt.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            ))}

            <View style={styles.group}>
              <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
                Sleep (optional)
              </Text>
              <View style={styles.chipRow}>
                {SLEEP_OPTIONS.map((opt) => {
                  const active = sleep === opt.value;
                  return (
                    <TouchableOpacity
                      key={opt.value}
                      onPress={() => setSleep(active ? null : opt.value)}
                      accessibilityRole="button"
                      accessibilityLabel={`Sleep ${opt.label}`}
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.chip,
                        {
                          borderRadius: radius.pill,
                          borderColor: active ? colors.primary : colors.outlineVariant,
                          backgroundColor: active ? colors.primary : colors.surfaceContainer,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.labelMd,
                          { color: active ? colors.onPrimary : colors.textPrimary },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            <View style={styles.footerRow}>
              <TouchableOpacity
                onPress={() => {
                  setSheetOpen(false);
                  void onSkip();
                }}
                accessibilityRole="button"
                accessibilityLabel="Skip daily check-in"
                style={[
                  styles.secondaryBtn,
                  { borderColor: colors.outlineVariant, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Skip</Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void handleSave()}
                disabled={saving}
                accessibilityRole="button"
                accessibilityLabel="Save daily check-in"
                style={[
                  styles.primaryBtn,
                  { backgroundColor: colors.primary, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '700' }]}>
                  {saving ? 'Saving...' : 'Save check-in'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  summaryStack: { gap: 10 },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 12,
  },
  inlineBtn: { minHeight: 40, minWidth: 48, justifyContent: 'center', alignItems: 'flex-end' },
  bannerContent: { padding: 14 },
  bannerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  bannerTextCol: { flex: 1, gap: 4 },
  undoBtn: {
    minHeight: 48,
    minWidth: 68,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
  },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopWidth: 1, padding: 18, gap: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  closeBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  group: { gap: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  chip: {
    flex: 1,
    minWidth: 80,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  footerRow: { flexDirection: 'row', gap: 12, marginTop: 6 },
  secondaryBtn: {
    minHeight: 48,
    minWidth: 84,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  primaryBtn: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
