import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, QrCode, Camera, AlertCircle, Plus, Check } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography } from '../../src/theme/tokens';
import { GlassCard, GlassSurface } from '../../src/components/glass';
import { SapphireBackdrop } from '../../src/components/ui/SapphireBackdrop';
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
  const [activeTab, setActiveTab] = useState<FoodTab>('log');
  const [searchQuery, setSearchQuery] = useState('');
  const [results, setResults] = useState<FoodCatalogItem[]>(LOCAL_FOOD_CATALOG.slice(0, 6));
  const [thaliLogged, setThaliLogged] = useState(false);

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
  const { sensitiveMode } = useAuthStore();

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
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveTab(tab);
  };

  const handleQuickLogFood = (food: FoodCatalogItem, servingName: string, grams: number) => {
    const scaled = scaleFoodNutrition(food, grams);
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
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
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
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
    <SafeAreaView style={styles.safeArea}>
      <SapphireBackdrop />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Nutritional Info</Text>
          <Text style={styles.subtitle}>
            {sensitiveMode
              ? 'Balanced meals logged today'
              : `${caloriesLogged.toLocaleString()} / ${calorieTarget.toLocaleString()} kcal today`}
          </Text>
        </View>

        {/* Segmented Sapphire Glass Pill Tabs */}
        <View style={styles.tabBar}>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'log' && styles.tabButtonActive]}
            onPress={() => handleTabChange('log')}
          >
            <Text style={[styles.tabText, activeTab === 'log' && styles.tabTextActive]}>Log</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'scan' && styles.tabButtonActive]}
            onPress={() => handleTabChange('scan')}
          >
            <Text style={[styles.tabText, activeTab === 'scan' && styles.tabTextActive]}>
              Photo Scan
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tabButton, activeTab === 'plan' && styles.tabButtonActive]}
            onPress={() => handleTabChange('plan')}
          >
            <Text style={[styles.tabText, activeTab === 'plan' && styles.tabTextActive]}>
              7-Day Plan
            </Text>
          </TouchableOpacity>
        </View>

        {/* 4-Column Macro & Calorie Glass Tiles */}
        {!sensitiveMode && (
          <View style={styles.tiles4Col}>
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.statTile}>
              <Text style={styles.statTileLabel}>Carbs</Text>
              <Text style={[styles.statTileVal, { color: colors.dark.sapphireIce }]}>
                {Math.round(carbsLogged)}g
              </Text>
            </GlassSurface>
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.statTile}>
              <Text style={styles.statTileLabel}>Fat</Text>
              <Text style={[styles.statTileVal, { color: colors.dark.sapphireIce }]}>
                {Math.round(fatLogged)}g
              </Text>
            </GlassSurface>
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.statTile}>
              <Text style={styles.statTileLabel}>Protein</Text>
              <Text style={[styles.statTileVal, { color: colors.dark.macroProtein }]}>
                {Math.round(proteinLogged)}g
              </Text>
            </GlassSurface>
            <GlassSurface tier="translucent" radius={radius.xl} style={styles.statTile}>
              <Text style={styles.statTileLabel}>Kcal</Text>
              <Text style={styles.statTileVal}>{caloriesLogged.toLocaleString()}</Text>
            </GlassSurface>
          </View>
        )}

        {/* TAB 1: LOG */}
        {activeTab === 'log' && (
          <View style={styles.tabContent}>
            {/* Unified Daily Breakdown Card */}
            {!sensitiveMode && (
              <GlassCard tier="translucent" title="Daily Breakdown" badge={`${goalPct}% of goal`}>
                <View style={styles.barsList}>
                  <View style={styles.barBlock}>
                    <View style={styles.barLabelRow}>
                      <Text style={styles.barLabel}>Protein</Text>
                      <Text style={styles.barVal}>
                        {Math.round(proteinLogged)} / {proteinTarget}g
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${proteinPct}%`, backgroundColor: colors.dark.macroProtein },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.barBlock}>
                    <View style={styles.barLabelRow}>
                      <Text style={styles.barLabel}>Carbs</Text>
                      <Text style={styles.barVal}>
                        {Math.round(carbsLogged)} / {carbsTarget}g
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${carbsPct}%`, backgroundColor: colors.dark.macroCarbs },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.barBlock}>
                    <View style={styles.barLabelRow}>
                      <Text style={styles.barLabel}>Fat</Text>
                      <Text style={styles.barVal}>
                        {Math.round(fatLogged)} / {fatTarget}g
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${fatPct}%`, backgroundColor: colors.dark.macroFat },
                        ]}
                      />
                    </View>
                  </View>

                  <View style={styles.barBlock}>
                    <View style={styles.barLabelRow}>
                      <Text style={styles.barLabel}>Fiber & Hidden Oil</Text>
                      <Text style={styles.barVal}>
                        {Math.round(fiberLogged)} / {fiberTarget}g • 1 tbsp ghee
                      </Text>
                    </View>
                    <View style={styles.barTrack}>
                      <View
                        style={[
                          styles.barFill,
                          { width: `${fiberPct}%`, backgroundColor: colors.dark.sapphireElectric },
                        ]}
                      />
                    </View>
                  </View>
                </View>
              </GlassCard>
            )}

            {/* Search Bar + Barcode */}
            <View style={styles.searchRow}>
              <GlassSurface
                tier="translucent"
                radius={radius.pill}
                style={styles.searchBar}
                contentStyle={styles.searchInner}
              >
                <Search color={colors.dark.outline} size={18} />
                <TextInput
                  value={searchQuery}
                  onChangeText={setSearchQuery}
                  placeholder="Search USDA or Indian INDB food..."
                  placeholderTextColor={colors.dark.outline}
                  style={styles.searchInput}
                />
              </GlassSurface>

              <TouchableOpacity
                style={styles.barcodeButton}
                activeOpacity={0.8}
                onPress={() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
              >
                <QrCode color={colors.dark.sapphireIce} size={20} />
              </TouchableOpacity>
            </View>

            {/* Indian Household Measures */}
            <Text style={styles.sectionLabel}>Indian Household Measures (1-Tap Log)</Text>
            <View style={styles.chipsWrap}>
              <TouchableOpacity
                style={styles.capsuleChip}
                onPress={() => handleLogHouseholdQuick('1 Standard Katori', 'Toor Dal')}
              >
                <Text style={styles.capsuleChipText}>1 Katori Dal (150g)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.glassChip}
                onPress={() => handleLogHouseholdQuick('1 Phulka', 'Phulka')}
              >
                <Text style={styles.glassChipText}>1 Phulka (35g)</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.glassChip}
                onPress={() => handleLogHouseholdQuick('100g Paneer', 'Paneer')}
              >
                <Text style={styles.glassChipText}>100g Paneer</Text>
              </TouchableOpacity>
            </View>

            {/* Search Results from Verified INDB + USDA Catalog */}
            <Text style={styles.sectionHeader}>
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
                      <Text style={styles.foodName} numberOfLines={1}>
                        {food.name}
                      </Text>
                      <Text style={styles.sourceTag}>{food.source.toUpperCase()}</Text>
                    </View>
                    <Text style={styles.foodServing}>
                      {primaryServing.name} ({primaryServing.grams}g)
                      {!sensitiveMode
                        ? ` • P ${scaled.protein}g • C ${scaled.carbs}g • F ${scaled.fat}g`
                        : ''}
                    </Text>
                  </View>
                  <TouchableOpacity
                    style={styles.quickAddBtn}
                    onPress={() =>
                      handleQuickLogFood(food, primaryServing.name, primaryServing.grams)
                    }
                  >
                    <Plus color={colors.dark.sapphireDeep} size={14} />
                    <Text style={styles.quickAddText}>
                      {sensitiveMode ? 'Log' : `${scaled.calories}`}
                    </Text>
                  </TouchableOpacity>
                </GlassSurface>
              );
            })}

            {/* Today's Logged Meals */}
            <Text style={styles.sectionHeader}>Today's Meals ({loggedFoods.length})</Text>
            {loggedFoods.map((food) => (
              <GlassSurface
                key={food.id}
                tier="translucent"
                radius={radius.xl}
                contentStyle={styles.foodRowContent}
              >
                <View style={styles.foodInfo}>
                  <Text style={styles.foodName}>{food.name}</Text>
                  <Text style={styles.foodServing}>
                    {food.mealSlot} • {food.serving}
                    {!sensitiveMode ? ` • P ${food.protein}g • C ${food.carbs}g` : ''}
                  </Text>
                </View>
                {!sensitiveMode && (
                  <Text style={styles.foodCaloriesText}>{food.calories} kcal</Text>
                )}
              </GlassSurface>
            ))}
          </View>
        )}

        {/* TAB 2: PHOTO SCAN */}
        {activeTab === 'scan' && (
          <View style={styles.tabContent}>
            <GlassCard tier="blur" title="AI Thali Recognition" badge="94% match">
              <View style={styles.cameraViewport}>
                <Camera color={colors.dark.sapphireIce} size={36} />
                <Text style={styles.cameraHint}>
                  Detected: Dal Tadka, 2 Phulkas, Raita, 1 tsp Ghee
                </Text>

                <View style={styles.boundingOverlay}>
                  <View style={styles.boundBox}>
                    <Text style={styles.boundLabel}>Toor Dal (150g • 180 kcal)</Text>
                  </View>
                  <View style={styles.boundBox}>
                    <Text style={styles.boundLabel}>2 Phulkas (70g • 210 kcal)</Text>
                  </View>
                </View>
              </View>

              <TouchableOpacity
                style={[styles.scanSnapBtn, thaliLogged && styles.scanSnapBtnDone]}
                activeOpacity={0.85}
                onPress={() => {
                  if (thaliLogged) return;
                  void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  addFoodLog({
                    name: 'Scanned Indian Thali (Dal + 2 Phulkas + Raita + Ghee)',
                    serving: '1 full plate',
                    mealSlot: 'Dinner',
                    calories: 495,
                    protein: 19,
                    carbs: 72,
                    fat: 14,
                    fiber: 8,
                    method: 'Photo scan verified',
                  });
                  setThaliLogged(true);
                }}
              >
                {thaliLogged ? (
                  <>
                    <Check color={colors.dark.sapphireDeep} size={16} />
                    <Text style={styles.scanSnapText}>Logged Scanned Thali</Text>
                  </>
                ) : (
                  <Text style={styles.scanSnapText}>Verify Hidden Ghee & Log Meal</Text>
                )}
              </TouchableOpacity>
            </GlassCard>

            <View style={styles.privacyBanner}>
              <Text style={styles.privacyBannerText}>
                Zero meal photos stored or sent for model training. Anonymous nutrition estimates
                only.
              </Text>
            </View>
          </View>
        )}

        {/* TAB 3: 7-DAY PLAN */}
        {activeTab === 'plan' && (
          <View style={styles.tabContent}>
            <View style={styles.dietitianNotice}>
              <AlertCircle color={colors.dark.sapphireIce} size={16} />
              <Text style={styles.dietitianText}>
                High-Protein Veg Thali Plan • {calorieTarget.toLocaleString()} kcal/day •{' '}
                {proteinTarget}g protein target
              </Text>
            </View>

            {[
              {
                slot: 'Breakfast' as const,
                menu: 'Paneer Scramble & 2 Whole Wheat Toasts',
                kcal: 480,
                p: 32,
                c: 44,
                f: 18,
              },
              {
                slot: 'Lunch' as const,
                menu: 'Toor Dal Tadka, 2 Phulkas & Curd',
                kcal: 590,
                p: 28,
                c: 78,
                f: 16,
              },
              {
                slot: 'Snack' as const,
                menu: 'Roasted Makhana & Whey Shake',
                kcal: 290,
                p: 28,
                c: 26,
                f: 6,
              },
              {
                slot: 'Dinner' as const,
                menu: 'Grilled Paneer Tikka & Moong Dal',
                kcal: 540,
                p: 38,
                c: 42,
                f: 19,
              },
            ].map((meal, i) => (
              <GlassSurface
                key={i}
                tier="translucent"
                radius={radius.xl}
                contentStyle={styles.planRow}
              >
                <View style={styles.planMeta}>
                  <Text style={styles.planSlot}>{meal.slot}</Text>
                  <Text style={styles.planMenu}>{meal.menu}</Text>
                  {!sensitiveMode && (
                    <Text style={styles.planKcal}>
                      {meal.kcal} kcal • {meal.p}g P
                    </Text>
                  )}
                </View>
                <TouchableOpacity
                  style={styles.planLogBtn}
                  onPress={() => {
                    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    addFoodLog({
                      name: meal.menu,
                      serving: '1 planned meal',
                      mealSlot: meal.slot,
                      calories: meal.kcal,
                      protein: meal.p,
                      carbs: meal.c,
                      fat: meal.f,
                      method: 'Manual log',
                    });
                  }}
                >
                  <Text style={styles.planLogBtnText}>Log</Text>
                </TouchableOpacity>
              </GlassSurface>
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
  header: { gap: 2 },
  title: { ...typography.headlineMd, color: colors.dark.textPrimary },
  subtitle: {
    ...typography.labelMd,
    color: colors.dark.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: 'rgba(20, 26, 41, 0.72)',
    borderRadius: radius.pill,
    padding: 4,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    gap: 4,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  tabButtonActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.35)',
  },
  tabText: { ...typography.labelMd, color: colors.dark.textSecondary },
  tabTextActive: { color: colors.dark.textPrimary, fontWeight: '700' },
  tiles4Col: { flexDirection: 'row', gap: 8 },
  statTile: { flex: 1, alignItems: 'center' },
  statTileLabel: { ...typography.labelSm, color: colors.dark.outline, marginBottom: 4 },
  statTileVal: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
    fontVariant: ['tabular-nums'],
  },
  tabContent: { gap: spacing.md },
  barsList: { gap: 12 },
  barBlock: { gap: 5 },
  barLabelRow: { flexDirection: 'row', justifyContent: 'space-between' },
  barLabel: { ...typography.labelMd, color: colors.dark.textPrimary },
  barVal: {
    ...typography.labelMd,
    color: colors.dark.textSecondary,
    fontVariant: ['tabular-nums'],
  },
  barTrack: {
    height: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceHigh,
    overflow: 'hidden',
  },
  barFill: { height: '100%', borderRadius: radius.pill },
  searchRow: { flexDirection: 'row', gap: spacing.sm, alignItems: 'center' },
  searchBar: { flex: 1 },
  searchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  searchInput: {
    flex: 1,
    color: colors.dark.textPrimary,
    ...typography.bodyMd,
  },
  barcodeButton: {
    width: 44,
    height: 44,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(25, 81, 252, 0.25)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabel: { ...typography.labelMd, color: colors.dark.textSecondary },
  chipsWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  capsuleChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.35)',
  },
  capsuleChipText: { ...typography.labelMd, color: colors.dark.textPrimary, fontWeight: '600' },
  glassChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.surfaceContainer,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.14)',
  },
  glassChipText: { ...typography.labelMd, color: colors.dark.textPrimary },
  sectionHeader: { ...typography.titleMd, color: colors.dark.textPrimary, marginTop: 4 },
  foodRowContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
  },
  foodInfo: { flex: 1, gap: 3 },
  foodTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  foodName: { ...typography.titleMd, color: colors.dark.textPrimary, flexShrink: 1 },
  sourceTag: {
    fontSize: 10,
    fontWeight: '700',
    color: colors.dark.sapphireIce,
    backgroundColor: 'rgba(25, 81, 252, 0.28)',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 6,
  },
  foodServing: {
    ...typography.labelSm,
    color: colors.dark.outline,
    fontVariant: ['tabular-nums'],
  },
  foodCaloriesText: {
    ...typography.titleMd,
    color: colors.dark.sapphireIce,
    fontVariant: ['tabular-nums'],
  },
  quickAddBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: colors.dark.sapphireIce,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: radius.pill,
  },
  quickAddText: {
    ...typography.labelSm,
    color: colors.dark.sapphireDeep,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  cameraViewport: {
    height: 190,
    borderRadius: radius.lg,
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.25)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    marginBottom: 12,
  },
  cameraHint: { ...typography.bodyMd, color: colors.dark.textSecondary, textAlign: 'center' },
  boundingOverlay: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center' },
  boundBox: {
    borderWidth: 1,
    borderColor: colors.dark.sapphireIce,
    backgroundColor: 'rgba(25, 81, 252, 0.25)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  boundLabel: { ...typography.labelSm, color: colors.dark.sapphireIce },
  scanSnapBtn: {
    height: 46,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.sapphireIce,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  scanSnapBtnDone: { backgroundColor: colors.dark.success },
  scanSnapText: {
    ...typography.labelLg,
    color: colors.dark.sapphireDeep,
    fontWeight: '800',
  },
  privacyBanner: {
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(20, 26, 41, 0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  privacyBannerText: { ...typography.bodySm, color: colors.dark.outline, textAlign: 'center' },
  dietitianNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(25, 81, 252, 0.2)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.25)',
  },
  dietitianText: { ...typography.labelMd, color: colors.dark.sapphireIce, flex: 1 },
  planRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    padding: 12,
  },
  planMeta: { flex: 1, gap: 2 },
  planSlot: { ...typography.labelSm, color: colors.dark.sapphireIce },
  planMenu: { ...typography.titleMd, color: colors.dark.textPrimary },
  planKcal: {
    ...typography.labelSm,
    color: colors.dark.outline,
    fontVariant: ['tabular-nums'],
  },
  planLogBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.35)',
  },
  planLogBtnText: { ...typography.labelMd, color: colors.dark.textPrimary, fontWeight: '700' },
});
