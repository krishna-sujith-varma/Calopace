import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { Crown, ShieldCheck, Download, Trash2, ChevronRight, Info } from 'lucide-react-native';
import { GlassCard, GlassSurface } from '@/components/glass';
import { SapphireBackdrop } from '@/components/ui/SapphireBackdrop';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { BRAND } from '@/brand';

export default function MeScreen() {
  const router = useRouter();
  const { sensitiveMode, setSensitiveMode } = useAuthStore();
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
    <SafeAreaView style={styles.safeArea}>
      <SapphireBackdrop />
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        <Text style={styles.screenTitle}>Profile & Settings</Text>

        {/* User Profile Header Card */}
        <GlassSurface tier="translucent" radius={radius.xl} contentStyle={styles.profileRow}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarText}>AR</Text>
          </View>
          <View style={styles.profileMeta}>
            <Text style={styles.profileName}>Arjun Mehta</Text>
            <Text style={styles.profileEmail}>arjun@calopace.in • iOS & Android</Text>
          </View>
        </GlassSurface>

        {/* Calopace Pro Sapphire Banner (Stitch Screen 08) */}
        <View style={styles.proCard}>
          <View style={styles.proLeft}>
            <View style={styles.proTitleRow}>
              <Crown color={colors.dark.sapphireIce} size={18} />
              <Text style={styles.proTitle}>Calopace Pro Active</Text>
            </View>
            <Text style={styles.proSub}>AI Meal Scan & Adaptive Coaching</Text>
          </View>
          <View style={styles.proPill}>
            <Text style={styles.proPillText}>PRO</Text>
          </View>
        </View>

        {/* Preferences Card */}
        <GlassCard
          tier="translucent"
          title="Preferences"
          icon={<ShieldCheck color={colors.dark.sapphireIce} size={18} />}
        >
          <View style={styles.settingRow}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingTitle}>Units</Text>
              <Text style={styles.settingSub}>
                {useMetric ? 'Metric (kcal, g, kg)' : 'Imperial (kcal, oz, lbs)'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.unitToggleBtn}
              onPress={() => setUseMetric(!useMetric)}
              activeOpacity={0.7}
            >
              <Text style={styles.unitToggleText}>{useMetric ? 'Metric' : 'Imperial'}</Text>
            </TouchableOpacity>
          </View>

          <View style={[styles.settingRow, styles.divider]}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingTitle}>Indian Household Measures</Text>
              <Text style={styles.settingSub}>Katori, Phulka, Idli & Ghee spoons</Text>
            </View>
            <Switch
              value={indianUnits}
              onValueChange={setIndianUnits}
              trackColor={{ false: colors.dark.surfaceHigh, true: colors.dark.sapphireElectric }}
              thumbColor={indianUnits ? colors.dark.sapphireIce : '#FFFFFF'}
            />
          </View>

          <View style={[styles.settingRow, styles.divider]}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingTitle}>Hide Calorie Numbers (Sensitive Mode)</Text>
              <Text style={styles.settingSub}>
                Conceals calories & scale weights to support eating disorder recovery.
              </Text>
            </View>
            <Switch
              value={sensitiveMode}
              onValueChange={setSensitiveMode}
              trackColor={{ false: colors.dark.surfaceHigh, true: colors.dark.sapphireElectric }}
              thumbColor={sensitiveMode ? colors.dark.sapphireIce : '#FFFFFF'}
            />
          </View>

          <View style={[styles.settingRow, styles.divider]}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingTitle}>Clinical Calorie Floor</Text>
              <Text style={styles.settingSub}>
                1,500 kcal (male) / 1,200 kcal (female) strictly enforced.
              </Text>
            </View>
            <View style={styles.floorBadge}>
              <Text style={styles.floorBadgeText}>Locked</Text>
            </View>
          </View>
        </GlassCard>

        {/* Data & Privacy Card */}
        <GlassCard
          tier="translucent"
          title="Data & Privacy"
          icon={<Download color={colors.dark.sapphireAzure} size={18} />}
        >
          <View style={styles.settingRow}>
            <Text style={styles.actionTitle}>Apple Health & Health Connect</Text>
            <Text style={styles.connectedText}>Connected</Text>
          </View>

          <TouchableOpacity
            style={[styles.actionRow, styles.divider]}
            onPress={handleExportData}
            activeOpacity={0.7}
          >
            <Text style={styles.actionTitle}>Export Personal Data (JSON)</Text>
            <ChevronRight color={colors.dark.outline} size={16} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionRow, styles.divider]}
            onPress={() => router.push('/onboarding')}
            activeOpacity={0.7}
          >
            <Text style={styles.actionTitle}>Re-run Onboarding & Safety Screening</Text>
            <ChevronRight color={colors.dark.outline} size={16} />
          </TouchableOpacity>
        </GlassCard>

        {/* Isolated Destructive Sign Out / Delete */}
        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={handleDeleteAccount}
          activeOpacity={0.8}
        >
          <Trash2 color={colors.dark.error} size={16} />
          <Text style={styles.signOutText}>Sign Out & Reset Data</Text>
        </TouchableOpacity>

        {/* Medical Disclaimer */}
        <View style={styles.disclaimerContainer}>
          <Info color={colors.dark.outline} size={14} />
          <Text style={styles.disclaimerText}>
            {BRAND.name} is designed for adults (18+) for fitness tracking and education. Not a
            substitute for medical diagnosis or clinical nutrition prescriptions.
          </Text>
        </View>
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
    paddingBottom: spacing.xxl * 2,
    gap: spacing.md,
  },
  screenTitle: {
    ...typography.headlineMd,
    color: colors.dark.textPrimary,
  },
  profileRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
  },
  avatarCircle: {
    width: 60,
    height: 60,
    borderRadius: radius.pill,
    backgroundColor: colors.dark.sapphireCobalt,
    borderWidth: 2,
    borderColor: 'rgba(203, 233, 253, 0.45)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  avatarText: {
    color: colors.dark.sapphireIce,
    fontWeight: '800',
    fontSize: 20,
  },
  profileMeta: {
    flex: 1,
  },
  profileName: {
    ...typography.titleLg,
    color: colors.dark.textPrimary,
  },
  profileEmail: {
    ...typography.bodyMd,
    color: colors.dark.textSecondary,
    marginTop: 2,
  },
  proCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderRadius: radius.card,
    backgroundColor: colors.dark.sapphireCobalt,
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
    shadowColor: colors.dark.sapphireElectric,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.4,
    shadowRadius: 20,
    elevation: 6,
  },
  proLeft: {
    gap: 4,
    flex: 1,
  },
  proTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  proTitle: {
    ...typography.titleMd,
    color: '#FFFFFF',
  },
  proSub: {
    ...typography.labelMd,
    color: colors.dark.sapphireIce,
  },
  proPill: {
    backgroundColor: colors.dark.sapphireIce,
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: radius.pill,
  },
  proPillText: {
    ...typography.labelSm,
    fontWeight: '800',
    color: colors.dark.sapphireDeep,
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.08)',
  },
  settingLabelCol: {
    flex: 1,
    paddingRight: spacing.md,
  },
  settingTitle: {
    ...typography.labelLg,
    color: colors.dark.textPrimary,
  },
  settingSub: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  unitToggleBtn: {
    backgroundColor: 'rgba(25, 81, 252, 0.25)',
    borderRadius: radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(203, 233, 253, 0.3)',
  },
  unitToggleText: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontWeight: '700',
  },
  floorBadge: {
    backgroundColor: 'rgba(203, 233, 253, 0.14)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  floorBadgeText: {
    ...typography.labelSm,
    color: colors.dark.sapphireIce,
    fontWeight: '600',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
  },
  actionTitle: {
    ...typography.bodyMd,
    color: colors.dark.textPrimary,
  },
  connectedText: {
    ...typography.labelMd,
    color: colors.dark.sapphireIce,
    fontWeight: '600',
  },
  signOutBtn: {
    height: 48,
    borderRadius: radius.pill,
    backgroundColor: 'rgba(147, 0, 10, 0.35)',
    borderWidth: 1,
    borderColor: 'rgba(255, 180, 171, 0.35)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  signOutText: {
    ...typography.labelLg,
    color: colors.dark.error,
    fontWeight: '700',
  },
  disclaimerContainer: {
    flexDirection: 'row',
    gap: spacing.sm,
    padding: spacing.sm,
  },
  disclaimerText: {
    ...typography.bodySm,
    color: colors.dark.outline,
    flex: 1,
  },
});
