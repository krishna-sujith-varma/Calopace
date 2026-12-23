import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { RotateCcw } from 'lucide-react-native';
import { useTheme } from '../../theme';

export interface UndoToastBannerProps {
  message: string;
  onUndo: () => void;
  onDismiss?: () => void;
}

/**
 * Accessible inline undo bar rendered right after destructive soft-delete actions.
 */
export const UndoToastBanner: React.FC<UndoToastBannerProps> = ({ message, onUndo, onDismiss }) => {
  const { colors, radius, typography, reduceMotion } = useTheme();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surfaceContainer,
          borderColor: colors.glassBorderHighlight,
          borderRadius: radius.pill,
        },
      ]}
    >
      <Text style={[typography.bodySm, { color: colors.textPrimary, flex: 1 }]} numberOfLines={1}>
        {message}
      </Text>
      <TouchableOpacity
        onPress={() => {
          if (!reduceMotion) void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
          onUndo();
        }}
        accessibilityRole="button"
        accessibilityLabel="Undo delete"
        style={[styles.undoBtn, { backgroundColor: colors.overlayPill, borderRadius: radius.pill }]}
      >
        <RotateCcw color={colors.primary} size={13} />
        <Text style={[typography.labelSm, { color: colors.primary, fontWeight: '800' }]}>Undo</Text>
      </TouchableOpacity>
      {onDismiss && (
        <TouchableOpacity
          onPress={onDismiss}
          accessibilityRole="button"
          accessibilityLabel="Dismiss"
          hitSlop={8}
        >
          <Text style={[typography.labelSm, { color: colors.outline }]}>✕</Text>
        </TouchableOpacity>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  undoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
});
