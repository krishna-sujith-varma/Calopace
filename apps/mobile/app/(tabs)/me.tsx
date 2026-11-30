import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Switch, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Crown, ShieldCheck, Download, Trash2, ChevronRight, Info } from 'lucide-react-native';
import { GlassCard, GlassSurface } from '@/components/glass';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/Sheet';
import { useAuthStore } from '@/stores/authStore';
import { useTheme, type ThemeMode, type VisualEffectsMode } from '@/theme';
import { BRAND } from '@/brand';

export default function MeScreen() {
  const router = useRouter();
  const {
    colors,
    radius,
    spacing,
    typography,
    themeMode,
    setThemeMode,
    visualEffects,
    setVisualEffects,
  } = useTheme();
  const { sensitiveMode, setSensitiveMode, isProDebug, setProDebug, allowsCalorieTargets } =
    useAuthStore();

  const [useMetric, setUseMetric] = React.useState(true);
  const [indianUnits, setIndianUnits] = React.useState(true);

  const handleExportData = () => {
    Alert.alert(
      'Export Health Data',
      'A full JSON archive containing your nutrition logs, weight entries, and workout history will be prepared.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Export JSON', onPress: () => {} },
      ],
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account & Data',
      'This will permanently erase your profile, meal logs, and biometric data. This action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out & Reset',
          style: 'destructive',
          onPress: () => router.replace('/onboarding'),
        },
      ],
    );
  };

  return (
    <Screen>
      <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>Profile & Settings</Text>

      {/* User Profile Card */}
      <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.profileRow}>
        <View
          style={[
            styles.avatarCircle,
            {
              backgroundColor: colors.secondaryContainer,
              borderColor: colors.glassBorderHighlight,
            },
          ]}
        >
          <Text style={[typography.titleLg, { color: colors.onPrimaryContainer }]}>AR</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={[typography.titleLg, { color: colors.textPrimary }]}>Arjun Mehta</Text>
          <Text style={[typography.bodyMd, { color: colors.textSecondary, marginTop: 2 }]}>
            arjun@calopace.in • iOS & Android
          </Text>
        </View>
      </GlassSurface>

      {/* Pro Banner shown ONLY when __DEV__ debug Pro entitlement toggle is enabled */}
      {__DEV__ && isProDebug && (
        <View
          style={[
            styles.proCard,
            {
              borderRadius: radius.card,
              backgroundColor: colors.secondaryContainer,
              borderColor: colors.glassBorderHighlight,
              padding: spacing.md,
            },
          ]}
        >
          <View style={{ gap: 4, flex: 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <Crown color={colors.onSecondary} size={18} />
              <Text style={[typography.titleMd, { color: colors.onSecondary }]}>
                Calopace Pro (Debug Stub)
              </Text>
            </View>
            <Text style={[typography.labelMd, { color: colors.onPrimaryContainer }]}>
              AI Meal Scan & Adaptive Coaching Unlocked
            </Text>
          </View>
          <View
            style={[
              styles.proPill,
              { backgroundColor: colors.ctaSurface, borderRadius: radius.pill },
            ]}
          >
            <Text style={[typography.labelSm, { fontWeight: '800', color: colors.ctaText }]}>
              DEBUG PRO
            </Text>
          </View>
        </View>
      )}

      {/* Appearance & Accessibility */}
      <GlassCard
        tier="translucent"
        title="Appearance & Effects"
        icon={<ShieldCheck color={colors.primary} size={18} />}
      >
        <View style={{ gap: spacing.sm }}>
          <Text style={[typography.labelSm, { color: colors.textSecondary }]}>Theme Mode</Text>
          <SegmentedControl<ThemeMode>
            value={themeMode}
            onChange={setThemeMode}
            options={[
              { label: 'Dark', value: 'dark' },
              { label: 'Light', value: 'light' },
              { label: 'System', value: 'system' },
            ]}
          />
          <Text style={[typography.labelSm, { color: colors.textSecondary, marginTop: 4 }]}>
            Glass Visual Effects
          </Text>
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

      {/* Preferences */}
      <GlassCard
        tier="translucent"
        title="Preferences"
        icon={<ShieldCheck color={colors.primary} size={18} />}
      >
        <View style={styles.settingRow}>
          <View style={styles.settingLabelCol}>
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>Units</Text>
            <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
              {useMetric ? 'Metric (kcal, g, kg)' : 'Imperial (kcal, oz, lbs)'}
            </Text>
          </View>
          <TouchableOpacity
            style={[
              styles.unitToggleBtn,
              {
                backgroundColor: colors.overlayPill,
                borderColor: colors.glassBorderHighlight,
                borderRadius: radius.pill,
              },
            ]}
            onPress={() => setUseMetric(!useMetric)}
            activeOpacity={0.7}
          >
            <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '700' }]}>
              {useMetric ? 'Metric' : 'Imperial'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={[styles.settingRow, styles.divider, { borderTopColor: colors.divider }]}>
          <View style={styles.settingLabelCol}>
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
              Indian Household Measures
            </Text>
            <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
              Katori, Phulka, Idli & Ghee spoons
            </Text>
          </View>
          <Switch
            value={indianUnits}
            onValueChange={setIndianUnits}
            trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
            thumbColor={indianUnits ? colors.onPrimaryContainer : colors.outline}
          />
        </View>

        <View style={[styles.settingRow, styles.divider, { borderTopColor: colors.divider }]}>
          <View style={styles.settingLabelCol}>
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
              Hide Calorie Numbers (Sensitive Mode)
            </Text>
            <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
              Conceals calories & scale weights to support eating disorder recovery.
            </Text>
          </View>
          <Switch
            value={sensitiveMode || !allowsCalorieTargets}
            onValueChange={setSensitiveMode}
            disabled={!allowsCalorieTargets}
            trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
            thumbColor={sensitiveMode ? colors.onPrimaryContainer : colors.outline}
          />
        </View>

        <View style={[styles.settingRow, styles.divider, { borderTopColor: colors.divider }]}>
          <View style={styles.settingLabelCol}>
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
              Clinical Calorie Floor
            </Text>
            <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
              1,500 kcal (male) / 1,200 kcal (female) strictly enforced.
            </Text>
          </View>
          <View
            style={[
              styles.floorBadge,
              { backgroundColor: colors.overlayPill, borderRadius: radius.pill },
            ]}
          >
            <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '600' }]}>
              Locked
            </Text>
          </View>
        </View>
      </GlassCard>

      {/* Debug Controls (__DEV__ Only) */}
      {__DEV__ && (
        <GlassCard tier="translucent" title="Developer Tools (__DEV__)">
          <View style={styles.settingRow}>
            <View style={styles.settingLabelCol}>
              <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
                Debug: Pro Entitlement Toggle
              </Text>
              <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
                Preview Pro Active state during local development.
              </Text>
            </View>
            <Switch
              value={isProDebug}
              onValueChange={setProDebug}
              trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
              thumbColor={isProDebug ? colors.onPrimaryContainer : colors.outline}
            />
          </View>

          <TouchableOpacity
            style={[styles.actionRow, styles.divider, { borderTopColor: colors.divider }]}
            onPress={() => router.push('/dev/ui-gallery')}
            activeOpacity={0.7}
          >
            <Text style={[typography.bodyMd, { color: colors.primary, fontWeight: '600' }]}>
              Open /dev/ui-gallery Component Showcase
            </Text>
            <ChevronRight color={colors.primary} size={16} />
          </TouchableOpacity>
        </GlassCard>
      )}

      {/* Data & Privacy */}
      <GlassCard
        tier="translucent"
        title="Data & Privacy"
        icon={<Download color={colors.primary} size={18} />}
      >
        <View style={styles.settingRow}>
          <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
            Apple Health & Health Connect
          </Text>
          <Text style={[typography.labelMd, { color: colors.textMuted, fontWeight: '600' }]}>
            Not Connected
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.actionRow, styles.divider, { borderTopColor: colors.divider }]}
          onPress={handleExportData}
          activeOpacity={0.7}
        >
          <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
            Export Personal Data (JSON)
          </Text>
          <ChevronRight color={colors.outline} size={16} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionRow, styles.divider, { borderTopColor: colors.divider }]}
          onPress={() => router.push('/onboarding')}
          activeOpacity={0.7}
        >
          <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
            Re-run Onboarding & Safety Screening
          </Text>
          <ChevronRight color={colors.outline} size={16} />
        </TouchableOpacity>
      </GlassCard>

      {/* Sign Out & Reset */}
      <TouchableOpacity
        style={[
          styles.signOutBtn,
          {
            borderRadius: radius.pill,
            backgroundColor: colors.errorSubtleBg,
            borderColor: colors.error,
          },
        ]}
        onPress={handleDeleteAccount}
        activeOpacity={0.8}
      >
        <Trash2 color={colors.error} size={16} />
        <Text style={[typography.labelLg, { color: colors.error, fontWeight: '700' }]}>
          Sign Out & Reset Data
        </Text>
      </TouchableOpacity>

      <View style={styles.disclaimerContainer}>
        <Info color={colors.outline} size={14} />
        <Text style={[typography.bodySm, { color: colors.outline, flex: 1 }]}>
          {BRAND.name} is designed for adults (18+) for fitness tracking and education. Not a
          substitute for medical diagnosis or clinical nutrition prescriptions.
        </Text>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  profileRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: 9999,
    borderWidth: 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  proCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  proPill: { paddingHorizontal: 12, paddingVertical: 5 },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
  },
  divider: { borderTopWidth: 1 },
  settingLabelCol: { flex: 1, paddingRight: 16 },
  unitToggleBtn: { paddingHorizontal: 12, paddingVertical: 6, borderWidth: 1 },
  floorBadge: { paddingHorizontal: 10, paddingVertical: 4 },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  signOutBtn: {
    height: 48,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disclaimerContainer: { flexDirection: 'row', gap: 8, padding: 8 },
});
