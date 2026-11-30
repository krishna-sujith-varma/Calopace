import React from 'react';
import { Text, type TextProps, type TextStyle } from 'react-native';
import { useTheme, type typography as typoType } from '../../theme';

export type TextVariant = keyof typeof typoType;

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  tone?: 'primary' | 'secondary' | 'muted' | 'accent' | 'error';
  tabular?: boolean;
}

export const AppText: React.FC<AppTextProps> = ({
  variant = 'bodyMd',
  tone = 'primary',
  tabular = false,
  style,
  children,
  ...rest
}) => {
  const { colors, fonts, typography } = useTheme();
  const colorMap = {
    primary: colors.textPrimary,
    secondary: colors.textSecondary,
    muted: colors.textMuted,
    accent: colors.primary,
    error: colors.error,
  } as const;

  const fontFamily =
    variant === 'displayLg'
      ? fonts.display
      : variant.startsWith('headline')
        ? fonts.headline
        : variant.startsWith('title')
          ? fonts.title
          : variant.startsWith('label')
            ? fonts.label
            : fonts.body;

  const extraStyle: TextStyle = {
    color: colorMap[tone],
    fontFamily,
    ...(tabular ? { fontVariant: ['tabular-nums'] } : {}),
  };

  return (
    <Text style={[typography[variant], extraStyle, style]} {...rest}>
      {children}
    </Text>
  );
};
