import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Search, QrCode, Camera, AlertCircle } from 'lucide-react-native';
import * as Haptics from 'expo-haptics';
import { colors, radius, spacing, typography } from '../../src/theme/tokens';
import { GlassCard, GlassSurface } from '../../src/components/glass';

type FoodTab = 'log' | 'scan' | 'plan';

export default function FoodScreen() {
  const [activeTab, setActiveTab] = useState<FoodTab>('log');
  const [searchQuery, setSearchQuery] = useState('Dal tadka, roti, paneer');

  const handleTabChange = (tab: FoodTab) => {
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setActiveTab(tab);
  };

  const loggedFoods = [
    {
      id: '1',
      name: 'Toor Dal Tadka (Home-cooked)',
      serving: '1 standard katori (150g)',
      calories: 180,
      protein: 9,
      carbs: 27,
      fat: 4.5,
      method: 'Manual log',
    },
    {
      id: '2',
      name: 'Whole Wheat Roti (Phulka)',
      serving: '2 pieces (70g)',
      calories: 210,
      protein: 6.4,
      carbs: 43,
      fat: 1.0,
      method: 'Household measure',
    },
    {
      id: '3',
      name: 'Paneer Bhurji',
      serving: '1 katori (100g)',
      calories: 260,
      protein: 18,
      carbs: 2.2,
      fat: 20.5,
      method: 'Photo scan verified',
    },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Food</Text>
          <Text style={styles.subtitle}>1,480 / 2,100 kcal • 620 kcal left</Text>
        </View>

        {/* 3-Mode Sub-Navigation Pill Tabs */}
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

        {/* ============================================== */}
        {/* TAB 1: FOOD LOG (Search, Barcode, Recent Meals) */}
        {/* ============================================== */}
        {activeTab === 'log' && (
          <View style={styles.tabContent}>
            {/* Search Bar + Barcode */}
            <View style={styles.searchRow}>
              <GlassSurface tier="translucent" radius={radius.lg} style={styles.searchBar}>
                <View style={styles.searchInner}>
                  <Search color={colors.dark.textMuted} size={18} />
                  <TextInput
                    value={searchQuery}
                    onChangeText={setSearchQuery}
                    placeholder="Search food or Indian dish..."
                    placeholderTextColor={colors.dark.textMuted}
                    style={styles.searchInput}
                  />
                </View>
              </GlassSurface>

              <TouchableOpacity
                style={styles.barcodeButton}
                activeOpacity={0.8}
                onPress={() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)}
              >
                <QrCode color="#FFFFFF" size={20} />
              </TouchableOpacity>
            </View>

            {/* Quick Suggestions Strip */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.quickChips}>
              {[
                '1 katori dal',
                '2 rotis',
                '1 bowl rice',
                '100g paneer',
                '1 idli',
                '1 glass milk',
              ].map((item, idx) => (
                <TouchableOpacity key={idx} style={styles.chip}>
                  <Text style={styles.chipText}>{item}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Logged Foods List */}
            <Text style={styles.sectionHeader}>Today's Logged Items</Text>
            {loggedFoods.map((food) => (
              <GlassCard key={food.id} tier="translucent" style={styles.foodCard}>
                <View style={styles.foodRow}>
                  <View style={styles.foodInfo}>
                    <Text style={styles.foodName}>{food.name}</Text>
                    <Text style={styles.foodServing}>{food.serving}</Text>
                    <View style={styles.macroPillsRow}>
                      <Text style={[styles.macroPill, { color: colors.dark.macroProtein }]}>
                        {food.protein}g P
                      </Text>
                      <Text style={[styles.macroPill, { color: colors.dark.macroCarbs }]}>
                        {food.carbs}g C
                      </Text>
                      <Text style={[styles.macroPill, { color: colors.dark.macroFat }]}>
                        {food.fat}g F
                      </Text>
                    </View>
                  </View>
                  <View style={styles.calorieBox}>
                    <Text style={styles.foodCalories}>{food.calories}</Text>
                    <Text style={styles.kcalUnit}>kcal</Text>
                  </View>
                </View>
              </GlassCard>
            ))}
          </View>
        )}

        {/* ============================================== */}
        {/* TAB 2: PHOTO SCANNER (Camera UI + Bounding Box) */}
        {/* ============================================== */}
        {activeTab === 'scan' && (
          <View style={styles.tabContent}>
            <GlassCard tier="blur" style={styles.cameraBox}>
              <View style={styles.cameraViewport}>
                <Camera color={colors.dark.textMuted} size={40} />
                <Text style={styles.cameraHint}>Point camera at your meal plate</Text>

                {/* Simulated AI Detection Overlay */}
                <View style={styles.boundingOverlay}>
                  <View style={styles.boundBox}>
                    <Text style={styles.boundLabel}>Toor Dal (150g • 180 kcal)</Text>
                  </View>
                  <View style={[styles.boundBox, styles.boundBoxRoti]}>
                    <Text style={styles.boundLabel}>2 Rotis (70g • 210 kcal)</Text>
                  </View>
                </View>
              </View>

              <View style={styles.scanActions}>
                <TouchableOpacity
                  style={styles.scanSnapBtn}
                  activeOpacity={0.85}
                  onPress={() => void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)}
                >
                  <Text style={styles.scanSnapText}>Detect & Verify Portion</Text>
                </TouchableOpacity>
              </View>
            </GlassCard>

            <View style={styles.privacyBanner}>
              <Text style={styles.privacyBannerText}>
                🔒 Zero health data or photos shared with third parties. Anonymous nutrition
                bounding boxes only.
              </Text>
            </View>
          </View>
        )}

        {/* ============================================== */}
        {/* TAB 3: 7-DAY MEAL PLAN */}
        {/* ============================================== */}
        {activeTab === 'plan' && (
          <View style={styles.tabContent}>
            <View style={styles.dietitianNotice}>
              <AlertCircle color={colors.dark.macroCarbs} size={16} />
              <Text style={styles.dietitianText}>
                Flagged for Dietitian Review: Curated standard Indian meal plan (2,100 kcal).
              </Text>
            </View>

            {[
              {
                slot: 'Breakfast',
                menu: 'Paneer scramble, 2 slices whole wheat toast, chai',
                kcal: 480,
                p: 32,
              },
              {
                slot: 'Lunch',
                menu: 'Toor dal tadka, 2 phulkas, dahi & cucumber salad',
                kcal: 560,
                p: 26,
              },
              { slot: 'Snack', menu: 'Whey protein shake & 15 roasted almonds', kcal: 280, p: 30 },
              {
                slot: 'Dinner',
                menu: 'Soya chunks masala with brown rice & broccoli',
                kcal: 680,
                p: 42,
              },
            ].map((plan, i) => (
              <GlassCard key={i} tier="translucent" style={styles.planCard}>
                <View style={styles.planHeader}>
                  <Text style={styles.planSlot}>{plan.slot}</Text>
                  <Text style={styles.planKcal}>{plan.kcal} kcal</Text>
                </View>
                <Text style={styles.planMenu}>{plan.menu}</Text>
                <Text style={styles.planProtein}>{plan.p}g Protein</Text>
              </GlassCard>
            ))}
          </View>
        )}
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
    paddingBottom: 40,
    gap: spacing.md,
  },
  header: {
    marginBottom: spacing.xs,
  },
  title: {
    ...typography.headlineLg,
    color: colors.dark.textPrimary,
  },
  subtitle: {
    ...typography.bodyMd,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  tabBar: {
    flexDirection: 'row',
    backgroundColor: colors.dark.surfaceLow,
    borderRadius: radius.pill,
    padding: 3,
    borderWidth: 1,
    borderColor: colors.dark.outlineVariant,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabButtonActive: {
    backgroundColor: colors.dark.primaryContainer,
  },
  tabText: {
    ...typography.labelMd,
    color: colors.dark.textMuted,
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  tabContent: {
    gap: spacing.sm,
  },
  searchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  searchBar: {
    flex: 1,
  },
  searchInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
  },
  searchInput: {
    ...typography.bodyMd,
    color: colors.dark.textPrimary,
    flex: 1,
    padding: 0,
  },
  barcodeButton: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    backgroundColor: colors.dark.surfaceHigh,
    borderWidth: 1,
    borderColor: colors.dark.outlineVariant,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickChips: {
    marginVertical: spacing.xs,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginRight: 6,
  },
  chipText: {
    ...typography.labelSm,
    color: colors.dark.textSecondary,
  },
  sectionHeader: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
    marginTop: spacing.xs,
  },
  foodCard: {
    marginBottom: spacing.xs,
  },
  foodRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  foodInfo: {
    flex: 1,
  },
  foodName: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
  },
  foodServing: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  macroPillsRow: {
    flexDirection: 'row',
    gap: spacing.sm,
    marginTop: 6,
  },
  macroPill: {
    ...typography.labelSm,
    fontWeight: '700',
  },
  calorieBox: {
    alignItems: 'flex-end',
    marginLeft: spacing.sm,
  },
  foodCalories: {
    ...typography.titleLg,
    color: colors.dark.textPrimary,
    fontWeight: '800',
  },
  kcalUnit: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
  },
  cameraBox: {
    overflow: 'hidden',
  },
  cameraViewport: {
    height: 240,
    backgroundColor: '#05070D',
    borderRadius: radius.lg,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.dark.outlineVariant,
    position: 'relative',
  },
  cameraHint: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: spacing.sm,
  },
  boundingOverlay: {
    position: 'absolute',
    top: 20,
    left: 20,
    right: 20,
    bottom: 20,
  },
  boundBox: {
    borderWidth: 2,
    borderColor: colors.dark.stepsNeon,
    borderRadius: 8,
    padding: 4,
    alignSelf: 'flex-start',
    backgroundColor: 'rgba(212, 251, 68, 0.15)',
  },
  boundBoxRoti: {
    borderColor: colors.dark.macroCarbs,
    backgroundColor: 'rgba(255, 184, 0, 0.15)',
    alignSelf: 'flex-end',
    marginTop: 30,
  },
  boundLabel: {
    ...typography.labelSm,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  scanActions: {
    paddingTop: spacing.md,
  },
  scanSnapBtn: {
    backgroundColor: colors.dark.primaryContainer,
    paddingVertical: 12,
    borderRadius: radius.md,
    alignItems: 'center',
  },
  scanSnapText: {
    ...typography.labelMd,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  privacyBanner: {
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    padding: spacing.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.06)',
  },
  privacyBannerText: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    lineHeight: 18,
  },
  dietitianNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: 'rgba(255, 184, 0, 0.1)',
    borderWidth: 1,
    borderColor: 'rgba(255, 184, 0, 0.25)',
    padding: spacing.sm,
    borderRadius: radius.md,
  },
  dietitianText: {
    ...typography.labelSm,
    color: colors.dark.macroCarbs,
    flex: 1,
  },
  planCard: {
    marginBottom: spacing.xs,
  },
  planHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  planSlot: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
  },
  planKcal: {
    ...typography.labelSm,
    color: colors.dark.stepsNeon,
    fontWeight: '700',
  },
  planMenu: {
    ...typography.bodyMd,
    color: colors.dark.textSecondary,
    marginTop: 4,
  },
  planProtein: {
    ...typography.labelSm,
    color: colors.dark.macroProtein,
    fontWeight: '700',
    marginTop: 4,
  },
});
