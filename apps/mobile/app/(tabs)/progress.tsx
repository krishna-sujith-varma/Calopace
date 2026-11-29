import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { TrendingDown, Camera, CheckCircle, Footprints, ShieldCheck } from 'lucide-react-native';
import { GlassCard } from '@/components/glass/GlassCard';
import { useAuthStore } from '@/stores/authStore';
import { colors, radius, spacing, typography } from '@/theme/tokens';

type PhotoAngle = 'front' | 'side' | 'back';

export default function ProgressScreen() {
  const { sensitiveMode } = useAuthStore();
  const [photoAngle, setPhotoAngle] = useState<PhotoAngle>('front');

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.screenTitle}>Progress</Text>
          <Text style={styles.screenSubtitle}>Weekly Check-in & Biometric Trends</Text>
        </View>

        {/* Weekly Check-in Card (Stitch Spec) */}
        <GlassCard
          tier="blur"
          title="Weekly check-in"
          subtitle="Sunday, 29 November"
          icon={<TrendingDown color={colors.dark.progress} size={20} />}
          badge="Week 4 of 12"
        >
          {sensitiveMode ? (
            <View style={styles.sensitiveBox}>
              <ShieldCheck color={colors.dark.stepsNeon} size={22} />
              <View style={styles.sensitiveTextGroup}>
                <Text style={styles.sensitiveTitle}>Adherence: High (6 of 7 Days)</Text>
                <Text style={styles.sensitiveSub}>
                  Biometric scale weights are concealed in Sensitive Mode.
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.metricsRow}>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Weight</Text>
                <Text style={styles.metricValue}>78.2 kg</Text>
                <Text style={styles.metricDelta}>-0.4 kg this week</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Waist</Text>
                <Text style={styles.metricValue}>84.0 cm</Text>
                <Text style={styles.metricDelta}>-0.5 cm this week</Text>
              </View>
              <View style={styles.metricItem}>
                <Text style={styles.metricLabel}>Rate</Text>
                <Text style={styles.metricValue}>-0.51%</Text>
                <Text style={styles.metricDeltaGood}>Optimal</Text>
              </View>
            </View>
          )}

          {/* Deterministic Engine Recommendation Box */}
          <View style={styles.engineBox}>
            <View style={styles.engineHeader}>
              <CheckCircle color={colors.dark.progress} size={16} />
              <Text style={styles.engineTitle}>Deterministic Engine Verdict</Text>
            </View>
            <Text style={styles.engineBody}>
              Targets maintained at 1,825 kcal. Weight loss velocity (0.4 kg/wk) is within healthy
              clinical bounds (0.5%–1.0% bodyweight per week). Calorie floor (1,500 kcal) verified.
            </Text>
          </View>
        </GlassCard>

        {/* Progress Photos & Ghost Overlay Card */}
        <GlassCard
          tier="translucent"
          title="Progress photos"
          subtitle="Ghost alignment comparison"
          icon={<Camera color={colors.dark.primary} size={18} />}
          badge="Week 4"
        >
          {/* Angle Switcher */}
          <View style={styles.angleTabsRow}>
            {(['front', 'side', 'back'] as PhotoAngle[]).map((ang) => (
              <TouchableOpacity
                key={ang}
                style={[styles.angleTab, photoAngle === ang && styles.angleTabActive]}
                onPress={() => setPhotoAngle(ang)}
              >
                <Text
                  style={[styles.angleTabText, photoAngle === ang && styles.angleTabTextActive]}
                >
                  {ang.toUpperCase()}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Ghost Viewport Frame */}
          <View style={styles.photoFrame}>
            <View style={styles.ghostSilhouette}>
              <View style={styles.silhouetteHead} />
              <View style={styles.silhouetteTorso} />
            </View>
            <View style={styles.photoOverlayBadge}>
              <Text style={styles.photoOverlayText}>Week 4 vs Week 1 Ghost Overlay</Text>
            </View>
          </View>

          <TouchableOpacity style={styles.takePhotoBtn} activeOpacity={0.8}>
            <Camera color="#070B14" size={18} />
            <Text style={styles.takePhotoBtnText}>
              Align & Take {photoAngle.toUpperCase()} Photo
            </Text>
          </TouchableOpacity>
        </GlassCard>

        {/* Daily Steps Trend */}
        <GlassCard
          tier="translucent"
          title="Daily steps"
          subtitle="7-day rolling average: 8,420 steps"
          icon={<Footprints color={colors.dark.steps} size={18} />}
        >
          <View style={styles.stepsTrendRow}>
            <View style={styles.trendMetric}>
              <Text style={styles.trendVal}>58,940</Text>
              <Text style={styles.trendSub}>Total week steps</Text>
            </View>
            <View style={styles.trendMetric}>
              <Text style={styles.trendVal}>43.2 km</Text>
              <Text style={styles.trendSub}>Total distance</Text>
            </View>
            <View style={styles.trendMetric}>
              <Text style={styles.trendValGood}>100%</Text>
              <Text style={styles.trendSub}>Consistency</Text>
            </View>
          </View>
        </GlassCard>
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
  header: {
    marginBottom: spacing.xs,
  },
  screenTitle: {
    ...typography.headlineLg,
    color: colors.dark.textPrimary,
  },
  screenSubtitle: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  metricsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: spacing.sm,
  },
  metricItem: {
    flex: 1,
    alignItems: 'center',
  },
  metricLabel: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
  },
  metricValue: {
    ...typography.titleLg,
    color: colors.dark.textPrimary,
    marginVertical: 2,
  },
  metricDelta: {
    ...typography.labelSm,
    color: colors.dark.progress,
    fontWeight: '700',
  },
  metricDeltaGood: {
    ...typography.labelSm,
    color: colors.dark.stepsNeon,
    fontWeight: '700',
  },
  sensitiveBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: spacing.sm,
  },
  sensitiveTextGroup: {
    flex: 1,
  },
  sensitiveTitle: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
  },
  sensitiveSub: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  engineBox: {
    backgroundColor: 'rgba(0, 230, 118, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(0, 230, 118, 0.20)',
    borderRadius: radius.md,
    padding: spacing.md,
    marginTop: spacing.sm,
  },
  engineHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginBottom: 4,
  },
  engineTitle: {
    ...typography.labelMd,
    color: colors.dark.progress,
    fontWeight: '700',
  },
  engineBody: {
    ...typography.bodySm,
    color: colors.dark.textSecondary,
    lineHeight: 18,
  },
  angleTabsRow: {
    flexDirection: 'row',
    backgroundColor: colors.dark.surfaceLow,
    borderRadius: radius.pill,
    padding: 3,
    marginVertical: spacing.xs,
    gap: 4,
  },
  angleTab: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: radius.pill,
    alignItems: 'center',
  },
  angleTabActive: {
    backgroundColor: colors.dark.primaryContainer,
  },
  angleTabText: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
  },
  angleTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  photoFrame: {
    height: 180,
    borderRadius: radius.lg,
    backgroundColor: '#0F131D',
    borderWidth: 1,
    borderColor: colors.dark.outlineVariant,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    marginVertical: spacing.sm,
  },
  ghostSilhouette: {
    alignItems: 'center',
    opacity: 0.25,
  },
  silhouetteHead: {
    width: 36,
    height: 44,
    borderRadius: 18,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.dark.stepsNeon,
    marginBottom: 4,
  },
  silhouetteTorso: {
    width: 70,
    height: 90,
    borderRadius: 20,
    borderWidth: 2,
    borderStyle: 'dashed',
    borderColor: colors.dark.stepsNeon,
  },
  photoOverlayBadge: {
    position: 'absolute',
    bottom: 10,
    backgroundColor: 'rgba(7, 11, 20, 0.85)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.pill,
  },
  photoOverlayText: {
    fontSize: 10,
    color: colors.dark.textMuted,
  },
  takePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    backgroundColor: colors.dark.stepsNeon,
    borderRadius: radius.md,
    paddingVertical: 12,
  },
  takePhotoBtnText: {
    ...typography.labelMd,
    color: '#070B14',
    fontWeight: '800',
  },
  stepsTrendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
  },
  trendMetric: {
    flex: 1,
    alignItems: 'center',
  },
  trendVal: {
    ...typography.titleLg,
    color: colors.dark.textPrimary,
  },
  trendValGood: {
    ...typography.titleLg,
    color: colors.dark.progress,
  },
  trendSub: {
    ...typography.labelSm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
});
