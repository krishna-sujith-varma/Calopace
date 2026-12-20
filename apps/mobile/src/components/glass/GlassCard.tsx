import React from 'react';
import { StyleSheet, View, Text, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { GlassSurface, type GlassTier } from './GlassSurface';
import { useTheme } from '../../theme';

export interface GlassCardProps {
  children?: React.ReactNode;
  tier?: GlassTier;
  title?: string;
  subtitle?: string;
  badge?: string;
  icon?: React.ReactNode;
  rightAction?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  titleStyle?: StyleProp<TextStyle>;
  testID?: string;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  tier = 'translucent',
  title,
  subtitle,
  badge,
  icon,
  rightAction,
  style,
  contentStyle,
  titleStyle,
  testID,
}) => {
  const { colors, spacing, typography, radius } = useTheme();
  const hasHeader = Boolean(title || icon || badge || rightAction);

  return (
    <GlassSurface
      testID={testID}
      tier={tier}
      style={style}
      contentStyle={[{ padding: spacing.md }, contentStyle]}
    >
      {hasHeader && (
        <View style={[styles.header, { marginBottom: spacing.sm }]}>
          <View style={[styles.titleGroup, { gap: spacing.sm }]}>
            {icon && <View style={styles.iconContainer}>{icon}</View>}
            <View>
              {title && (
                <Text style={[typography.titleMd, { color: colors.textPrimary }, titleStyle]}>
                  {title}
                </Text>
              )}
              {subtitle && (
                <Text style={[typography.bodySm, { color: colors.textMuted, marginTop: 2 }]}>
                  {subtitle}
                </Text>
              )}
            </View>
          </View>
          <View style={[styles.actionGroup, { gap: spacing.sm }]}>
            {badge && (
              <View
                style={[
                  styles.badgeContainer,
                  { backgroundColor: colors.overlayPill, borderRadius: radius.pill },
                ]}
              >
                <Text
                  style={[typography.labelSm, { color: colors.textSecondary, fontWeight: '600' }]}
                >
                  {badge}
                </Text>
              </View>
            )}
            {rightAction}
          </View>
        </View>
      )}
      {children}
    </GlassSurface>
  );
};

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  badgeContainer: {
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
});
