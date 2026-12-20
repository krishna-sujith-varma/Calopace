import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { getSearchTelemetry, type SearchTelemetrySnapshot } from '../../lib/searchIndex';
import { useTheme } from '../../theme';

export interface SearchDebugTimingOverlayProps {
  visible?: boolean;
  telemetry?: SearchTelemetrySnapshot;
  onToggle?: () => void;
}

/**
 * Compact developer latency pill showing real-time on-device search P50/P95,
 * first-launch index load duration, and active engine (fts5 vs prebuilt_prefix).
 */
export const SearchDebugTimingOverlay: React.FC<SearchDebugTimingOverlayProps> = ({
  visible = typeof __DEV__ !== 'undefined' ? __DEV__ : false,
  telemetry,
  onToggle,
}) => {
  const { colors, radius, typography } = useTheme();
  if (!visible) return null;

  const snap = telemetry ?? getSearchTelemetry();

  return (
    <TouchableOpacity
      activeOpacity={0.85}
      onPress={onToggle}
      accessibilityLabel="Search timing telemetry"
      style={[
        styles.container,
        {
          backgroundColor: colors.glassCapsule,
          borderColor: colors.glassBorderHighlight,
          borderRadius: radius.md,
        },
      ]}
    >
      <View style={styles.row}>
        <Text style={[typography.labelSm, styles.mono, { color: colors.primary }]}>
          Idx:{snap.indexEngine} ({snap.firstLaunchLoadMs}ms load)
        </Text>
        <Text style={[typography.labelSm, styles.mono, { color: colors.textPrimary }]}>
          Last:{snap.lastQueryMs}ms • P50:{snap.p50Ms}ms • P95:{snap.p95Ms}ms (n={snap.sampleCount})
        </Text>
      </View>
      <Text style={[typography.labelSm, { color: colors.outline }]}>
        {snap.totalIndexedItems} items ({snap.commonTierCount} common) • Zero INDB/CoFID/NCCDB
      </Text>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 2,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 6,
  },
  mono: {
    fontVariant: ['tabular-nums'],
  },
});
