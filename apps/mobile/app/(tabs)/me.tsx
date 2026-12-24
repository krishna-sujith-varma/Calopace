import React from 'react';
import {
  Alert,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  ProfileAvatar,
  resolveAvatarVariant,
  type AvatarVariant,
} from '@/components/ui/ProfileAvatar';
import { getSyncMeta, setSyncMeta } from '@/lib/localDb';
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
import { LEGAL_DOC_VERSIONS } from '@/lib/legalDocs';
import { executeDeleteAccountFlow, exportAndShareUserData } from '@/lib/accountService';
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
  const [notificationsEnabled, setNotificationsEnabled] = React.useState(true);
  const [updatingConsent, setUpdatingConsent] = React.useState<ConsentType | null>(null);
  const [exportingData, setExportingData] = React.useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = React.useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = React.useState('');
  const [deletingAccount, setDeletingAccount] = React.useState(false);
  const [deleteError, setDeleteError] = React.useState<string | null>(null);
  const [dietInput, setDietInput] = React.useState<string>(profile?.diet_type ?? '');
  const [allergensInput, setAllergensInput] = React.useState<string>(
    (profile?.allergens ?? []).join(', '),
  );
  const [cuisinesInput, setCuisinesInput] = React.useState<string>(
    (profile?.cuisines ?? []).join(', '),
  );
  const [savingPrefs, setSavingPrefs] = React.useState(false);
  const [avatarOverride, setAvatarOverride] = React.useState<AvatarVariant | null>(null);

  React.useEffect(() => {
    if (!user?.id) return;
    void getSyncMeta(`avatar_variant_${user.id}`).then((val) => {
      if (val === 'male' || val === 'female' || val === 'neutral') {
        setAvatarOverride(val);
      }
    });
  }, [user?.id]);

  const handleSelectAvatar = (next: AvatarVariant) => {
    setAvatarOverride(next);
    if (user?.id) {
      void setSyncMeta(`avatar_variant_${user.id}`, next);
    }
  };
  const weightUnit = useWorkoutStore((s) => s.weightUnit);
  const setWeightUnit = useWorkoutStore((s) => s.setWeightUnit);
  const autoCompleteSets = useWorkoutStore((s) => s.autoCompleteSets);
  const setAutoCompleteSets = useWorkoutStore((s) => s.setAutoCompleteSets);

  const email = user?.email ?? 'Not signed in';
  const displayName = user?.email ? user.email.split('@')[0] || 'Member' : 'Guest';
  const initials = displayName.slice(0, 2).toUpperCase() || 'CP';
  void initials;

  const handleToggleConsent = async (consentType: ConsentType, nextVal: boolean) => {
    if (!user?.id) {
      Alert.alert('Sign In Required', 'Please sign in to manage privacy consents.');
      return;
    }

    if (consentType === 'health_data' && !nextVal) {
      Alert.alert(
        'Withdraw health data consent?',
        'Without health data consent, new food, workout, weight, and step logs will be paused. You can re-grant anytime or permanently delete your account and data.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Delete Account & Data',
            style: 'destructive',
            onPress: () => setDeleteModalOpen(true),
          },
          {
            text: 'Pause Logging',
            onPress: () => {
              setUpdatingConsent(consentType);
              void updateUserConsentInSupabase(user.id, consentType, false)
                .catch((err) =>
                  Alert.alert(
                    'Consent Update Failed',
                    err instanceof Error ? err.message : 'Unable to update consent in Supabase.',
                  ),
                )
                .finally(() => setUpdatingConsent(null));
            },
          },
        ],
      );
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

  const handleExportData = async () => {
    if (!user?.id) {
      Alert.alert('Sign In Required', 'Please sign in to export your data.');
      return;
    }
    setExportingData(true);
    try {
      await exportAndShareUserData(user.id);
    } catch (err) {
      Alert.alert(
        'Export Failed',
        err instanceof Error ? err.message : 'Could not export your data right now.',
      );
    } finally {
      setExportingData(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token ?? null;
      const res = await executeDeleteAccountFlow({
        confirmationText: deleteConfirmText,
        accessToken,
        onWipeLocal: async () => {
          await signOutAndClearSession();
        },
      });
      if (!res.deleted) {
        setDeleteError(res.errorMessage ?? 'Could not delete account.');
        return;
      }
      setDeleteModalOpen(false);
      setDeleteConfirmText('');
      router.replace('/onboarding');
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete account.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSaveFoodPreferences = async () => {
    if (!user?.id) {
      Alert.alert('Sign In Required', 'Please sign in to save food preferences.');
      return;
    }
    setSavingPrefs(true);
    try {
      const allergens = allergensInput
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);
      const cuisines = cuisinesInput
        .split(',')
        .map((s: string) => s.trim())
        .filter(Boolean);
      const { error } = await supabase
        .from('profiles')
        .update({
          diet_type: dietInput.trim() || null,
          allergens,
          cuisines,
        })
        .eq('id', user.id);
      if (error) {
        Alert.alert('Save Failed', error.message);
      } else {
        Alert.alert('Preferences Saved', 'Your diet, allergens, and cuisines are updated.');
      }
    } catch (err) {
      Alert.alert(
        'Save Failed',
        err instanceof Error ? err.message : 'Unable to save preferences.',
      );
    } finally {
      setSavingPrefs(false);
    }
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

      {/* User Profile Card (natural zero-storage Male/Female/Initials avatar) */}
      <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.profileRow}>
        <ProfileAvatar
          size={60}
          variant={resolveAvatarVariant(profile?.sex, avatarOverride)}
          initials={initials}
        />
        <View style={{ flex: 1, gap: 4 }}>
          <Text style={[typography.titleLg, { color: colors.textPrimary }]}>{displayName}</Text>
          <Text style={[typography.bodyMd, { color: colors.textSecondary, marginTop: 2 }]}>
            {email}
          </Text>
          <View style={{ flexDirection: 'row', gap: 6, marginTop: 4 }}>
            {(['male', 'female', 'neutral'] as const).map((opt) => {
              const active = resolveAvatarVariant(profile?.sex, avatarOverride) === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  accessibilityRole="button"
                  accessibilityLabel={`Select ${opt} avatar`}
                  onPress={() => handleSelectAvatar(opt)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 4,
                    borderRadius: radius.pill,
                    borderWidth: 1,
                    backgroundColor: active ? colors.overlayPill : 'transparent',
                    borderColor: active ? colors.glassBorderHighlight : colors.divider,
                  }}
                >
                  <Text
                    style={[
                      typography.labelSm,
                      { color: active ? colors.sapphireIce : colors.outline },
                    ]}
                  >
                    {opt === 'male' ? 'Male' : opt === 'female' ? 'Female' : 'Initials'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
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
              <Text style={[typography.labelSm, { color: colors.outline, marginTop: 2 }]}>
                Version {LEGAL_DOC_VERSIONS.privacy} ·{' '}
                {consents[item.key] ? 'Granted' : 'Withdrawn'}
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
          onPress={() => void handleExportData()}
          disabled={exportingData}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Export personal data JSON"
        >
          <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>
            {exportingData ? 'Preparing export...' : 'Export Personal Data (JSON)'}
          </Text>
          <ChevronRight color={colors.outline} size={16} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionRow, styles.divider, { borderTopColor: colors.divider }]}
          onPress={() => router.push('/reset-password')}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Change password"
        >
          <Text style={[typography.bodyMd, { color: colors.textPrimary, flex: 1 }]}>
            Change Password
          </Text>
          <ChevronRight color={colors.outline} size={16} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.actionRow, styles.divider, { borderTopColor: colors.divider }]}
          onPress={() => {
            setDeleteConfirmText('');
            setDeleteError(null);
            setDeleteModalOpen(true);
          }}
          activeOpacity={0.7}
          accessibilityRole="button"
          accessibilityLabel="Delete account"
        >
          <Text style={[typography.bodyMd, { color: colors.error, flex: 1, fontWeight: '600' }]}>
            Delete Account
          </Text>
          <ChevronRight color={colors.error} size={16} />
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
      {/* Food Preferences & Notifications */}
      <GlassCard tier="translucent" title="Food Preferences & Notifications">
        <View style={styles.settingRow}>
          <View style={styles.settingLabelCol}>
            <Text style={[typography.labelLg, { color: colors.textPrimary }]}>Notifications</Text>
            <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
              Rest timer and weigh-in reminders
            </Text>
          </View>
          <Switch
            value={notificationsEnabled}
            onValueChange={setNotificationsEnabled}
            accessibilityLabel="Notifications toggle"
            trackColor={{ false: colors.surfaceHigh, true: colors.primaryContainer }}
            thumbColor={notificationsEnabled ? colors.onPrimaryContainer : colors.outline}
          />
        </View>
        <View style={[styles.divider, { borderTopColor: colors.divider, paddingTop: 10, gap: 8 }]}>
          <TextInput
            value={dietInput}
            onChangeText={setDietInput}
            placeholder="Diet (e.g., vegetarian, eggetarian, omnivore)"
            placeholderTextColor={colors.outline}
            accessibilityLabel="Diet preference"
            style={[
              styles.prefInput,
              typography.bodySm,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceHigh,
                borderColor: colors.glassBorder,
                borderRadius: radius.md,
              },
            ]}
          />
          <TextInput
            value={allergensInput}
            onChangeText={setAllergensInput}
            placeholder="Allergens (comma-separated, e.g., peanuts, dairy)"
            placeholderTextColor={colors.outline}
            accessibilityLabel="Allergens preference"
            style={[
              styles.prefInput,
              typography.bodySm,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceHigh,
                borderColor: colors.glassBorder,
                borderRadius: radius.md,
              },
            ]}
          />
          <TextInput
            value={cuisinesInput}
            onChangeText={setCuisinesInput}
            placeholder="Cuisines (comma-separated, e.g., Indian, Mediterranean)"
            placeholderTextColor={colors.outline}
            accessibilityLabel="Cuisines preference"
            style={[
              styles.prefInput,
              typography.bodySm,
              {
                color: colors.textPrimary,
                backgroundColor: colors.surfaceHigh,
                borderColor: colors.glassBorder,
                borderRadius: radius.md,
              },
            ]}
          />
          <TouchableOpacity
            accessibilityRole="button"
            accessibilityLabel="Save food preferences"
            disabled={savingPrefs}
            onPress={() => void handleSaveFoodPreferences()}
            style={[
              styles.savePrefBtn,
              { backgroundColor: colors.primary, borderRadius: radius.pill },
            ]}
          >
            <Text style={[typography.labelMd, { color: colors.bgStart, fontWeight: '700' }]}>
              {savingPrefs ? 'Saving...' : 'Save Preferences'}
            </Text>
          </TouchableOpacity>
        </View>
      </GlassCard>

      {/* Legal & Attributions */}
      <GlassCard tier="translucent" title="Legal & Attributions">
        {(
          [
            { id: 'privacy', label: 'Privacy Policy' },
            { id: 'terms', label: 'Terms of Service' },
            { id: 'health', label: 'Health Disclaimer' },
            { id: 'attributions', label: 'Data Sources & Attributions' },
          ] as const
        ).map((doc, idx) => (
          <TouchableOpacity
            key={doc.id}
            style={[
              styles.actionRow,
              idx > 0 && styles.divider,
              idx > 0 && { borderTopColor: colors.divider },
            ]}
            onPress={() => router.push(`/legal/${doc.id}` as never)}
            activeOpacity={0.7}
            accessibilityRole="button"
            accessibilityLabel={`Open ${doc.label}`}
          >
            <View style={{ flex: 1 }}>
              <Text style={[typography.bodyMd, { color: colors.textPrimary }]}>{doc.label}</Text>
              <Text style={[typography.labelSm, { color: colors.outline }]}>
                Version {LEGAL_DOC_VERSIONS[doc.id]} (draft)
              </Text>
            </View>
            <ChevronRight color={colors.outline} size={16} />
          </TouchableOpacity>
        ))}
      </GlassCard>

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

      <Modal
        visible={deleteModalOpen}
        transparent
        animationType="fade"
        onRequestClose={() => setDeleteModalOpen(false)}
      >
        <View style={styles.modalBackdrop}>
          <View
            style={[
              styles.modalCard,
              {
                backgroundColor: colors.surfaceContainer,
                borderColor: colors.glassBorder,
                borderRadius: radius.xl,
              },
            ]}
          >
            <Text style={[typography.headlineMd, { color: colors.error }]}>Delete account?</Text>
            <Text style={[typography.bodySm, { color: colors.textSecondary }]}>
              This permanently removes your account and all health, food, workout, and step data.
              Type <Text style={{ fontWeight: '700', color: colors.textPrimary }}>DELETE</Text>{' '}
              below to confirm.
            </Text>
            <TextInput
              value={deleteConfirmText}
              onChangeText={setDeleteConfirmText}
              autoCapitalize="characters"
              placeholder="Type DELETE"
              placeholderTextColor={colors.outline}
              accessibilityLabel="Confirm DELETE text"
              style={[
                styles.prefInput,
                typography.bodyMd,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.surfaceHigh,
                  borderColor: colors.glassBorder,
                  borderRadius: radius.md,
                },
              ]}
            />
            {deleteError && (
              <Text style={[typography.labelSm, { color: colors.error }]}>{deleteError}</Text>
            )}
            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Cancel account deletion"
                onPress={() => setDeleteModalOpen(false)}
                style={[
                  styles.modalBtnSecondary,
                  { borderColor: colors.glassBorder, borderRadius: radius.pill },
                ]}
              >
                <Text style={[typography.labelMd, { color: colors.textSecondary }]}>Cancel</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                accessibilityLabel="Confirm permanent account deletion"
                disabled={deletingAccount || deleteConfirmText.trim() !== 'DELETE'}
                onPress={() => void handleConfirmDeleteAccount()}
                style={[
                  styles.modalBtnDanger,
                  {
                    backgroundColor:
                      deleteConfirmText.trim() === 'DELETE' ? colors.error : colors.surfaceHigh,
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <Text
                  style={[
                    typography.labelMd,
                    {
                      color:
                        deleteConfirmText.trim() === 'DELETE' ? colors.bgStart : colors.outline,
                      fontWeight: '700',
                    },
                  ]}
                >
                  {deletingAccount ? 'Deleting...' : 'Delete'}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  prefInput: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10 },
  savePrefBtn: { paddingVertical: 10, alignItems: 'center', marginTop: 4 },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: { borderWidth: 1, padding: 20, gap: 12 },
  modalBtnRow: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10, marginTop: 4 },
  modalBtnSecondary: { borderWidth: 1, paddingHorizontal: 16, paddingVertical: 10 },
  modalBtnDanger: { paddingHorizontal: 18, paddingVertical: 10 },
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
