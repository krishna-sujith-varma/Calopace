import React, { useState } from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Redirect, useRouter } from 'expo-router';
import { ChevronLeft, Sparkles, Search, Dumbbell } from 'lucide-react-native';
import { useTheme, type ThemeMode, type VisualEffectsMode } from '../../src/theme';
import { GlassCard, GlassSurface } from '../../src/components/glass';
import {
  Screen,
  AppText,
  Button,
  Chip,
  Input,
  NumberStepper,
  ProgressRing,
  CalorieArcGauge,
  TickProgressGauge,
  MacroBar,
  WeekAdherenceStrip,
  Sparkline,
  Sheet,
  Toast,
  Skeleton,
  EmptyState,
  ListRow,
  SegmentedControl,
} from '../../src/components/ui';

export default function UiGalleryScreen() {
  if (!__DEV__) {
    return <Redirect href="/" />;
  }
  return <UiGalleryContent />;
}

function UiGalleryContent() {
  const router = useRouter();
  const {
    colors,
    radius,
    spacing,
    themeMode,
    setThemeMode,
    visualEffects,
    setVisualEffects,
    reduceMotion,
    reduceTransparency,
  } = useTheme();

  const [stepperVal, setStepperVal] = useState(4);
  const [selectedChip, setSelectedChip] = useState('Vegetarian');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);

  return (
    <Screen>
      <View style={styles.headerRow}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            {
              backgroundColor: colors.surfaceContainer,
              borderColor: colors.glassBorderHighlight,
              borderRadius: radius.pill,
            },
          ]}
        >
          <ChevronLeft color={colors.primary} size={20} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <AppText variant="headlineMd">UI Gallery</AppText>
          <AppText variant="labelSm" tone="muted">
            ReduceMotion: {String(reduceMotion)} • ReduceTransparency: {String(reduceTransparency)}
          </AppText>
        </View>
      </View>

      {/* Theme & Glass Controls */}
      <GlassCard tier="blur" title="Theme & Glass Tiers">
        <View style={{ gap: spacing.sm }}>
          <SegmentedControl<ThemeMode>
            value={themeMode}
            onChange={setThemeMode}
            options={[
              { label: 'Dark', value: 'dark' },
              { label: 'Light', value: 'light' },
              { label: 'System', value: 'system' },
            ]}
          />
          <SegmentedControl<VisualEffectsMode>
            value={visualEffects}
            onChange={setVisualEffects}
            options={[
              { label: 'Auto Glass', value: 'auto' },
              { label: 'Reduced (Solid)', value: 'reduced' },
            ]}
          />
        </View>
      </GlassCard>

      {/* Glass Tiers Showcase */}
      {(['blur', 'translucent', 'capsule', 'solid'] as const).map((tier) => (
        <GlassSurface key={tier} tier={tier} radius={radius.card}>
          <AppText variant="titleMd">Glass Tier: {tier.toUpperCase()}</AppText>
          <AppText variant="bodySm" tone="secondary">
            Adapts dynamically to OS Reduce Transparency and Android API levels.
          </AppText>
        </GlassSurface>
      ))}

      {/* Typography Scale */}
      <GlassCard tier="translucent" title="Typography Scale">
        <AppText variant="displayLg" tabular>
          Display Lg • 1,480
        </AppText>
        <AppText variant="headlineLg">Headline Lg • Sapphire</AppText>
        <AppText variant="titleMd">Title Md • Nutrient Balance</AppText>
        <AppText variant="bodyMd" tone="secondary">
          Body Md • Inter with tabular numerals.
        </AppText>
      </GlassCard>

      {/* Gauges & Metrics */}
      <GlassCard tier="translucent" title="Gauges, Rings & Sparkline">
        <WeekAdherenceStrip />
        <CalorieArcGauge eaten={1480} planned={2100} />
        <View style={styles.ringsRow}>
          <ProgressRing current={1750} target={2500} color={colors.water} />
          <TickProgressGauge percent={75} label="Progress" />
        </View>
        <MacroBar
          label="Protein"
          currentGrams={112}
          targetGrams={140}
          color={colors.macroProtein}
        />
        <Sparkline />
      </GlassCard>

      {/* Controls & Inputs */}
      <GlassCard tier="translucent" title="Buttons, Chips, Steppers & Inputs">
        <View style={{ gap: spacing.sm }}>
          <Input
            label="Food Search"
            placeholder="Search dal, paneer..."
            leftIcon={<Search size={16} color={colors.textMuted} />}
          />
          <NumberStepper
            label="Training Days"
            value={stepperVal}
            min={1}
            max={7}
            unit="days"
            onChange={setStepperVal}
          />
          <View style={styles.chipsRow}>
            {['Vegetarian', 'Eggetarian', 'Vegan'].map((c) => (
              <Chip
                key={c}
                label={c}
                selected={selectedChip === c}
                onPress={() => setSelectedChip(c)}
              />
            ))}
          </View>
          <Button
            label="Primary CTA"
            onPress={() => setToastOpen((t) => !t)}
            icon={<Sparkles size={16} color={colors.onPrimaryContainer} />}
          />
          <Button label="Open Sheet" variant="capsule" onPress={() => setSheetOpen(true)} />
          <Button label="Neon CTA" variant="neon" onPress={() => {}} />
          <Button label="Outline CTA" variant="outline" onPress={() => {}} />
        </View>
      </GlassCard>

      {/* Skeleton, EmptyState, ListRow & Toast */}
      <GlassCard tier="translucent" title="Feedback & Lists">
        <View style={{ gap: spacing.sm }}>
          <ListRow
            title="Sample Food Row"
            subtitle="1 standard katori • 180 kcal"
            right={
              <AppText variant="labelMd" tone="accent">
                Log
              </AppText>
            }
          />
          <Skeleton height={16} />
          <Skeleton width="65%" height={14} />
          <EmptyState
            icon={<Dumbbell size={28} color={colors.primary} />}
            title="No sets logged yet"
            description="Tap below to begin tracking sets with progression."
          />
          <Toast visible={toastOpen} message="Toast feedback rendered cleanly!" tone="success" />
        </View>
      </GlassCard>

      <Sheet visible={sheetOpen} title="Glass Bottom Sheet" onClose={() => setSheetOpen(false)}>
        <AppText variant="bodyMd" tone="secondary">
          Theme-aware modal sheet respecting Reduce Motion.
        </AppText>
        <Button label="Close" onPress={() => setSheetOpen(false)} />
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backBtn: {
    width: 40,
    height: 40,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ringsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingVertical: 8,
  },
  chipsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
