import React from 'react';
import {
  Alert,
  Linking,
  Platform,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import Constants from 'expo-constants';
import { useRouter } from 'expo-router';
import {
  ChevronRight,
  Crown,
  Download,
  Info,
  Lock,
  LogOut,
  MessageSquareWarning,
  ShieldCheck,
} from 'lucide-react-native';
import { GlassCard, GlassSurface } from '@/components/glass';
import { Screen } from '@/components/ui/Screen';
import { SegmentedControl } from '@/components/ui/Sheet';
import { useAuthStore, type ConsentType } from '@/stores/authStore';
import { useTheme, type ThemeMode, type VisualEffectsMode } from '@/theme';
import { BRAND } from '@/brand';
import { supabase } from '@/lib/supabase';
import { signOutAndClearSession, updateUserConsentInSupabase } from '@/lib/sessionData';
import { saveAutoCompleteSetsOffline, saveWorkoutUnitOffline } from '@/lib/syncEngine';
import { useWorkoutStore } from '@/stores/userActivityStores';
import { SyncStatusPill } from '@/components/ui/SyncStatusPill';

/**
 * Builds a privacy-safe mailto URI containing ONLY app version and device model
 * metadata (strictly zero health, nutrition, workout, or user account data).
 */
export function buildProblemReportMailtoUrl(): string {
  const appVersion = Constants.expoConfig?.version ?? '0.1.0';
  const pc = Platform.constants as Record<string, unknown> | undefined;
  const brand = typeof pc?.Brand === 'string' ? pc.Brand.trim() : '';
  const model =
    typeof pc?.Model === 'string'
      ? pc.Model.trim()
      : typeof Constants.deviceName === 'string'
        ? Constants.deviceName.trim()
        : '';
  const deviceLabel = [brand, model].filter(Boolean).join(' ') || `${Platform.OS} device`;
  const subject = `${BRAND.name} Problem Report (v${appVersion})`;
  const body = [
    'Please describe what happened:',
    '',
    '---',
    `App Version: ${appVersion}`,
    `Device: ${deviceLabel}`,
    `Platform: ${Platform.OS} ${String(Platform.Version ?? '')}`.trim(),
  ].join('\n');
  return `mailto:${BRAND.supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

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
  const {
    user,
    profile,
    consents,
    sensitiveMode,
    setSensitiveMode,
    isProDebug,
    setProDebug,
    allowsCalorieTargets,
  } = useAuthStore();

  const [useMetric, setUseMetric] = React.useState(true);
  const [indianUnits, setIndianUnits] = React.useState(true);
  const [updatingConsent, setUpdatingConsent] = React.useState<ConsentType | null>(null);
  const weightUnit = useWorkoutStore((s) => s.weightUnit);
  const setWeightUnit = useWorkoutStore((s) => s.setWeightUnit);
  const autoCompleteSets = useWorkoutStore((s) => s.autoCompleteSets);
  const setAutoCompleteSets = useWorkoutStore((s) => s.setAutoCompleteSets);

  const email = user?.email ?? 'Not signed in';
  const displayName = user?.email ? user.email.split('@')[0] || 'Member' : 'Guest';
  const initials = displayName.slice(0, 2).toUpperCase() || 'CP';

  const handleToggleConsent = async (consentType: ConsentType, nextVal: boolean) => {
    if (!user?.id) {
      Alert.alert('Sign In Required', 'Please sign in to manage privacy consents.');
      return;
    }

    setUpdatingConsent(consentType);
    try {
      await updateUserConsentInSupabase(user.id, consentType, nextVal);
    } catch (err) {
      Alert.alert(
        'Consent Update Failed',
        err instanceof Error ? err.message : 'Unable to update consent in Supabase.',
      );
    } finally {
      setUpdatingConsent(null);
    }
  };

  const handleExportData = () => {
    Alert.alert('Export Health Data', 'Full JSON archive export will be enabled in Batch 4.', [
      { text: 'OK' },
    ]);
  };

  const handleReportProblem = async () => {
    const mailtoUrl = buildProblemReportMailtoUrl();
    try {
      const supported = await Linking.canOpenURL(mailtoUrl);
      if (supported) {
        await Linking.openURL(mailtoUrl);
        return;
      }
    } catch {
      // fall through to alert fallback
    }
    Alert.alert(
      'Report a Problem',
      `Send bug details (app v${Constants.expoConfig?.version ?? '0.1.0'}) to ${BRAND.supportEmail}.`,
      [{ text: 'OK' }],
    );
  };

  const handleSignOut = async () => {
    await signOutAndClearSession();
    router.replace('/onboarding');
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
          <Text style={[typography.titleLg, { color: colors.onPrimaryContainer }]}>{initials}</Text>
        </View>
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[typography.titleLg, { color: colors.textPrimary }]}>{displayName}</Text>
          <Text style={[typography.bodyMd, { color: colors.textSecondary, marginTop: 2 }]}>
            {email}
          </Text>
          <SyncStatusPill />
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
              Workout Weight Unit
            </Text>
            <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
              Used for weights and workout totals
            </Text>
          </View>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {(['kg', 'lb'] as const).map((u) => {
              const active = weightUnit === u;
              return (
                <TouchableOpacity
                  key={u}
                  onPress={() => {
                    if (user?.id) void saveWorkoutUnitOffline(user.id, u);
                    else setWeightUnit(u);
                  }}
                  accessibilityRole="button"
                  accessibilityLabel={`Select weight unit ${u}`}
                  style={[
                    styles.unitToggleBtn,
                    {
                      minWidth: 48,
                      minHeight: 48,
                      justifyContent: 'center',
                      alignItems: 'center',
                      backgroundColor: active ? colors.primary : colors.overlayPill,
                      borderColor: active ? colors.primary : colors.glassBorderHighlight,
                      borderRadius: radius.pill,
                    },
                  ]}
                >
                  <Text
                    style={[
                      typography.labelSm,
                      { color: active ? colors.onPrimary : colors.textPrimary, fontWeight: '700' },
                    ]}
                  >
                    {u.toUpperCase()}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>

        <View style={[styles.settingRow, styles.divider, { borderTopColor: colors.divider }]}>
          <View style={styles.settingLabelCol}>
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>
              Auto-complete sets
            </Text>
            <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
              Marks a set done once weight and reps are filled
            </Text>
          </View>
          <Switch
            value={autoCompleteSets}
            accessibilityLabel="Auto-complete sets"
            onValueChange={(nextVal) => {
              if (user?.id) void saveAutoCompleteSetsOffline(user.id, nextVal);
              else setAutoCompleteSets(nextVal);
            }}
            trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
            thumbColor={autoCompleteSets ? colors.onPrimaryContainer : colors.outline}
          />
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
              {profile?.eating_disorder_history
                ? 'Locked on to support eating-disorder safety.'
                : 'Conceals calories & scale weights to support eating disorder recovery.'}
            </Text>
          </View>
          <Switch
            value={
              sensitiveMode || !allowsCalorieTargets || Boolean(profile?.eating_disorder_history)
            }
            accessibilityLabel="Sensitive Mode"
            onValueChange={(nextVal) => {
              if (profile?.eating_disorder_history || !allowsCalorieTargets) return;
              setSensitiveMode(nextVal);
              if (user?.id) {
                void supabase
                  .from('profiles')
                  .update({ sensitive_mode: nextVal })
                  .eq('id', user.id);
              }
            }}
            disabled={!allowsCalorieTargets || Boolean(profile?.eating_disorder_history)}
            trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
            thumbColor={
              sensitiveMode || Boolean(profile?.eating_disorder_history)
                ? colors.onPrimaryContainer
                : colors.outline
            }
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

      {/* Privacy Consents (live-synced to Supabase consents table) */}
      <GlassCard
        tier="translucent"
        title="Privacy Consents"
        icon={<Lock color={colors.primary} size={18} />}
      >
        {(
          [
            {
              key: 'health_data' as const,
              title: 'Health Data Storage',
              desc: 'Allows saving nutrition, workouts, water, and biometric logs.',
            },
            {
              key: 'ai_processing' as const,
              title: 'AI Processing (Coach & Scan)',
              desc: 'Withdraw to disable AI Coach and Photo Meal Scan features.',
            },
            {
              key: 'analytics' as const,
              title: 'Crash & Usage Analytics',
              desc: 'Anonymous diagnostics without personal health data.',
            },
          ] as const
        ).map((item, idx) => (
          <View
            key={item.key}
            style={[
              styles.settingRow,
              idx > 0 && styles.divider,
              idx > 0 && { borderTopColor: colors.divider },
            ]}
          >
            <View style={styles.settingLabelCol}>
              <Text style={[typography.labelLg, { color: colors.textPrimary }]}>{item.title}</Text>
              <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
                {item.desc}
              </Text>
            </View>
            <Switch
              value={consents[item.key]}
              disabled={updatingConsent === item.key}
              accessibilityLabel={`Consent ${item.key}`}
              onValueChange={(nextVal) => {
                void handleToggleConsent(item.key, nextVal);
              }}
              trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
              thumbColor={consents[item.key] ? colors.onPrimaryContainer : colors.outline}
            />
          </View>
        ))}
      </GlassCard>

      {/* Data & Privacy */}
      <GlassCard
        tier="translucent"
        title="Data & Privacy"
        icon={<Download color={colors.primary} size={18} />}
      >
        <View style={styles.settingRow}>
          <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
            {Platform.OS === 'ios' ? 'Apple HealthKit' : 'Android Health Connect'}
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
          <Text style={[typography.bodyMd, { color: colors.textPrimary, flex: 1 }]}>
            Re-run Onboarding & Safety Screening
          </Text>
          <ChevronRight color={colors.outline} size={16} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionRow, styles.divider, { borderTopColor: colors.divider }]}
          onPress={() => {
            void handleReportProblem();
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Report a problem"
        >
          <View style={styles.reportLeft}>
            <MessageSquareWarning color={colors.primary} size={18} />
            <View style={{ flex: 1 }}>
              <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
                Report a problem
              </Text>
              <Text style={[typography.labelSm, { color: colors.textMuted }]}>
                Opens email with app version & device model only (no health data)
              </Text>
            </View>
          </View>
          <ChevronRight color={colors.outline} size={16} />
        </TouchableOpacity>
      </GlassCard>

      {/* Sign Out */}
      <TouchableOpacity
        style={[
          styles.signOutBtn,
          {
            borderRadius: radius.pill,
            backgroundColor: colors.errorSubtleBg,
            borderColor: colors.error,
          },
        ]}
        onPress={() => {
          void handleSignOut();
        }}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Sign Out"
      >
        <LogOut color={colors.error} size={16} />
        <Text style={[typography.labelLg, { color: colors.error, fontWeight: '700' }]}>
          Sign Out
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
    minHeight: 48,
    paddingVertical: 12,
    gap: 8,
  },
  reportLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  signOutBtn: {
    minHeight: 48,
    paddingVertical: 10,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  disclaimerContainer: { flexDirection: 'row', gap: 8, padding: 8 },
});
