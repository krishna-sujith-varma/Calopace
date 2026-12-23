import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { AlertCircle, CheckCircle2, CloudOff, RefreshCw } from 'lucide-react-native';
import { useTheme } from '../../theme';
import { useSyncStore } from '../../stores/syncStore';
import { useAuthStore } from '../../stores/authStore';
import { syncUserActivity } from '../../lib/syncEngine';

export interface SyncStatusPillProps {
  compact?: boolean;
}

/**
 * Visible offline-first sync indicator displaying queue count and manual retry trigger.
 */
export const SyncStatusPill: React.FC<SyncStatusPillProps> = ({ compact = false }) => {
  const { colors, radius, typography } = useTheme();
  const { status, pendingCount, lastSyncedAt } = useSyncStore();
  const userId = useAuthStore((s) => s.user?.id ?? null);

  let label = 'Saved on device';
  let tint = colors.textSecondary;
  let icon = <CheckCircle2 color={colors.primary} size={13} />;

  if (status === 'syncing') {
    label = 'Saving...';
    tint = colors.primary;
    icon = <RefreshCw color={colors.primary} size={13} />;
  } else if (status === 'error') {
    label = pendingCount > 0 ? `Retry (${pendingCount})` : 'Save issue';
    tint = colors.error;
    icon = <AlertCircle color={colors.error} size={13} />;
  } else if (status === 'offline' || pendingCount > 0) {
    label = pendingCount > 0 ? `Offline • ${pendingCount} waiting` : 'Offline';
    tint = colors.warning;
    icon = <CloudOff color={colors.warning} size={13} />;
  } else if (status === 'synced') {
    const timeSuffix =
      !compact && lastSyncedAt
        ? ` • ${new Date(lastSyncedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
        : '';
    label = `Saved${timeSuffix}`;
    tint = colors.success;
    icon = <CheckCircle2 color={colors.success} size={13} />;
  }

  const handlePress = () => {
    if (!userId || status === 'syncing') return;
    void syncUserActivity(userId, { force: true });
  };

  return (
    <TouchableOpacity
      onPress={handlePress}
      activeOpacity={0.75}
      accessibilityRole="button"
      accessibilityLabel={`Sync status: ${label}`}
      style={[
        styles.pill,
        {
          borderRadius: radius.pill,
          backgroundColor: colors.overlayPill,
          borderColor: colors.glassBorderHighlight,
        },
      ]}
    >
      <View style={styles.row}>
        {icon}
        <Text style={[typography.labelSm, styles.tabular, { color: tint, fontWeight: '700' }]}>
          {label}
        </Text>
      </View>
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  tabular: {
    fontVariant: ['tabular-nums'],
  },
});
