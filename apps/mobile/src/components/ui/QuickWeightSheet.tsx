import React, { useEffect, useState } from 'react';
import {
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { Minus, Plus, Scale, X } from 'lucide-react-native';
import type { WeightUnit } from '@calopace/shared';
import { useTheme } from '../../theme';

const KG_PER_LB = 0.45359237;

export function formatWeightForUnit(weightKg: number, unit: WeightUnit): string {
  const val = unit === 'lb' ? weightKg / KG_PER_LB : weightKg;
  return (Math.round(val * 10) / 10).toFixed(1);
}

export function parseDisplayWeightToKg(raw: string, unit: WeightUnit): number | null {
  const parsed = Number.parseFloat(raw.replace(',', '.'));
  if (!Number.isFinite(parsed)) return null;
  const kg = unit === 'lb' ? parsed * KG_PER_LB : parsed;
  if (kg < 25 || kg > 300) return null;
  return Math.round(kg * 100) / 100;
}

export interface QuickWeightSheetProps {
  visible: boolean;
  lastWeightKg: number | null;
  defaultUnit?: WeightUnit;
  onClose: () => void;
  onSaveWeightKg: (weightKg: number) => void | Promise<void>;
}

export const QuickWeightSheet: React.FC<QuickWeightSheetProps> = ({
  visible,
  lastWeightKg,
  defaultUnit = 'kg',
  onClose,
  onSaveWeightKg,
}) => {
  const { colors, radius, typography } = useTheme();
  const [unit, setUnit] = useState<WeightUnit>(defaultUnit);
  const [inputValue, setInputValue] = useState(() =>
    formatWeightForUnit(lastWeightKg ?? 70, defaultUnit),
  );
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (visible) {
      setUnit(defaultUnit);
      setInputValue(formatWeightForUnit(lastWeightKg ?? 70, defaultUnit));
    }
  }, [visible, lastWeightKg, defaultUnit]);

  const adjustStep = (delta: number) => {
    const current = Number.parseFloat(inputValue.replace(',', '.'));
    const fallback = Number.parseFloat(formatWeightForUnit(lastWeightKg ?? 70, unit));
    const base = Number.isFinite(current) ? current : fallback;
    const next = Math.max(25, Math.min(700, Math.round((base + delta) * 10) / 10));
    setInputValue(next.toFixed(1));
  };

  const handleSwitchUnit = (nextUnit: WeightUnit) => {
    if (nextUnit === unit) return;
    const current = Number.parseFloat(inputValue.replace(',', '.'));
    if (Number.isFinite(current) && current > 0) {
      const asKg = unit === 'lb' ? current * KG_PER_LB : current;
      setInputValue(formatWeightForUnit(asKg, nextUnit));
    }
    setUnit(nextUnit);
  };

  const handleSave = async () => {
    if (saving) return;
    const kg = parseDisplayWeightToKg(inputValue, unit);
    if (kg === null) return;
    setSaving(true);
    try {
      await onSaveWeightKg(kg);
      onClose();
    } finally {
      setSaving(false);
    }
  };

  const validKg = parseDisplayWeightToKg(inputValue, unit);

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableWithoutFeedback onPress={onClose}>
        <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
          <TouchableWithoutFeedback>
            <View
              style={[
                styles.sheet,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderTopColor: colors.glassBorderHighlight,
                },
              ]}
            >
              <View style={styles.header}>
                <View style={styles.titleRow}>
                  <Scale color={colors.primary} size={20} />
                  <Text style={[typography.titleLg, { color: colors.textPrimary }]}>
                    Log weight
                  </Text>
                </View>
                <TouchableOpacity
                  onPress={onClose}
                  accessibilityRole="button"
                  accessibilityLabel="Close weight sheet"
                  style={[styles.closeBtn, { backgroundColor: colors.surfaceHigh }]}
                >
                  <X color={colors.textPrimary} size={20} />
                </TouchableOpacity>
              </View>

              <View style={styles.unitRow}>
                {(['kg', 'lb'] as const).map((u) => {
                  const active = unit === u;
                  return (
                    <TouchableOpacity
                      key={u}
                      onPress={() => handleSwitchUnit(u)}
                      accessibilityRole="button"
                      accessibilityLabel={`Weight unit ${u}`}
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.unitBtn,
                        {
                          borderRadius: radius.pill,
                          borderColor: active ? colors.primary : colors.outlineVariant,
                          backgroundColor: active ? colors.primary : colors.surfaceHigh,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          typography.labelMd,
                          {
                            color: active ? colors.onPrimary : colors.textPrimary,
                            fontWeight: '700',
                          },
                        ]}
                      >
                        {u}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <View style={styles.stepperRow}>
                <TouchableOpacity
                  onPress={() => adjustStep(-0.1)}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease weight by 0.1"
                  style={[
                    styles.stepBtn,
                    {
                      borderRadius: radius.md,
                      borderColor: colors.outlineVariant,
                      backgroundColor: colors.surfaceHigh,
                    },
                  ]}
                >
                  <Minus color={colors.textPrimary} size={18} />
                  <Text style={[typography.labelMd, { color: colors.textPrimary }]}>0.1</Text>
                </TouchableOpacity>

                <TextInput
                  value={inputValue}
                  onChangeText={setInputValue}
                  keyboardType="decimal-pad"
                  accessibilityLabel={`Weight entry in ${unit}`}
                  style={[
                    styles.weightInput,
                    typography.headlineMd,
                    styles.tabular,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.surfaceHigh,
                      borderColor: colors.glassBorderHighlight,
                      borderRadius: radius.md,
                    },
                  ]}
                />

                <TouchableOpacity
                  onPress={() => adjustStep(0.1)}
                  accessibilityRole="button"
                  accessibilityLabel="Increase weight by 0.1"
                  style={[
                    styles.stepBtn,
                    {
                      borderRadius: radius.md,
                      borderColor: colors.outlineVariant,
                      backgroundColor: colors.surfaceHigh,
                    },
                  ]}
                >
                  <Plus color={colors.textPrimary} size={18} />
                  <Text style={[typography.labelMd, { color: colors.textPrimary }]}>0.1</Text>
                </TouchableOpacity>
              </View>

              <TouchableOpacity
                disabled={saving || validKg === null}
                onPress={() => void handleSave()}
                accessibilityRole="button"
                accessibilityLabel="Save logged weight"
                style={[
                  styles.saveBtn,
                  {
                    backgroundColor: colors.primary,
                    borderRadius: radius.pill,
                    opacity: saving || validKg === null ? 0.5 : 1,
                  },
                ]}
              >
                <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '700' }]}>
                  Save weight
                </Text>
              </TouchableOpacity>
            </View>
          </TouchableWithoutFeedback>
        </View>
      </TouchableWithoutFeedback>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderTopWidth: 1,
    padding: 20,
    gap: 16,
  },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  closeBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  unitRow: { flexDirection: 'row', gap: 12 },
  unitBtn: {
    flex: 1,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepBtn: {
    minWidth: 76,
    minHeight: 52,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 10,
  },
  weightInput: {
    flex: 1,
    minHeight: 52,
    borderWidth: 1,
    textAlign: 'center',
    paddingHorizontal: 12,
  },
  saveBtn: { minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  tabular: { fontVariant: ['tabular-nums'] },
});
