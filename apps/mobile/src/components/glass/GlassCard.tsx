import React from 'react';
import { StyleSheet, View, Text, StyleProp, ViewStyle, TextStyle } from 'react-native';
import { GlassSurface, GlassTier } from './GlassSurface';
import { colors, spacing, typography } from '../../theme/tokens';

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
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  tier = 'blur',
  title,
  subtitle,
  badge,
  icon,
  rightAction,
  style,
  contentStyle,
  titleStyle,
}) => {
  const hasHeader = Boolean(title || icon || badge || rightAction);

  return (
    <GlassSurface tier={tier} style={style} contentStyle={[styles.content, contentStyle]}>
      {hasHeader && (
        <View style={styles.header}>
          <View style={styles.titleGroup}>
            {icon && <View style={styles.iconContainer}>{icon}</View>}
            <View>
              {title && <Text style={[styles.title, titleStyle]}>{title}</Text>}
              {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            </View>
          </View>
          <View style={styles.actionGroup}>
            {badge && (
              <View style={styles.badgeContainer}>
                <Text style={styles.badgeText}>{badge}</Text>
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
  content: {
    padding: spacing.md,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  titleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  iconContainer: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    ...typography.titleMd,
    color: colors.dark.textPrimary,
  },
  subtitle: {
    ...typography.bodySm,
    color: colors.dark.textMuted,
    marginTop: 2,
  },
  actionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  badgeContainer: {
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 9999,
    backgroundColor: 'rgba(255, 255, 255, 0.10)',
  },
  badgeText: {
    ...typography.labelSm,
    color: colors.dark.textSecondary,
    fontWeight: '600',
  },
});
