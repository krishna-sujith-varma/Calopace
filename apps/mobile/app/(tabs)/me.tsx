import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { User, ShieldCheck, Trash2, Download } from 'lucide-react-native';
import { BRAND } from '@/brand';

export default function MeScreen() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <User color="#8B7CFF" size={28} />
        </View>
        <Text style={styles.title}>Account & Preferences</Text>
        <Text style={styles.subtitle}>{BRAND.name} v0.1.0</Text>

        <View style={styles.badgeRow}>
          <View style={styles.badge}>
            <ShieldCheck color="#D4FB44" size={14} />
            <Text style={styles.badgeText}>RLS Enabled</Text>
          </View>
          <View style={styles.badge}>
            <Download color="#00C2FF" size={14} />
            <Text style={styles.badgeText}>Export Data</Text>
          </View>
          <View style={styles.badge}>
            <Trash2 color="#FF4D4D" size={14} />
            <Text style={styles.badgeText}>Delete Account</Text>
          </View>
        </View>

        <Text style={styles.description}>
          Sensitive Mode toggle, unit system preferences (metric/imperial), privacy consent
          management, and full data export/deletion will be implemented in Phase 10.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0E14',
    padding: 16,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
  },
  iconCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(139, 124, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  subtitle: {
    color: '#8B7CFF',
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 16,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 16,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingVertical: 5,
    paddingHorizontal: 10,
    borderRadius: 9999,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
  },
  badgeText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  description: {
    color: '#94A3B8',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
});
