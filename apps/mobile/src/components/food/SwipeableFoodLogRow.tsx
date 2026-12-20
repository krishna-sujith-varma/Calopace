import React, { useMemo, useRef } from 'react';
import { Animated, PanResponder, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Trash2 } from 'lucide-react-native';
import { useTheme } from '../../theme';
import type { LoggedFoodItem } from '../../stores/todayStore';

interface SwipeableFoodLogRowProps {
  item: LoggedFoodItem;
  hideCalorieMetrics: boolean;
  onDelete: (id: string, name: string) => void;
}

/**
 * Logged food row supporting left horizontal swipe-to-delete plus an accessible 48dp Delete button.
 */
export const SwipeableFoodLogRow: React.FC<SwipeableFoodLogRowProps> = ({
  item,
  hideCalorieMetrics,
  onDelete,
}) => {
  const { colors, radius, typography } = useTheme();
  const translateX = useRef(new Animated.Value(0)).current;

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_evt, g) => Math.abs(g.dx) > 14 && Math.abs(g.dy) < 12,
        onPanResponderMove: (_evt, g) => {
          if (g.dx < 0) {
            translateX.setValue(Math.max(-96, g.dx));
          }
        },
        onPanResponderRelease: (_evt, g) => {
          if (g.dx < -64) {
            onDelete(item.id, item.name);
            translateX.setValue(0);
          } else {
            Animated.spring(translateX, {
              toValue: 0,
              useNativeDriver: true,
            }).start();
          }
        },
      }),
    [item.id, item.name, onDelete, translateX],
  );

  return (
    <Animated.View
      {...panResponder.panHandlers}
      style={[
        styles.row,
        {
          backgroundColor: colors.surfaceContainer,
          borderColor: colors.outlineVariant,
          borderRadius: radius.md,
          transform: [{ translateX }],
        },
      ]}
    >
      <View style={styles.textCol}>
        <Text
          style={[typography.bodyMd, { color: colors.textPrimary, fontWeight: '700' }]}
          numberOfLines={1}
        >
          {item.name}
        </Text>
        <Text style={[typography.bodySm, { color: colors.outline }]} numberOfLines={1}>
          {item.mealSlot} • {item.serving}
          {item.source === 'estimate' ? ' • Estimate' : ''}
          {!hideCalorieMetrics
            ? ` • ${Math.round(item.calories)} kcal (P ${Number(item.protein).toFixed(1)}g)`
            : ''}
        </Text>
      </View>

      <TouchableOpacity
        onPress={() => onDelete(item.id, item.name)}
        accessibilityRole="button"
        accessibilityLabel={`Delete ${item.name}`}
        style={styles.deleteBtn}
      >
        <Trash2 color={colors.error} size={18} />
      </TouchableOpacity>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    paddingLeft: 12,
    paddingRight: 4,
    paddingVertical: 8,
    minHeight: 56,
    gap: 8,
  },
  textCol: {
    flex: 1,
    gap: 2,
  },
  deleteBtn: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
