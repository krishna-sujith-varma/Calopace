import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Switch, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Crown,
  ShieldCheck,
  Download,
  Trash2,
  ChevronRight,
  Sparkles,
  Info,
} from 'lucide-react-native';
import { GlassCard } from '@/components/glass/GlassCard';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';
import { BRAND } from '@/brand';

export default function MeScreen() {
  const { sensitiveMode, setSensitiveMode } = useAuthStore();
  const [useMetric, setUseMetric] = React.useState(true);

  const handleExportData = () => {
    Alert.alert(
      'Export Health Data',
      'A full JSON archive containing your nutrition logs, weight entries, and workout history will be exported to your device.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Export JSON', onPress: () => {} },
      ],
    );
  };

  const handleDeleteAccount = () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to permanently delete your account and all health data? This action is irreversible.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: () => {} },
      ],
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* User Profile Header Card */}
        <View style={styles.profileHeader}>
          <View style={styles.avatarLarge}>
            <Text style={styles.avatarLargeText}>AR</Text>
          </View>
          <View style={styles.profileMeta}>
            <View style={styles.nameRow}>
              <Text style={styles.profileName}>Arjun</Text>
              <View style={styles.proPill}>
                <Crown color="#070B14" size={12} />
                <Text style={styles.proPillText}>PRO</Text>
              </View>
            </View>
            <Text style={styles.profileEmail}>arjun@example.com</Text>
          </View>
        </View>

        {/* Pro Membership / Paywall Card */}
        <GlassCard
          tier="blur"
          title="Unlimited Scans & AI Coach"
          subtitle="Pro Tier • Renews 29 Dec 2026"
          icon={<Sparkles color={colors.dark.stepsNeon} size={20} />}
          badge="Active"
        >
          <View style={styles.paywallRow}>
            <View style={styles.paywallFeatures}>
              <Text style={styles.paywallFeatureText}>✓ Unlimited AI photo meal scans</Text>
              <Text style={styles.paywallFeatureText}>✓ Uncapped conversational AI coaching</Text>
              <Text style={styles.paywallFeatureText}>✓ Automated weekly check-in adaptations</Text>
            </View>
            <TouchableOpacity style={styles.managePlanBtn} activeOpacity={0.8}>
              <Text style={styles.managePlanText}>Manage</Text>
            </TouchableOpacity>
          </View>
        </GlassCard>

        {/* Preferences & Safety Section */}
        <GlassCard
          tier="translucent"
          title="Preferences & Safety"
          subtitle="Clinical guardrails & sensory comfort"
          icon={<ShieldCheck color={colors.dark.primary} size={18} />}
        >
          {/* Sensitive Mode Toggle */}
          <View style={styles.settingRow}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingTitle}>Sensitive Mode</Text>
              <Text style={styles.settingSub}>
                Hides calorie numbers and scale weights to support eating disorder recovery.
              </Text>
            </View>
            <Switch
              value={sensitiveMode}
              onValueChange={setSensitiveMode}
              trackColor={{ false: 'rgba(255, 255, 255, 0.1)', true: colors.dark.stepsNeon }}
              thumbColor={sensitiveMode ? '#070B14' : '#FFFFFF'}
            />
          </View>

          {/* Unit System Picker */}
          <View style={[styles.settingRow, styles.divider]}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingTitle}>Unit System</Text>
              <Text style={styles.settingSub}>
                {useMetric ? 'Metric (kg, cm, ml)' : 'Imperial (lbs, in, fl oz)'}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.unitToggleBtn}
              onPress={() => setUseMetric(!useMetric)}
              activeOpacity={0.7}
            >
              <Text style={styles.unitToggleText}>{useMetric ? 'kg / cm' : 'lbs / in'}</Text>
            </TouchableOpacity>
          </View>

          {/* Calorie Floor Notice */}
          <View style={[styles.settingRow, styles.divider]}>
            <View style={styles.settingLabelCol}>
              <Text style={styles.settingTitle}>Clinical Calorie Floor</Text>
              <Text style={styles.settingSub}>
                1,500 kcal minimum strictly enforced by deterministic engine.
              </Text>
            </View>
            <View style={styles.floorBadge}>
              <Text style={styles.floorBadgeText}>Locked</Text>
            </View>
          </View>
        </GlassCard>

        {/* Data & Privacy Section */}
        <GlassCard
          tier="translucent"
          title="Data & Legal"
          icon={<Download color={colors.dark.water} size={18} />}
        >
          <TouchableOpacity style={styles.actionRow} onPress={handleExportData} activeOpacity={0.7}>
            <Text style={styles.actionTitle}>Export Health Data (JSON)</Text>
            <ChevronRight color={colors.dark.textMuted} size={16} />
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionRow, styles.divider]}
            onPress={handleDeleteAccount}
            activeOpacity={0.7}
          >
            <Text style={styles.actionTitleDestructive}>Delete Account & Data</Text>
            <Trash2 color={colors.dark.error} size={16} />
          </TouchableOpacity>
        </GlassCard>

        {/* Medical & Clinical Disclaimer */}
        <View style={styles.disclaimerContainer}>
          <Info color={colors.dark.textMuted} size={14} />
          <Text style={styles.disclaimerText}>
            {BRAND.name} is designed for healthy adults (18+) for fitness tracking and education. It
            does not provide medical diagnosis, treatment, or clinical nutrition prescriptions.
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
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.xs,
  },
  avatarLarge: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.dark.primaryContainer,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.2)',
  },
  avatarLargeText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 20,
  },
  profileMeta: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  profileName: {
    ...typography.headlineMd,
    color: colors.dark.textPrimary,
  },
  proPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.dark.stepsNeon,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  proPillText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#070B14',
  },
  profileEmail: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  paywallRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: spacing.xs,
  },
  paywallFeatures: {
    gap: 4,
    flex: 1,
  },
  paywallFeatureText: {
    ...typography.bodySm,
    color: colors.dark.textSecondary,
  },
  managePlanBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 8,
  },
  managePlanText: {
    ...typography.labelSm,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  settingRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm,
  },
  divider: {
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.06)',
  },
  settingLabelCol: {
    flex: 1,
    paddingRight: spacing.md,
  },
  settingTitle: {
    ...typography.labelMd,
    color: colors.dark.textPrimary,
  },
  settingSub: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  unitToggleBtn: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: radius.sm,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.12)',
  },
  unitToggleText: {
    ...typography.labelSm,
    color: colors.dark.primary,
    fontWeight: '700',
  },
  floorBadge: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  floorBadgeText: {
    fontSize: 11,
    fontWeight: '600',
    color: colors.dark.textMuted,
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
  },
  actionTitle: {
    ...typography.bodyMd,
    color: colors.dark.textPrimary,
  },
  actionTitleDestructive: {
    ...typography.bodyMd,
    color: colors.dark.error,
  },
  disclaimerContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.xs,
    paddingHorizontal: 4,
    marginTop: spacing.xs,
  },
  disclaimerText: {
    fontSize: 11,
    color: colors.dark.textDim,
    lineHeight: 16,
    flex: 1,
  },
});
