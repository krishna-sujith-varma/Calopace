import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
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
  const [energy, setEnergy] = useState<DailyEnergyLevel>('ok');
  const [hunger, setHunger] = useState<DailyHungerLevel>('normal');
  const [soreness, setSoreness] = useState<DailySorenessLevel>('none');
  const [sleep, setSleep] = useState<DailySleepQuality | null>(null);
  const [saving, setSaving] = useState(false);

  if (checkin?.skipped) {
    return null;
  }

  if (checkin) {
    const showCalorieBanner =
      !hideCalorieMetrics &&
      checkin.calorie_delta > 0 &&
      !checkin.calorie_flex_undone &&
      checkin.adjusted_calories !== null;
    const showCalorieNotice =
      !hideCalorieMetrics && !showCalorieBanner && Boolean(checkin.calorie_adjustment_reason);
    const showWeeklySuggestion =
      !hideCalorieMetrics &&
      checkin.suggest_weekly_increase &&
      checkin.suggested_weekly_increase_kcal !== null;
    const showTrainingGuidance =
      checkin.training_volume_reduction_percent > 0 && Boolean(checkin.training_adjustment_reason);

    if (
      !showCalorieBanner &&
      !showCalorieNotice &&
      !showWeeklySuggestion &&
      !showTrainingGuidance
    ) {
      return null;
    }

    return (
      <View style={styles.summaryStack}>
        {showCalorieBanner && checkin.adjusted_calories !== null && (
          <GlassSurface
            tier="translucent"
            radius={radius.xl}
            contentStyle={styles.bannerContent}
            accessibilityLabel={`Today's target ${checkin.adjusted_calories.toLocaleString('en-US')} kcal (+${checkin.calorie_delta}, higher hunger)`}
          >
            <View style={styles.bannerRow}>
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
                  <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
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
                <Text style={[typography.labelLg, { color: colors.primary, fontWeight: '700' }]}>
                  Undo
                </Text>
              </TouchableOpacity>
            </View>
          </GlassSurface>
        )}

        {showCalorieNotice && checkin.calorie_adjustment_reason ? (
          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.bannerContent}>
            <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
              {checkin.calorie_adjustment_reason}
            </Text>
          </GlassSurface>
        ) : null}

        {showWeeklySuggestion && checkin.suggested_weekly_increase_kcal !== null ? (
          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.bannerContent}>
            <View style={styles.bannerRow}>
              <Text style={[typography.bodyMd, { color: colors.textPrimary, flex: 1 }]}>
                High hunger 3 days in a row — you can confirm a lasting +
                {checkin.suggested_weekly_increase_kcal} kcal increase in your weekly check-in.
              </Text>
              <TouchableOpacity
                onPress={onReviewWeeklyCheckin}
                accessibilityRole="button"
                accessibilityLabel="Review weekly check-in target adjustment"
                style={[
                  styles.undoBtn,
                  {
                    borderColor: colors.primary,
                    backgroundColor: colors.surfaceContainer,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.primary, fontWeight: '700' }]}>
                  Weekly check-in
                </Text>
              </TouchableOpacity>
            </View>
          </GlassSurface>
        ) : null}

        {showTrainingGuidance && checkin.training_adjustment_reason ? (
          <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.bannerContent}>
            <Text style={[typography.labelMd, { color: colors.primary, fontWeight: '700' }]}>
              Training adjustment ({checkin.training_volume_reduction_percent}% lighter)
            </Text>
            <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
              {checkin.training_adjustment_reason}
            </Text>
          </GlassSurface>
        ) : null}
      </View>
    );
  }

  const handleSave = async () => {
    if (saving) return;
    setSaving(true);
    try {
      await onSubmit({ energy, hunger, soreness, sleep });
    } finally {
      setSaving(false);
    }
  };

  return (
    <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.cardContent}>
      <View style={styles.headerRow}>
        <View style={styles.headerTextCol}>
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>Daily check-in</Text>
          <Text style={[typography.labelSm, { color: colors.textSecondary }]}>
            Quick 10-second check to tailor today&apos;s session
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => void onSkip()}
          accessibilityRole="button"
          accessibilityLabel="Skip daily check-in"
          style={styles.skipBtn}
        >
          <Text style={[typography.labelLg, { color: colors.textSecondary }]}>Skip</Text>
        </TouchableOpacity>
      </View>

      <ChipSelectorRow
        label="Energy"
        options={ENERGY_OPTIONS}
        selected={energy}
        onSelect={setEnergy}
        a11yPrefix="Energy"
      />
      <ChipSelectorRow
        label="Hunger"
        options={HUNGER_OPTIONS}
        selected={hunger}
        onSelect={setHunger}
        a11yPrefix="Hunger"
      />
      <ChipSelectorRow
        label="Soreness"
        options={SORENESS_OPTIONS}
        selected={soreness}
        onSelect={setSoreness}
        a11yPrefix="Soreness"
      />
      <ChipSelectorRow
        label="Sleep (optional)"
        options={SLEEP_OPTIONS}
        selected={sleep}
        onSelect={(val) => setSleep((prev) => (prev === val ? null : val))}
        a11yPrefix="Sleep"
      />

      <TouchableOpacity
        disabled={saving}
        onPress={() => void handleSave()}
        accessibilityRole="button"
        accessibilityLabel="Save daily check-in"
        style={[
          styles.saveBtn,
          { backgroundColor: colors.primary, borderRadius: radius.pill, opacity: saving ? 0.6 : 1 },
        ]}
      >
        <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '700' }]}>
          Save check-in
        </Text>
      </TouchableOpacity>
    </GlassSurface>
  );
};

interface ChipSelectorRowProps<T extends string> {
  label: string;
  options: Array<{ value: T; label: string }>;
  selected: T | null;
  onSelect: (val: T) => void;
  a11yPrefix: string;
}

function ChipSelectorRow<T extends string>({
  label,
  options,
  selected,
  onSelect,
  a11yPrefix,
}: ChipSelectorRowProps<T>) {
  const { colors, radius, typography } = useTheme();
  return (
    <View style={styles.selectorBlock}>
      <Text style={[typography.labelMd, { color: colors.textSecondary, fontWeight: '600' }]}>
        {label}
      </Text>
      <View style={styles.chipRow}>
        {options.map((opt) => {
          const active = selected === opt.value;
          return (
            <TouchableOpacity
              key={opt.value}
              onPress={() => onSelect(opt.value)}
              accessibilityRole="button"
              accessibilityLabel={`${a11yPrefix} ${opt.label}`}
              accessibilityState={{ selected: active }}
              style={[
                styles.chipBtn,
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
                  { color: active ? colors.onPrimary : colors.textPrimary, fontWeight: '600' },
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summaryStack: { gap: 10 },
  bannerContent: { padding: 14, gap: 6 },
  bannerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  bannerTextCol: { flex: 1, gap: 4 },
  undoBtn: {
    minHeight: 48,
    minWidth: 72,
    paddingHorizontal: 14,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardContent: { padding: 16, gap: 12 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextCol: { flex: 1, gap: 2 },
  skipBtn: {
    minHeight: 48,
    minWidth: 48,
    paddingHorizontal: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  selectorBlock: { gap: 6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipBtn: {
    flex: 1,
    minWidth: 84,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  saveBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  tabular: { fontVariant: ['tabular-nums'] },
});
