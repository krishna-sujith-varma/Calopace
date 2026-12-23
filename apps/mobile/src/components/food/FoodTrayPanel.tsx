import React, { type ComponentRef, useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import {
  ChevronDown,
  ChevronUp,
  Minus,
  Plus,
  Save,
  Trash2,
  AlertTriangle,
} from 'lucide-react-native';
import {
  checkQuantitySanity,
  getFoodUnitsForRegion,
  type RoundedNutrition,
} from '@calopace/engine';
import type { CookingState } from '@calopace/shared';
import { useTheme } from '../../theme';
import { GlassCard } from '../glass';
import { LOCAL_FOOD_CATALOG, type FoodCatalogItem } from '../../lib/catalog';
import type { UiMealSlot } from '../../lib/syncTypes';

export interface TrayItemEntry {
  key: string;
  food: FoodCatalogItem;
  quantity: number;
  unit: string;
  grams: number;
  oilGrams?: number;
  overrideIngredients?: Record<string, number>;
}

export interface ComputedTrayItem {
  entry: TrayItemEntry;
  nutrition: RoundedNutrition;
  grams: number;
}

interface FoodTrayPanelProps {
  selectedSlot: UiMealSlot;
  items: ComputedTrayItem[];
  totals: RoundedNutrition;
  totalGrams: number;
  hideCalorieMetrics: boolean;
  countryCode?: string | null;
  userCuisines?: string[];
  onUpdateEntry: (
    key: string,
    nextQuantity: number,
    nextUnit: string,
    nextOilGrams?: number,
    nextOverrideIngredients?: Record<string, number>,
  ) => void;
  onSwapFoodVariant: (key: string, nextFood: FoodCatalogItem) => void;
  onRemoveEntry: (key: string) => void;
  onLogTray: () => void;
  onSaveTrayAsMeal?: () => void;
}

function stateBadgeLabel(state?: CookingState): string {
  if (state === 'cooked') return 'Cooked';
  if (state === 'raw') return 'Raw';
  return 'Ready';
}

function findVariantSiblings(food: FoodCatalogItem): FoodCatalogItem[] {
  const vg = food.variantGroupKey;
  const siblings: FoodCatalogItem[] = [];
  const basePrefix = food.name.split('(')[0]?.trim().toLowerCase() ?? '';
  for (const cand of LOCAL_FOOD_CATALOG) {
    if (vg && cand.variantGroupKey === vg) {
      siblings.push(cand);
    } else if (
      basePrefix.length >= 4 &&
      cand.name.toLowerCase().startsWith(basePrefix) &&
      cand.cooking_state !== food.cooking_state
    ) {
      siblings.push(cand);
    }
    if (siblings.length >= 6) break;
  }
  return siblings;
}

export const FoodTrayPanel: React.FC<FoodTrayPanelProps> = ({
  selectedSlot,
  items,
  totals,
  totalGrams,
  hideCalorieMetrics,
  countryCode,
  userCuisines,
  onUpdateEntry,
  onSwapFoodVariant,
  onRemoveEntry,
  onLogTray,
  onSaveTrayAsMeal,
}) => {
  const { colors, radius, typography, reduceMotion } = useTheme();
  const [expandedKey, setExpandedKey] = useState<string | null>(null);
  const [expandedIngredientsKey, setExpandedIngredientsKey] = useState<string | null>(null);
  const [qtyDrafts, setQtyDrafts] = useState<Record<string, string>>({});
  const qtyInputRefs = useRef<Record<string, ComponentRef<typeof TextInput> | null>>({});

  useEffect(() => {
    if (!expandedKey) return;
    const timer = setTimeout(() => {
      try {
        qtyInputRefs.current[expandedKey]?.focus();
      } catch {
        // ignore focus failures in headless test environments
      }
    }, 30);
    return () => clearTimeout(timer);
  }, [expandedKey]);

  if (items.length === 0) return null;

  return (
    <GlassCard
      testID="food-tray-panel"
      style={{ borderColor: colors.primary, borderWidth: 1.5, borderRadius: radius.lg }}
      contentStyle={styles.container}
    >
      <View style={styles.headerRow}>
        <View style={styles.flexOne}>
          <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
            {selectedSlot} Tray ({items.length} {items.length === 1 ? 'item' : 'items'})
          </Text>
          {!hideCalorieMetrics ? (
            <Text style={[typography.bodySm, styles.tabular, { color: colors.primary }]}>
              Total: {totals.calories} kcal • P {totals.protein}g • C {totals.carbs}g • F{' '}
              {totals.fat}g ({Math.round(totalGrams)}g)
            </Text>
          ) : (
            <Text style={[typography.bodySm, { color: colors.outline }]}>
              Tap an item to adjust portion before logging
            </Text>
          )}
        </View>
        {onSaveTrayAsMeal && items.length >= 2 && (
          <TouchableOpacity
            onPress={onSaveTrayAsMeal}
            accessibilityRole="button"
            accessibilityLabel="Save tray as My Meal"
            style={[
              styles.secondaryBtn,
              {
                borderColor: colors.outlineVariant,
                backgroundColor: colors.overlayPill,
                borderRadius: radius.pill,
              },
            ]}
          >
            <Save color={colors.primary} size={14} />
            <Text style={[typography.labelSm, { color: colors.primary }]}>Save Meal</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.itemsList}>
        {items.map(({ entry, nutrition, grams }) => {
          const isOpen = expandedKey === entry.key;
          const displayName = entry.food.displayName ?? entry.food.name;
          const variantSiblings = findVariantSiblings(entry.food);
          const availableUnits = getFoodUnitsForRegion({
            countryCode,
            userCuisines,
            foodCuisines: entry.food.cuisines,
          });
          const sanityWarning = checkQuantitySanity(grams, displayName, entry.unit);
          const draftStr = qtyDrafts[entry.key] ?? String(entry.quantity);

          return (
            <View
              key={entry.key}
              style={[
                styles.itemBox,
                {
                  backgroundColor: colors.surfaceContainer,
                  borderColor: colors.outlineVariant,
                  borderRadius: radius.md,
                },
              ]}
            >
              <View style={styles.itemRowHeader}>
                <TouchableOpacity
                  style={styles.itemMainTouch}
                  onPress={() => {
                    const nextKey = isOpen ? null : entry.key;
                    if (nextKey) {
                      setQtyDrafts((prev) => ({
                        ...prev,
                        [nextKey]: String(entry.quantity),
                      }));
                    }
                    setExpandedKey(nextKey);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Edit ${displayName}`}
                >
                  <View style={styles.titleRow}>
                    <Text
                      style={[
                        typography.bodyMd,
                        { color: colors.textPrimary, fontWeight: '700', flexShrink: 1 },
                      ]}
                      numberOfLines={2}
                    >
                      {displayName}
                    </Text>
                    <View
                      style={[
                        styles.stateChip,
                        { backgroundColor: colors.overlayPill, borderRadius: radius.pill },
                      ]}
                    >
                      <Text style={[typography.labelSm, { color: colors.primary }]}>
                        {stateBadgeLabel(entry.food.cooking_state)}
                      </Text>
                    </View>
                    {isOpen ? (
                      <ChevronUp color={colors.outline} size={16} />
                    ) : (
                      <ChevronDown color={colors.outline} size={16} />
                    )}
                  </View>
                  <Text style={[typography.bodySm, { color: colors.outline }]} numberOfLines={2}>
                    {entry.quantity} {entry.unit} ({Math.round(grams)}g)
                    {entry.food.name !== displayName ? ` • ${entry.food.name}` : ''}
                    {!hideCalorieMetrics
                      ? ` • ${nutrition.calories} kcal (P ${nutrition.protein}g)`
                      : ''}
                  </Text>
                </TouchableOpacity>

                {variantSiblings.length > 1 && (
                  <TouchableOpacity
                    onPress={() => {
                      const currentIdx = variantSiblings.findIndex((s) => s.id === entry.food.id);
                      const nextFood = variantSiblings[(currentIdx + 1) % variantSiblings.length]!;
                      onSwapFoodVariant(entry.key, nextFood);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Switch variant or state for ${displayName}`}
                    style={[
                      styles.swapChip,
                      {
                        borderColor: colors.primary,
                        backgroundColor: colors.overlayPill,
                        borderRadius: radius.pill,
                      },
                    ]}
                  >
                    <Text style={[typography.labelSm, { color: colors.primary }]}>Switch</Text>
                  </TouchableOpacity>
                )}

                <TouchableOpacity
                  onPress={() => onRemoveEntry(entry.key)}
                  accessibilityRole="button"
                  accessibilityLabel={`Remove ${displayName} from tray`}
                  style={styles.removeBtn}
                >
                  <Trash2 color={colors.error} size={16} />
                </TouchableOpacity>
              </View>

              {sanityWarning && (
                <View
                  style={[
                    styles.warningBanner,
                    { backgroundColor: `${colors.warning}22`, borderRadius: radius.sm },
                  ]}
                >
                  <AlertTriangle color={colors.warning} size={15} />
                  <Text style={[typography.labelSm, { color: colors.warning, flex: 1 }]}>
                    {sanityWarning.warning}
                  </Text>
                  {sanityWarning.suggestedGrams !== undefined && (
                    <TouchableOpacity
                      onPress={() => {
                        setQtyDrafts((prev) => ({
                          ...prev,
                          [entry.key]: String(sanityWarning.suggestedGrams),
                        }));
                        onUpdateEntry(
                          entry.key,
                          sanityWarning.suggestedGrams!,
                          'g',
                          entry.oilGrams,
                        );
                      }}
                      style={[
                        styles.fixChip,
                        { backgroundColor: colors.warning, borderRadius: radius.pill },
                      ]}
                    >
                      <Text
                        style={[
                          typography.labelSm,
                          { color: colors.textInverse, fontWeight: '800' },
                        ]}
                      >
                        Use {sanityWarning.suggestedGrams}g
                      </Text>
                    </TouchableOpacity>
                  )}
                </View>
              )}

              {isOpen && (
                <View style={styles.editorPanel}>
                  {variantSiblings.length > 1 && (
                    <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                      <View style={styles.chipsRow}>
                        {variantSiblings.map((sib) => {
                          const active = sib.id === entry.food.id;
                          return (
                            <TouchableOpacity
                              key={sib.id}
                              onPress={() => onSwapFoodVariant(entry.key, sib)}
                              style={[
                                styles.unitChip,
                                {
                                  borderRadius: radius.pill,
                                  borderColor: active ? colors.primary : colors.outlineVariant,
                                  backgroundColor: active ? colors.primary : 'transparent',
                                },
                              ]}
                            >
                              <Text
                                style={[
                                  typography.labelSm,
                                  { color: active ? colors.onPrimary : colors.textPrimary },
                                ]}
                              >
                                {sib.displayName ?? sib.name} ({stateBadgeLabel(sib.cooking_state)})
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </View>
                    </ScrollView>
                  )}

                  <View style={styles.stepperRow}>
                    <TouchableOpacity
                      onPress={() => {
                        const step = entry.unit === 'g' || entry.unit === 'ml' ? 10 : 0.5;
                        const nextQ = Math.max(step === 10 ? 5 : 0.25, entry.quantity - step);
                        setQtyDrafts((prev) => ({ ...prev, [entry.key]: String(nextQ) }));
                        onUpdateEntry(entry.key, nextQ, entry.unit, entry.oilGrams);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Decrease ${displayName} quantity`}
                      style={[
                        styles.stepBtn,
                        { borderColor: colors.outlineVariant, borderRadius: radius.md },
                      ]}
                    >
                      <Minus color={colors.textPrimary} size={16} />
                    </TouchableOpacity>

                    <TextInput
                      ref={(node) => {
                        qtyInputRefs.current[entry.key] = node;
                      }}
                      value={draftStr}
                      onChangeText={(txt) => {
                        setQtyDrafts((prev) => ({ ...prev, [entry.key]: txt }));
                        const parsed = Number.parseFloat(txt);
                        if (Number.isFinite(parsed) && parsed > 0) {
                          onUpdateEntry(entry.key, parsed, entry.unit, entry.oilGrams);
                        }
                      }}
                      autoFocus
                      selectTextOnFocus
                      keyboardType="decimal-pad"
                      accessibilityLabel={`Quantity number for ${displayName}`}
                      style={[
                        styles.qtyInput,
                        {
                          color: colors.textPrimary,
                          borderColor: colors.outlineVariant,
                          borderRadius: radius.md,
                        },
                      ]}
                    />

                    <TouchableOpacity
                      onPress={() => {
                        const step = entry.unit === 'g' || entry.unit === 'ml' ? 10 : 0.5;
                        const nextQ = entry.quantity + step;
                        setQtyDrafts((prev) => ({ ...prev, [entry.key]: String(nextQ) }));
                        onUpdateEntry(entry.key, nextQ, entry.unit, entry.oilGrams);
                      }}
                      accessibilityRole="button"
                      accessibilityLabel={`Increase ${displayName} quantity`}
                      style={[
                        styles.stepBtn,
                        { borderColor: colors.outlineVariant, borderRadius: radius.md },
                      ]}
                    >
                      <Plus color={colors.textPrimary} size={16} />
                    </TouchableOpacity>

                    <Text style={[typography.bodySm, { color: colors.outline }]}>
                      = {Math.round(grams)}g
                    </Text>
                  </View>

                  <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    <View style={styles.chipsRow}>
                      {availableUnits.map((unitOpt) => {
                        const active = entry.unit === unitOpt;
                        return (
                          <TouchableOpacity
                            key={unitOpt}
                            onPress={() => {
                              const nextQty =
                                unitOpt === 'g' || unitOpt === 'ml'
                                  ? Math.max(10, Math.round(grams))
                                  : 1;
                              setQtyDrafts((prev) => ({ ...prev, [entry.key]: String(nextQty) }));
                              onUpdateEntry(entry.key, nextQty, unitOpt, entry.oilGrams);
                            }}
                            accessibilityRole="button"
                            accessibilityLabel={`Unit ${unitOpt} for ${displayName}`}
                            style={[
                              styles.unitChip,
                              {
                                borderRadius: radius.pill,
                                borderColor: active ? colors.primary : colors.outlineVariant,
                                backgroundColor: active ? colors.primary : 'transparent',
                              },
                            ]}
                          >
                            <Text
                              style={[
                                typography.labelSm,
                                { color: active ? colors.onPrimary : colors.textPrimary },
                              ]}
                            >
                              {unitOpt}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>

                  {entry.food.dishTemplate && (
                    <View style={{ gap: 6 }}>
                      <View style={styles.oilRow}>
                        <Text style={[typography.labelSm, { color: colors.outline }]}>
                          Cooking oil/ghee:{' '}
                          {entry.oilGrams ?? entry.food.dishTemplate.assumed_oil_grams}g
                        </Text>
                        <View style={styles.oilBtns}>
                          <TouchableOpacity
                            onPress={() =>
                              onUpdateEntry(
                                entry.key,
                                entry.quantity,
                                entry.unit,
                                Math.max(
                                  0,
                                  (entry.oilGrams ?? entry.food.dishTemplate!.assumed_oil_grams) -
                                    2,
                                ),
                                entry.overrideIngredients,
                              )
                            }
                            style={[styles.miniBtn, { borderColor: colors.outlineVariant }]}
                          >
                            <Text style={[typography.labelSm, { color: colors.textPrimary }]}>
                              -2g
                            </Text>
                          </TouchableOpacity>
                          <TouchableOpacity
                            onPress={() =>
                              onUpdateEntry(
                                entry.key,
                                entry.quantity,
                                entry.unit,
                                (entry.oilGrams ?? entry.food.dishTemplate!.assumed_oil_grams) + 2,
                                entry.overrideIngredients,
                              )
                            }
                            style={[styles.miniBtn, { borderColor: colors.outlineVariant }]}
                          >
                            <Text style={[typography.labelSm, { color: colors.textPrimary }]}>
                              +2g
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                      <TouchableOpacity
                        onPress={() =>
                          setExpandedIngredientsKey((prev) =>
                            prev === entry.key ? null : entry.key,
                          )
                        }
                        accessibilityRole="button"
                        accessibilityLabel={`Edit ingredients for ${entry.food.displayName ?? entry.food.name}`}
                      >
                        <Text style={[typography.labelSm, { color: colors.primary }]}>
                          {expandedIngredientsKey === entry.key
                            ? `Hide ingredients (${entry.food.dishTemplate.ingredients.length})`
                            : `View & edit ingredients (${entry.food.dishTemplate.ingredients.length})`}
                        </Text>
                      </TouchableOpacity>
                      {expandedIngredientsKey === entry.key && (
                        <View style={{ gap: 4 }}>
                          {entry.food.dishTemplate.ingredients.map((ing) => {
                            const currentGrams =
                              entry.overrideIngredients?.[ing.name] ??
                              (ing.isOil && entry.oilGrams !== undefined
                                ? entry.oilGrams
                                : ing.grams);
                            const updateIngredientGrams = (nextVal: number) => {
                              const clamped = Math.max(0, Math.round(nextVal));
                              const nextOverrides = {
                                ...(entry.overrideIngredients ?? {}),
                                [ing.name]: clamped,
                              };
                              onUpdateEntry(
                                entry.key,
                                entry.quantity,
                                entry.unit,
                                ing.isOil ? clamped : entry.oilGrams,
                                nextOverrides,
                              );
                            };
                            return (
                              <View key={`${ing.foodId}_${ing.name}`} style={styles.oilRow}>
                                <Text
                                  style={[
                                    typography.labelSm,
                                    { color: colors.textSecondary, flex: 1 },
                                  ]}
                                  numberOfLines={1}
                                >
                                  {ing.name} ({currentGrams}g)
                                </Text>
                                <View style={styles.oilBtns}>
                                  <TouchableOpacity
                                    onPress={() => updateIngredientGrams(currentGrams - 5)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Decrease ${ing.name} grams`}
                                    style={[styles.miniBtn, { borderColor: colors.outlineVariant }]}
                                  >
                                    <Text
                                      style={[typography.labelSm, { color: colors.textPrimary }]}
                                    >
                                      -5g
                                    </Text>
                                  </TouchableOpacity>
                                  <TouchableOpacity
                                    onPress={() => updateIngredientGrams(currentGrams + 5)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Increase ${ing.name} grams`}
                                    style={[styles.miniBtn, { borderColor: colors.outlineVariant }]}
                                  >
                                    <Text
                                      style={[typography.labelSm, { color: colors.textPrimary }]}
                                    >
                                      +5g
                                    </Text>
                                  </TouchableOpacity>
                                </View>
                              </View>
                            );
                          })}
                        </View>
                      )}
                    </View>
                  )}
                </View>
              )}
            </View>
          );
        })}
      </View>

      <TouchableOpacity
        onPress={() => {
          if (!reduceMotion)
            void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
          onLogTray();
        }}
        accessibilityRole="button"
        accessibilityLabel={`Log ${selectedSlot}`}
        style={[
          styles.primaryLogBtn,
          { backgroundColor: colors.primary, borderRadius: radius.pill },
        ]}
      >
        <Text style={[typography.titleMd, { color: colors.onPrimary, fontWeight: '800' }]}>
          Log {selectedSlot}
        </Text>
      </TouchableOpacity>
    </GlassCard>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 14,
    gap: 10,
  },
  headerRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  flexOne: { flex: 1, minWidth: 180 },
  tabular: { fontVariant: ['tabular-nums'] },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    minHeight: 40,
    paddingHorizontal: 10,
  },
  itemsList: {
    gap: 8,
  },
  itemBox: {
    borderWidth: 1,
    padding: 10,
    gap: 8,
  },
  itemRowHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  itemMainTouch: {
    flex: 1,
    minWidth: 160,
    minHeight: 48,
    justifyContent: 'center',
  },
  titleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
  },
  stateChip: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  swapChip: {
    minHeight: 48,
    justifyContent: 'center',
    paddingHorizontal: 10,
    borderWidth: 1,
  },
  removeBtn: {
    width: 48,
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  warningBanner: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 6,
    padding: 8,
  },
  fixChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editorPanel: {
    gap: 8,
    paddingTop: 4,
  },
  stepperRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 8,
  },
  stepBtn: {
    width: 48,
    minHeight: 48,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyInput: {
    minWidth: 72,
    minHeight: 48,
    borderWidth: 1,
    textAlign: 'center',
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 16,
    fontWeight: '700',
  },
  chipsRow: {
    flexDirection: 'row',
    gap: 6,
    paddingVertical: 2,
  },
  unitChip: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  oilRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  oilBtns: {
    flexDirection: 'row',
    gap: 6,
  },
  miniBtn: {
    borderWidth: 1,
    borderRadius: 12,
    minHeight: 36,
    paddingHorizontal: 10,
    justifyContent: 'center',
  },
  primaryLogBtn: {
    minHeight: 48,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
});
