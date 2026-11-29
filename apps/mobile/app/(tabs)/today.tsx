import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Flame, Footprints, Droplets, Dumbbell, Sparkles } from 'lucide-react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { BRAND } from '@/brand';

export default function TodayScreen() {
  const days = [
    { label: 'Mon', num: 5, done: true },
    { label: 'Tue', num: 6, done: true },
    { label: 'Wed', num: 7, done: true },
    { label: 'Thu', num: 8, done: true },
    { label: 'Fri', num: 9, current: true },
    { label: 'Sat', num: 10, done: false },
    { label: 'Sun', num: 11, done: false },
  ];

  const stepsData = [
    { day: '5', height: 45 },
    { day: '6', height: 75 },
    { day: '7', height: 50 },
    { day: '8', height: 68 },
    { day: '9', height: 95, active: true },
    { day: '10', height: 30, future: true },
    { day: '11', height: 30, future: true },
  ];

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* Top Header */}
        <View style={styles.headerRow}>
          <View style={styles.userInfo}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>CP</Text>
            </View>
            <View>
              <Text style={styles.greetingText}>Welcome to {BRAND.name}</Text>
              <Text style={styles.subGreetingText}>Phase 0 Setup • Preview</Text>
            </View>
          </View>

          <View style={styles.streakBadge}>
            <Flame color="#D4FB44" size={16} fill="#D4FB44" />
            <Text style={styles.streakText}>14</Text>
          </View>
        </View>

        {/* Weekly Day Selector Strip */}
        <View style={styles.weekStrip}>
          {days.map((item) => (
            <TouchableOpacity
              key={item.label}
              style={[
                styles.dayPill,
                item.current && styles.dayPillCurrent,
                item.done && styles.dayPillDone,
              ]}
            >
              <Text style={styles.dayLabel}>{item.label}</Text>
              <View
                style={[
                  styles.dayCircle,
                  item.done && styles.dayCircleDone,
                  item.current && styles.dayCircleCurrent,
                ]}
              >
                <Text style={[styles.dayNum, (item.done || item.current) && styles.dayNumActive]}>
                  {item.done ? '✓' : item.num}
                </Text>
              </View>
            </TouchableOpacity>
          ))}
        </View>

        {/* Hero Steps Card */}
        <View style={styles.glassCard}>
          <View style={styles.cardHeaderRow}>
            <View style={styles.cardTitleGroup}>
              <Footprints color="#D4FB44" size={20} />
              <Text style={styles.cardTitle}>Steps</Text>
            </View>
            <View style={styles.cardStatsGroup}>
              <Text style={styles.statBig}>7,842</Text>
              <Text style={styles.statSub}>5.86 km</Text>
            </View>
          </View>

          {/* Bar Chart Bars */}
          <View style={styles.barChartContainer}>
            {stepsData.map((bar, idx) => (
              <View key={idx} style={styles.barColumn}>
                <View
                  style={[
                    styles.barPill,
                    { height: `${bar.height}%` },
                    bar.active && styles.barPillActive,
                    bar.future && styles.barPillFuture,
                  ]}
                />
                <Text style={styles.barLabel}>{bar.day}</Text>
              </View>
            ))}
          </View>
        </View>

        {/* 2x2 Biometrics Grid */}
        <View style={styles.grid2x2}>
          {/* Calories Ring Card */}
          <View style={styles.smallCard}>
            <View style={styles.smallCardHeader}>
              <Flame color="#FF6B35" size={16} />
              <Text style={styles.smallCardTitle}>Calories</Text>
            </View>
            <View style={styles.ringStatRow}>
              <View>
                <Text style={styles.statNumber}>1,284</Text>
                <Text style={styles.statUnit}>/ 2,100 kcal</Text>
              </View>
              {/* Circular Progress SVG */}
              <Svg width={48} height={48} viewBox="0 0 48 48">
                <Circle
                  cx="24"
                  cy="24"
                  r="19"
                  stroke="rgba(255, 107, 53, 0.2)"
                  strokeWidth="5"
                  fill="none"
                />
                <Circle
                  cx="24"
                  cy="24"
                  r="19"
                  stroke="#FF6B35"
                  strokeWidth="5"
                  strokeDasharray="119"
                  strokeDashoffset="47"
                  strokeLinecap="round"
                  fill="none"
                  transform="rotate(-90 24 24)"
                />
              </Svg>
            </View>
          </View>

          {/* Water Ring Card */}
          <View style={styles.smallCard}>
            <View style={styles.smallCardHeader}>
              <Droplets color="#00C2FF" size={16} />
              <Text style={styles.smallCardTitle}>Water</Text>
            </View>
            <View style={styles.ringStatRow}>
              <View>
                <Text style={styles.statNumber}>1,750</Text>
                <Text style={styles.statUnit}>/ 2,800 ml</Text>
              </View>
              <Svg width={48} height={48} viewBox="0 0 48 48">
                <Circle
                  cx="24"
                  cy="24"
                  r="19"
                  stroke="rgba(0, 194, 255, 0.2)"
                  strokeWidth="5"
                  fill="none"
                />
                <Circle
                  cx="24"
                  cy="24"
                  r="19"
                  stroke="#00C2FF"
                  strokeWidth="5"
                  strokeDasharray="119"
                  strokeDashoffset="44"
                  strokeLinecap="round"
                  fill="none"
                  transform="rotate(-90 24 24)"
                />
              </Svg>
            </View>
          </View>

          {/* Workouts Card */}
          <View style={styles.smallCard}>
            <View style={styles.smallCardHeader}>
              <Dumbbell color="#FFB800" size={16} />
              <Text style={styles.smallCardTitle}>Workouts</Text>
            </View>
            <View style={styles.ringStatRow}>
              <View>
                <Text style={styles.statNumber}>3</Text>
                <Text style={styles.statUnit}>/ 4 this week</Text>
              </View>
              <Svg width={48} height={48} viewBox="0 0 48 48">
                <Circle
                  cx="24"
                  cy="24"
                  r="19"
                  stroke="rgba(255, 184, 0, 0.2)"
                  strokeWidth="5"
                  fill="none"
                />
                <Circle
                  cx="24"
                  cy="24"
                  r="19"
                  stroke="#FFB800"
                  strokeWidth="5"
                  strokeDasharray="119"
                  strokeDashoffset="30"
                  strokeLinecap="round"
                  fill="none"
                  transform="rotate(-90 24 24)"
                />
              </Svg>
            </View>
          </View>

          {/* Weight Sparkline Card */}
          <View style={styles.smallCard}>
            <View style={styles.smallCardHeader}>
              <Sparkles color="#D4FB44" size={16} />
              <Text style={styles.smallCardTitle}>Weight</Text>
            </View>
            <View style={styles.ringStatRow}>
              <View>
                <Text style={styles.statNumber}>78.2</Text>
                <Text style={styles.statUnit}>-0.4 kg week</Text>
              </View>
              {/* Sparkline curve */}
              <Svg width={48} height={32} viewBox="0 0 48 32">
                <Path
                  d="M 2 24 C 12 28, 20 18, 30 16 C 38 14, 42 6, 46 8"
                  stroke="#D4FB44"
                  strokeWidth="3"
                  strokeLinecap="round"
                  fill="none"
                />
              </Svg>
            </View>
          </View>
        </View>

        {/* AI Insight Chip */}
        <View style={styles.aiInsightCard}>
          <View style={styles.aiBadge}>
            <Sparkles color="#D4FB44" size={14} />
            <Text style={styles.aiBadgeText}>Deterministic Engine Active</Text>
          </View>
          <Text style={styles.aiInsightTitle}>Safety screening verified</Text>
          <Text style={styles.aiInsightBody}>
            BMR calculated via Mifflin-St Jeor equation. Clinical calorie floor enforced (min 1,500
            kcal male / 1,200 kcal female).
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#0B0E14',
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  userInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1E2536',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  avatarText: {
    color: '#D4FB44',
    fontWeight: '700',
    fontSize: 14,
  },
  greetingText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
  subGreetingText: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(212, 251, 68, 0.12)',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(212, 251, 68, 0.25)',
  },
  streakText: {
    color: '#D4FB44',
    fontSize: 14,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  weekStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  dayPill: {
    alignItems: 'center',
    gap: 6,
  },
  dayPillCurrent: {},
  dayPillDone: {},
  dayLabel: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '500',
  },
  dayCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  dayCircleDone: {
    backgroundColor: '#D4FB44',
    borderColor: '#D4FB44',
  },
  dayCircleCurrent: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: '#D4FB44',
  },
  dayNum: {
    color: '#64748B',
    fontSize: 12,
    fontWeight: '600',
    fontVariant: ['tabular-nums'],
  },
  dayNumActive: {
    color: '#0B0E14',
    fontWeight: '700',
  },
  glassCard: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 22,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
    marginBottom: 16,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  cardTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  cardStatsGroup: {
    alignItems: 'flex-end',
  },
  statBig: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -0.5,
  },
  statSub: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 2,
  },
  barChartContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 120,
    paddingTop: 10,
  },
  barColumn: {
    alignItems: 'center',
    gap: 8,
    flex: 1,
    height: '100%',
    justifyContent: 'flex-end',
  },
  barPill: {
    width: 28,
    borderRadius: 14,
    backgroundColor: '#D4FB44',
  },
  barPillActive: {
    backgroundColor: '#D4FB44',
    shadowColor: '#D4FB44',
    shadowOpacity: 0.6,
    shadowRadius: 8,
  },
  barPillFuture: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  barLabel: {
    color: '#64748B',
    fontSize: 11,
    fontWeight: '500',
    fontVariant: ['tabular-nums'],
  },
  grid2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 16,
  },
  smallCard: {
    width: '48%',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.10)',
  },
  smallCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  smallCardTitle: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: '600',
  },
  ringStatRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statNumber: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  statUnit: {
    color: '#64748B',
    fontSize: 11,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
  },
  aiInsightCard: {
    backgroundColor: 'rgba(212, 251, 68, 0.05)',
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(212, 251, 68, 0.2)',
  },
  aiBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  aiBadgeText: {
    color: '#D4FB44',
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  aiInsightTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  aiInsightBody: {
    color: '#94A3B8',
    fontSize: 13,
    lineHeight: 18,
  },
});
