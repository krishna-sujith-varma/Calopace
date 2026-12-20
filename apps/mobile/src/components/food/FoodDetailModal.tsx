import React, { useEffect, useMemo, useState } from 'react';
import {
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Minus, Plus, X } from 'lucide-react-native';
import {
  formatFoodTrustLabel,
  getFoodUnitsForRegion,
  resolveDefaultFoodPortion,
  resolveHouseholdGrams,
} from '@calopace/engine';
import { useTheme } from '../../theme';
import { useKeyboardHeight } from '../../lib/useKeyboardHeight';
import { scaleFoodNutrition, type FoodCatalogItem } from '../../lib/catalog';

interface FoodDetailModalProps {
  visible: boolean;
  variants: FoodCatalogItem[];
  initialFood: FoodCatalogItem | null;
  hideCalorieMetrics: boolean;
  countryCode?: string | null;
  userCuisines?: string[] | null;
  onAddToTray: (food: FoodCatalogItem, quantity: number, unit: string, grams: number) => void;
  onClose: () => void;
}

export const FoodDetailModal: React.FC<FoodDetailModalProps> = ({
  visible,
  variants,
  initialFood,
  hideCalorieMetrics,
  countryCode,
  userCuisines,
  onAddToTray,
  onClose,
}) => {
  const { colors, radius, typography } = useTheme();
  const keyboardHeight = useKeyboardHeight();
  const [selectedFood, setSelectedFood] = useState<FoodCatalogItem | null>(initialFood);
  const [unit, setUnit] = useState('g');
  const [qtyText, setQtyText] = useState('100');

  useEffect(() => {
    if (!visible || !initialFood) return;
    setSelectedFood(initialFood);
    const def = resolveDefaultFoodPortion(initialFood);
    setUnit(def.unit);
    setQtyText(String(def.quantity));
  }, [visible, initialFood]);

  const availableUnits = useMemo(() => {
    const base = getFoodUnitsForRegion({
      countryCode,
      userCuisines: userCuisines ?? undefined,
      foodCuisines: selectedFood?.cuisines,
    });
    const current = selectedFood?.servings?.map((s) => s.name) ?? [];
    return Array.from(new Set([...base, ...current])).slice(0, 12);
  }, [countryCode, userCuisines, selectedFood]);

  const parsedQty = Math.max(0.1, Number.parseFloat(qtyText) || 0);

  const grams = useMemo(() => {
    if (!selectedFood) return 100;
    return resolveHouseholdGrams(
      parsedQty,
      unit,
      selectedFood.servings,
      selectedFood.serving_size || 100,
    ).grams;
  }, [parsedQty, unit, selectedFood]);

  const scaled = useMemo(() => {
    if (!selectedFood) {
      return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
    }
    return scaleFoodNutrition(selectedFood, grams);
  }, [selectedFood, grams]);

  if (!selectedFood) return null;

  const displayName = selectedFood.displayName ?? selectedFood.name;
  const trustLabel =
    selectedFood.trustLabel ??
    formatFoodTrustLabel(
      selectedFood.trust_level ??
        (selectedFood.source === 'dish_template'
          ? 'recipe'
          : selectedFood.is_verified
            ? 'verified'
            : 'user'),
      { isRestaurantBrand: selectedFood.isRestaurantBrand },
    );

  const handleSelectUnit = (nextUnit: string) => {
    setUnit(nextUnit);
    if (nextUnit === 'g' || nextUnit === 'ml') {
      setQtyText(String(Math.round(grams)));
    } else {
      setQtyText('1');
    }
  };

  const stepQty = (delta: number) => {
    const step = unit === 'g' || unit === 'ml' ? 10 : 0.5;
    const next = Math.max(step, Math.round((parsedQty + delta * step) * 10) / 10);
    setQtyText(String(next));
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <SafeAreaView style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderColor: colors.glassBorderHighlight,
              borderTopLeftRadius: radius.xl,
              borderTopRightRadius: radius.xl,
            },
          ]}
        >
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[typography.titleLg, { color: colors.textPrimary }]}>{displayName}</Text>
              <Text style={[typography.labelSm, { color: colors.primary, marginTop: 2 }]}>
                {trustLabel}
                {selectedFood.cooking_state ? ` • ${selectedFood.cooking_state}` : ''}
              </Text>
            </View>
            <TouchableOpacity
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel="Close food detail"
              style={styles.closeBtn}
            >
              <X color={colors.textPrimary} size={20} />
            </TouchableOpacity>
          </View>

          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 14, paddingBottom: keyboardHeight + 24 }}
            showsVerticalScrollIndicator={false}
          >
            {variants.length > 1 && (
              <View style={styles.block}>
                <Text style={[typography.labelMd, { color: colors.outline }]}>Variant / State</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  <View style={styles.chipRow}>
                    {variants.slice(0, 8).map((v) => {
                      const active = v.id === selectedFood.id;
                      return (
                        <TouchableOpacity
                          key={v.id}
                          onPress={() => setSelectedFood(v)}
                          style={[
                            styles.chip,
                            {
                              borderColor: active ? colors.primary : colors.outlineVariant,
                              backgroundColor: active
                                ? `${colors.primary}22`
                                : colors.surfaceContainer,
                              borderRadius: radius.pill,
                            },
                          ]}
                        >
                          <Text
                            style={[
                              typography.labelSm,
                              { color: active ? colors.primary : colors.textPrimary },
                            ]}
                          >
                            {v.cooking_state ?? v.displayName ?? v.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>
            )}

            <View style={styles.block}>
              <Text style={[typography.labelMd, { color: colors.outline }]}>Portion</Text>
              <View style={styles.qtyRow}>
                <TouchableOpacity
                  onPress={() => stepQty(-1)}
                  accessibilityRole="button"
                  accessibilityLabel="Decrease portion"
                  style={[
                    styles.stepBtn,
                    { backgroundColor: colors.surfaceContainer, borderRadius: radius.pill },
                  ]}
                >
                  <Minus color={colors.textPrimary} size={18} />
                </TouchableOpacity>
                <TextInput
                  value={qtyText}
                  onChangeText={setQtyText}
                  keyboardType="decimal-pad"
                  accessibilityLabel="Portion quantity"
                  style={[
                    styles.qtyInput,
                    {
                      color: colors.textPrimary,
                      borderColor: colors.outlineVariant,
                      backgroundColor: colors.surfaceContainer,
                      borderRadius: radius.md,
                    },
                  ]}
                />
                <TouchableOpacity
                  onPress={() => stepQty(1)}
                  accessibilityRole="button"
                  accessibilityLabel="Increase portion"
                  style={[
                    styles.stepBtn,
                    { backgroundColor: colors.surfaceContainer, borderRadius: radius.pill },
                  ]}
                >
                  <Plus color={colors.textPrimary} size={18} />
                </TouchableOpacity>
                <Text style={[typography.bodySm, { color: colors.outline }]}>
                  {unit} ({Math.round(grams)} g)
                </Text>
              </View>

              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={styles.chipRow}>
                  {availableUnits.map((u) => {
                    const active = u === unit;
                    return (
                      <TouchableOpacity
                        key={u}
                        onPress={() => handleSelectUnit(u)}
                        style={[
                          styles.chip,
                          {
                            borderColor: active ? colors.primary : colors.outlineVariant,
                            backgroundColor: active
                              ? `${colors.primary}22`
                              : colors.surfaceContainer,
                            borderRadius: radius.pill,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            typography.labelSm,
                            { color: active ? colors.primary : colors.textPrimary },
                          ]}
                        >
                          {u}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </ScrollView>
            </View>

            {!hideCalorieMetrics ? (
              <View
                style={[
                  styles.macroCard,
                  {
                    backgroundColor: colors.surfaceContainer,
                    borderColor: colors.outlineVariant,
                    borderRadius: radius.md,
                  },
                ]}
              >
                <View style={styles.macroCell}>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Calories</Text>
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    {scaled.calories} kcal
                  </Text>
                </View>
                <View style={styles.macroCell}>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Protein</Text>
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    {scaled.protein} g
                  </Text>
                </View>
                <View style={styles.macroCell}>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Carbs</Text>
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    {scaled.carbs} g
                  </Text>
                </View>
                <View style={styles.macroCell}>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Fat</Text>
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    {scaled.fat} g
                  </Text>
                </View>
                <View style={styles.macroCell}>
                  <Text style={[typography.labelSm, { color: colors.outline }]}>Fibre</Text>
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    {scaled.fiber} g
                  </Text>
                </View>
              </View>
            ) : (
              <Text style={[typography.bodySm, { color: colors.outline }]}>
                Calorie and macro numbers are hidden in this mode.
              </Text>
            )}

            {selectedFood.dishTemplate?.ingredients &&
              selectedFood.dishTemplate.ingredients.length > 0 && (
                <View style={styles.block}>
                  <Text style={[typography.labelMd, { color: colors.outline }]}>
                    Ingredients (per standard recipe)
                  </Text>
                  {selectedFood.dishTemplate.ingredients.map((ing, idx) => (
                    <Text
                      key={`${ing.foodId}-${idx}`}
                      style={[typography.bodySm, { color: colors.textPrimary }]}
                    >
                      • {ing.name} — {Math.round(ing.grams)} g
                    </Text>
                  ))}
                </View>
              )}

            <TouchableOpacity
              onPress={() => {
                onAddToTray(selectedFood, parsedQty, unit, grams);
                onClose();
              }}
              accessibilityRole="button"
              accessibilityLabel={`Add ${displayName} to tray`}
              style={[
                styles.addBtn,
                { backgroundColor: colors.primary, borderRadius: radius.pill },
              ]}
            >
              <Text style={[typography.labelLg, { color: colors.onPrimary, fontWeight: '800' }]}>
                Add to Tray
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: { flex: 1 },
  sheet: { flex: 1, marginTop: 24, borderWidth: 1, padding: 18, gap: 14 },
  header: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  closeBtn: { minWidth: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
  block: { gap: 8 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 2 },
  chip: { paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, minHeight: 38 },
  qtyRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  qtyInput: {
    width: 76,
    height: 44,
    borderWidth: 1,
    paddingHorizontal: 10,
    textAlign: 'center',
    fontSize: 16,
    fontWeight: '700',
  },
  macroCard: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    padding: 14,
    borderWidth: 1,
  },
  macroCell: { minWidth: 72, gap: 2 },
  addBtn: {
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
});
