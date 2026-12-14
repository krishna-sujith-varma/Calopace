import React, { useEffect, useRef, useState } from 'react';
import type { Tabs } from 'expo-router';
import {
  Animated,
  LayoutChangeEvent,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../theme';

export type CapsuleTabBarProps = Parameters<
  NonNullable<React.ComponentProps<typeof Tabs>['tabBar']>
>[0];

/**
 * Floating capsule bottom tab bar with a sliding active pill
 * matching docs/capsule_tab_bar_rising_graph.png.
 */
export const CapsuleTabBar: React.FC<CapsuleTabBarProps> = ({
  state,
  descriptors,
  navigateToTab,
  emitter,
}) => {
  const { colors, isDark } = useTheme();
  const insets = useSafeAreaInsets();
  const [barWidth, setBarWidth] = useState(0);
  const translateX = useRef(new Animated.Value(0)).current;

  const tabCount = state.routes.length;
  const innerWidth = Math.max(0, barWidth - 10);
  const pillWidth = tabCount > 0 ? innerWidth / tabCount : 0;

  useEffect(() => {
    if (pillWidth <= 0) return;
    Animated.spring(translateX, {
      toValue: state.index * pillWidth,
      useNativeDriver: true,
      tension: 180,
      friction: 22,
    }).start();
  }, [state.index, pillWidth, translateX]);

  const handleLayout = (e: LayoutChangeEvent) => {
    const w = e.nativeEvent.layout.width;
    if (w !== barWidth) {
      setBarWidth(w);
      const nextInner = Math.max(0, w - 10);
      const nextPill = tabCount > 0 ? nextInner / tabCount : 0;
      translateX.setValue(state.index * nextPill);
    }
  };

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.outerWrap,
        {
          paddingBottom: Math.max(insets.bottom, 10),
          backgroundColor: colors.bgStart,
        },
      ]}
    >
      <View
        onLayout={handleLayout}
        accessibilityRole="tablist"
        style={[
          styles.capsule,
          {
            backgroundColor: colors.surface,
            borderColor: colors.outlineVariant,
          },
        ]}
      >
        {pillWidth > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.activePill,
              {
                width: pillWidth,
                backgroundColor: isDark ? colors.surfaceContainer : colors.overlayPill,
                transform: [{ translateX }],
              },
            ]}
          />
        )}

        {state.routes.map((route, index) => {
          const descriptor = descriptors[route.key];
          const options = descriptor?.options ?? {};
          const label =
            typeof options.tabBarLabel === 'string'
              ? options.tabBarLabel
              : typeof options.title === 'string'
                ? options.title
                : route.name;

          const isFocused = state.index === index;
          const activeColor = isDark ? colors.textPrimary : colors.primary;
          const tint = isFocused ? activeColor : colors.outline;

          const onPress = () => {
            const event = emitter.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigateToTab(route.key);
            }
          };

          const onLongPress = () => {
            emitter.emit({
              type: 'tabLongPress',
              target: route.key,
            });
          };

          return (
            <TouchableOpacity
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: isFocused }}
              accessibilityLabel={options.tabBarAccessibilityLabel ?? `${label} tab`}
              onPress={onPress}
              onLongPress={onLongPress}
              style={styles.tabItem}
              activeOpacity={0.8}
            >
              {options.tabBarIcon?.({
                focused: isFocused,
                color: tint,
                size: 20,
              })}
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.75}
                maxFontSizeMultiplier={1.35}
                style={[
                  styles.tabLabel,
                  {
                    color: tint,
                    fontWeight: isFocused ? '700' : '500',
                  },
                ]}
              >
                {label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  outerWrap: {
    paddingHorizontal: 10,
    paddingTop: 6,
  },
  capsule: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 9999,
    borderWidth: 1,
    padding: 5,
    position: 'relative',
  },
  activePill: {
    position: 'absolute',
    left: 5,
    top: 5,
    bottom: 5,
    borderRadius: 9999,
  },
  tabItem: {
    flex: 1,
    minHeight: 50,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 3,
    zIndex: 1,
  },
  tabLabel: {
    fontSize: 11,
  },
});
