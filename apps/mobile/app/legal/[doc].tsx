import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ArrowLeft } from 'lucide-react-native';
import { Screen } from '@/components/ui/Screen';
import { GlassCard } from '@/components/glass';
import { LEGAL_DOCS, type LegalDocId } from '@/lib/legalDocs';
import { useTheme } from '@/theme';

export default function LegalDocScreen() {
  const router = useRouter();
  const { doc } = useLocalSearchParams<{ doc?: string }>();
  const { colors, typography, radius } = useTheme();

  const docKey: LegalDocId =
    doc === 'privacy' || doc === 'terms' || doc === 'health' || doc === 'attributions'
      ? doc
      : 'privacy';
  const record = LEGAL_DOCS[docKey];

  return (
    <Screen contentContainerStyle={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Go back"
          onPress={() => router.back()}
          style={[
            styles.backBtn,
            { backgroundColor: colors.surfaceHigh, borderRadius: radius.pill },
          ]}
        >
          <ArrowLeft color={colors.textPrimary} size={20} />
        </TouchableOpacity>
        <View style={{ flex: 1 }}>
          <Text style={[typography.headlineMd, { color: colors.textPrimary }]}>{record.title}</Text>
          <Text style={[typography.labelSm, { color: colors.outline }]}>
            Version {record.version} · {record.reviewNotice}
          </Text>
        </View>
      </View>

      {record.sections.map((section) => (
        <GlassCard key={section.heading} tier="translucent" title={section.heading}>
          <Text style={[typography.bodyMd, { color: colors.textSecondary }]}>{section.body}</Text>
        </GlassCard>
      ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12, paddingBottom: 32 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8 },
  backBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
