import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Search, QrCode, Camera, Plus } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../src/theme';
import { GlassCard, GlassSurface } from '../../src/components/glass';
import { Screen } from '../../src/components/ui/Screen';
import { SegmentedControl } from '../../src/components/ui/Sheet';
import { useTodayStore } from '../../src/stores/todayStore';
import { useAuthStore } from '../../src/stores/authStore';
import {
  searchFoods,
  scaleFoodNutrition,
  LOCAL_FOOD_CATALOG,
  type FoodCatalogItem,
} from '../../src/lib/catalog';

type FoodTab = 'log' | 'scan' | 'plan';

export default function FoodScreen() {
  const { colors, radius, spacing, typography, reduceMotion } = useTheme();
  const [activeTab, setActiveTab] = useState<FoodTab>('log');
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<FoodCatalogItem[]>(LOCAL_FOOD_CATALOG.slice(0, 6));

  const {
    caloriesLogged,
    calorieTarget,
    proteinLogged,
    proteinTarget,
    carbsLogged,
    carbsTarget,
    fatLogged,
    fatTarget,
    fiberLogged,
    fiberTarget,
    loggedFoods,
    addFoodLog,
  } = useTodayStore();
  const { sensitiveMode, allowsCalorieTargets, consents } = useAuthStore();
  const hideCalorieMetrics = sensitiveMode || !allowsCalorieTargets;

  useEffect(() => {
    let active = true;
    void searchFoods(searchQuery).then((items) => {
      if (active) setResults(items.slice(0, 8));
    });
    return () => {
      active = false;
    };
  }, [searchQuery]);

  const handleTabChange = (tab: FoodTab) => {
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveTab(tab);
  };

  const handleQuickLogFood = (food: FoodCatalogItem, servingName: string, grams: number) => {
    if (!consents.health_data) return;
    const scaled = scaleFoodNutrition(food, grams);
    if (!reduceMotion) void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    addFoodLog({
      name: food.name,
      serving: `${servingName} (${grams}g)`,
      mealSlot: 'Lunch',
      calories: scaled.calories,
      protein: scaled.protein,
      carbs: scaled.carbs,
      fat: scaled.fat,
      fiber: scaled.fiber,
      method: food.source === 'indb' ? 'Household measure' : 'Manual log',
    });
  };

  const handleLogHouseholdQuick = (label: string, queryHint: string) => {
    if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setSearchQuery(queryHint);
    const match = LOCAL_FOOD_CATALOG.find((f) =>
      f.name.toLowerCase().includes(queryHint.toLowerCase()),
    );
    if (match) {
      const serving = match.servings[0] ?? { name: label, grams: 100 };
      handleQuickLogFood(match, serving.name, serving.grams);
    }
  };

  const proteinPct = Math.min(Math.round((proteinLogged / (proteinTarget || 1)) * 100), 100);
  const carbsPct = Math.min(Math.round((carbsLogged / (carbsTarget || 1)) * 100), 100);
  const fatPct = Math.min(Math.round((fatLogged / (fatTarget || 1)) * 100), 100);
  const fiberPct = Math.min(Math.round((fiberLogged / (fiberTarget || 1)) * 100), 100);
  const goalPct = Math.min(Math.round((caloriesLogged / (calorieTarget || 1)) * 100), 100);

  return (
    <Screen>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>Nutritional Info</Text>
        <Text style={[typography.labelMd, styles.tabular, { color: colors.textSecondary }]}>
          {hideCalorieMetrics
            ? 'Nourishing meals logged today'
            : `${caloriesLogged.toLocaleString()} / ${(calorieTarget ?? 0).toLocaleString()} kcal today`}
        </Text>
      </View>

      {/* Segmented Pill Tabs */}
      <SegmentedControl<FoodTab>
        value={activeTab}
        onChange={handleTabChange}
        options={[
          { label: 'Log', value: 'log' },
          { label: 'Photo Scan', value: 'scan' },
          { label: '7-Day Plan', value: 'plan' },
        ]}
      />

      {/* 4-Column Tiles (completely hidden when Sensitive Mode or Blocked) */}
      {!hideCalorieMetrics && (
        <View style={styles.tiles4Col}>
          {[
            { label: 'Carbs', val: `${Math.round(carbsLogged)}g`, color: colors.macroCarbs },
            { label: 'Fat', val: `${Math.round(fatLogged)}g`, color: colors.macroFat },
            { label: 'Protein', val: `${Math.round(proteinLogged)}g`, color: colors.macroProtein },
            { label: 'Kcal', val: caloriesLogged.toLocaleString(), color: colors.textPrimary },
          ].map((tile) => (
            <GlassSurface
              key={tile.label}
              tier="translucent"
              radius={radius.xl}
              style={styles.statTile}
            >
              <Text style={[typography.labelSm, { color: colors.outline, marginBottom: 4 }]}>
                {tile.label}
              </Text>
              <Text style={[typography.titleMd, styles.tabular, { color: tile.color }]}>
                {tile.val}
              </Text>
            </GlassSurface>
          ))}
        </View>
      )}

      {/* TAB 1: LOG */}
      {activeTab === 'log' && (
        <View style={{ gap: spacing.md }}>
          {!hideCalorieMetrics && (
            <GlassCard tier="translucent" title="Daily Breakdown" badge={`${goalPct}% of goal`}>
              <View style={{ gap: 12 }}>
                {[
                  {
                    label: 'Protein',
                    text: `${Math.round(proteinLogged)} / ${proteinTarget ?? 0}g`,
                    pct: proteinPct,
                    color: colors.macroProtein,
                  },
                  {
                    label: 'Carbs',
                    text: `${Math.round(carbsLogged)} / ${carbsTarget ?? 0}g`,
                    pct: carbsPct,
                    color: colors.macroCarbs,
                  },
                  {
                    label: 'Fat',
                    text: `${Math.round(fatLogged)} / ${fatTarget ?? 0}g`,
                    pct: fatPct,
                    color: colors.macroFat,
                  },
                  {
                    label: 'Fiber & Hidden Oil',
                    text: `${Math.round(fiberLogged)} / ${fiberTarget}g • 1 tbsp ghee`,
                    pct: fiberPct,
                    color: colors.primaryContainer,
                  },
                ].map((bar) => (
                  <View key={bar.label} style={{ gap: 5 }}>
                    <View style={styles.barLabelRow}>
                      <Text style={[typography.labelMd, { color: colors.textPrimary }]}>
                        {bar.label}
                      </Text>
                      <Text
                        style={[
                          typography.labelMd,
                          styles.tabular,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {bar.text}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.barTrack,
                        { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill },
                      ]}
                    >
                      <View
                        style={[
                          styles.barFill,
                          {
                            width: `${bar.pct}%`,
                            backgroundColor: bar.color,
                            borderRadius: radius.pill,
                          },
                        ]}
                      />
                    </View>
                  </View>
                ))}
              </View>
            </GlassCard>
          )}

          {/* Search Bar */}
          <View style={styles.searchRow}>
            <GlassSurface
              tier="translucent"
              radius={radius.pill}
              style={{ flex: 1 }}
              contentStyle={styles.searchInner}
            >
              <Search color={colors.outline} size={18} />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search USDA or Indian INDB food..."
                placeholderTextColor={colors.outline}
                style={[typography.bodyMd, { flex: 1, color: colors.textPrimary }]}
              />
            </GlassSurface>

            <TouchableOpacity
              style={[
                styles.barcodeButton,
                {
                  backgroundColor: colors.overlayPill,
                  borderColor: colors.glassBorderHighlight,
                  borderRadius: radius.pill,
                },
              ]}
              activeOpacity={0.8}
              onPress={() => {
                if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              }}
              accessibilityRole="button"
              accessibilityLabel="Scan barcode"
            >
              <QrCode color={colors.primary} size={20} />
            </TouchableOpacity>
          </View>

          <Text style={[typography.labelMd, { color: colors.textSecondary }]}>
            Indian Household Measures (1-Tap Log)
          </Text>
          <View style={styles.chipsWrap}>
            {[
              { label: '1 Katori Dal (150g)', hint: 'Toor Dal', active: true },
              { label: '1 Phulka (35g)', hint: 'Phulka', active: false },
              { label: '100g Paneer', hint: 'Paneer', active: false },
            ].map((chip) => (
              <TouchableOpacity
                key={chip.label}
                style={[
                  styles.chipBtn,
                  {
                    borderRadius: radius.pill,
                    backgroundColor: chip.active ? colors.glassCapsule : colors.surfaceContainer,
                    borderColor: chip.active ? colors.glassBorderHighlight : colors.glassBorder,
                  },
                ]}
                onPress={() => handleLogHouseholdQuick(chip.label, chip.hint)}
              >
                <Text style={[typography.labelMd, { color: colors.textPrimary }]}>
                  {chip.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[typography.titleMd, { color: colors.textPrimary, marginTop: 4 }]}>
            {searchQuery ? 'Verified Database Matches' : 'Verified Quick Add (INDB & USDA)'}
          </Text>
          {results.slice(0, 4).map((food) => {
            const primaryServing = food.servings?.[0] ?? {
              name: '100g serving',
              grams: food.serving_size || 100,
            };
            const scaled = scaleFoodNutrition(food, primaryServing.grams);
            return (
              <GlassSurface
                key={food.id}
                tier="translucent"
                radius={radius.xl}
                contentStyle={styles.foodRowContent}
              >
                <View style={styles.foodInfo}>
                  <View style={styles.foodTitleRow}>
                    <Text
                      style={[typography.titleMd, { color: colors.textPrimary, flexShrink: 1 }]}
                      numberOfLines={1}
                    >
                      {food.name}
                    </Text>
                    <View
                      style={[
                        styles.sourceTag,
                        { backgroundColor: colors.overlayPill, borderRadius: radius.xs },
                      ]}
                    >
                      <Text style={[typography.labelSm, { color: colors.primary }]}>
                        {food.source.toUpperCase()}
                      </Text>
                    </View>
                  </View>
                  <Text style={[typography.labelSm, styles.tabular, { color: colors.outline }]}>
                    {primaryServing.name} ({primaryServing.grams}g)
                    {!hideCalorieMetrics
                      ? ` • P ${scaled.protein}g • C ${scaled.carbs}g • F ${scaled.fat}g`
                      : ''}
                  </Text>
                </View>
                <TouchableOpacity
                  style={[
                    styles.quickAddBtn,
                    { backgroundColor: colors.primary, borderRadius: radius.pill },
                  ]}
                  onPress={() =>
                    handleQuickLogFood(food, primaryServing.name, primaryServing.grams)
                  }
                >
                  <Plus color={colors.onPrimary} size={14} />
                  <Text
                    style={[
                      typography.labelSm,
                      styles.tabular,
                      { color: colors.onPrimary, fontWeight: '800' },
                    ]}
                  >
                    {hideCalorieMetrics ? 'Log' : `${scaled.calories}`}
                  </Text>
                </TouchableOpacity>
              </GlassSurface>
            );
          })}

          <Text style={[typography.titleMd, { color: colors.textPrimary, marginTop: 4 }]}>
            Today's Meals ({loggedFoods.length})
          </Text>
          {!consents.health_data && (
            <GlassSurface tier="translucent" radius={radius.xl}>
              <Text style={[typography.bodySm, { color: colors.error }]}>
                Health Data consent is withdrawn. Re-enable it in Me → Privacy Consents to log
                meals.
              </Text>
            </GlassSurface>
          )}
          {loggedFoods.length === 0 ? (
            <GlassSurface tier="translucent" radius={radius.xl}>
              <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                No meals logged yet today
              </Text>
              <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 4 }]}>
                Search above or tap Quick Add to record your meals.
              </Text>
            </GlassSurface>
          ) : (
            loggedFoods.map((food) => (
              <GlassSurface
                key={food.id}
                tier="translucent"
                radius={radius.xl}
                contentStyle={styles.foodRowContent}
              >
                <View style={styles.foodInfo}>
                  <Text style={[typography.titleMd, { color: colors.textPrimary }]}>
                    {food.name}
                  </Text>
                  <Text style={[typography.labelSm, styles.tabular, { color: colors.outline }]}>
                    {food.mealSlot} • {food.serving}
                    {!hideCalorieMetrics ? ` • P ${food.protein}g • C ${food.carbs}g` : ''}
                  </Text>
                </View>
                {!hideCalorieMetrics && (
                  <Text style={[typography.titleMd, styles.tabular, { color: colors.primary }]}>
                    {food.calories} kcal
                  </Text>
                )}
              </GlassSurface>
            ))
          )}
        </View>
      )}

      {/* TAB 2: PHOTO SCAN */}
      {activeTab === 'scan' && (
        <View style={{ gap: spacing.md }}>
          {!consents.ai_processing ? (
            <GlassCard tier="blur" title="AI Photo Scan Disabled" badge="Consent Off">
              <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
                AI Processing consent is currently withdrawn. Enable it in Me → Privacy Consents to
                use AI meal recognition.
              </Text>
            </GlassCard>
          ) : (
            <GlassCard tier="blur" title="AI Meal Photo Scan" badge="Ready">
              <View
                style={[
                  styles.cameraViewport,
                  {
                    backgroundColor: colors.surfaceHigh,
                    borderColor: colors.glassBorderHighlight,
                    borderRadius: radius.lg,
                  },
                ]}
              >
                <Camera color={colors.primary} size={36} />
                <Text
                  style={[typography.bodyMd, { color: colors.textSecondary, textAlign: 'center' }]}
                >
                  Live camera upload and `/v1/scan` recognition will connect once the AI Worker is
                  deployed.
                </Text>
              </View>
            </GlassCard>
          )}

          <View
            style={[
              styles.privacyBanner,
              {
                backgroundColor: colors.glassTranslucent,
                borderColor: colors.glassBorder,
                borderRadius: radius.lg,
              },
            ]}
          >
            <Text style={[typography.bodySm, { color: colors.outline, textAlign: 'center' }]}>
              Zero meal photos stored or sent for model training. Anonymous nutrition estimates
              only.
            </Text>
          </View>
        </View>
      )}

      {/* TAB 3: 7-DAY PLAN */}
      {activeTab === 'plan' && (
        <View style={{ gap: spacing.md }}>
          <GlassCard tier="translucent" title="7-Day Meal Plan" badge="Coming in Batch 4">
            <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>
              Personalized 7-day Indian & global meal plans matching your allergens, diet
              preference, and macro targets will be generated here in Batch 4.
            </Text>
          </GlassCard>
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { gap: 2 },
  tiles4Col: { flexDirection: 'row', gap: 8 },
  statTile: { flex: 1, alignItems: 'center' },
  barLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  barTrack: { height: 8, overflow: 'hidden' },
  barFill: { height: '100%' },
  searchRow: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  searchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  barcodeButton: {
    width: 44,
    height: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chipBtn: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  foodRowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
  },
  foodInfo: { flex: 1, gap: 3 },
  foodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  sourceTag: { paddingHorizontal: 6, paddingVertical: 2 },
  quickAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  cameraViewport: {
    height: 190,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 12,
  },
  boundingOverlay: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  boundBox: { borderWidth: 1, paddingHorizontal: 8, paddingVertical: 4 },
  scanSnapBtn: {
    height: 46,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  privacyBanner: { padding: 12, borderWidth: 1 },
  dietitianNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderWidth: 1,
  },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
  },
  planLogBtn: { paddingHorizontal: 14, paddingVertical: 8, borderWidth: 1 },
  tabular: { fontVariant: ['tabular-nums'] },
});
