import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import { useTheme } from '@/theme';

export type AvatarVariant = 'male' | 'female' | 'neutral';

export function resolveAvatarVariant(
  sex?: string | null,
  override?: AvatarVariant | null,
): AvatarVariant {
  if (override === 'male' || override === 'female' || override === 'neutral') {
    return override;
  }
  if (sex === 'male') return 'male';
  if (sex === 'female') return 'female';
  return 'neutral';
}

interface ProfileAvatarProps {
  size?: number;
  variant?: AvatarVariant;
  initials?: string;
}

/**
 * Clean, natural minimalist profile avatar mockup (0 bytes Supabase Storage, works offline).
 * Designed like native iOS/Material contact silhouettes — no photos, no AI-generated faces.
 */
export const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  size = 44,
  variant = 'neutral',
  initials = 'CP',
}) => {
  const { colors, typography, isDark } = useTheme();
  const gradId = React.useId().replace(/[^a-zA-Z0-9_-]/g, '');

  const bgTop = isDark ? colors.surfaceHigh : colors.surfaceContainer;
  const bgBottom = isDark ? colors.sapphireDeep : colors.surfaceHighest;
  const fgColor = isDark ? colors.sapphireIce : colors.sapphireCobalt;

  if (variant === 'neutral') {
    return (
      <View
        style={[
          styles.circle,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.secondaryContainer,
            borderColor: colors.glassBorderHighlight,
          },
        ]}
      >
        <Text
          style={[
            typography.labelLg,
            {
              color: colors.onPrimaryContainer,
              fontWeight: '700',
              fontSize: Math.max(12, Math.round(size * 0.34)),
            },
          ]}
        >
          {initials.slice(0, 2).toUpperCase() || 'CP'}
        </Text>
      </View>
    );
  }

  return (
    <View
      style={[
        styles.circle,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          borderColor: colors.glassBorderHighlight,
          overflow: 'hidden',
        },
      ]}
    >
      <Svg width={size} height={size} viewBox="0 0 64 64">
        <Defs>
          <LinearGradient id={`av-${gradId}`} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={bgTop} />
            <Stop offset="100%" stopColor={bgBottom} />
          </LinearGradient>
        </Defs>
        <Circle cx="32" cy="32" r="32" fill={`url(#av-${gradId})`} />
        {variant === 'male' ? (
          <>
            {/* Natural short-hair minimalist silhouette */}
            <Circle cx="32" cy="24" r="10.5" fill={fgColor} fillOpacity={0.92} />
            <Path
              d="M12.5 58c2.2-10.5 9.8-17 19.5-17s17.3 6.5 19.5 17"
              fill={fgColor}
              fillOpacity={0.92}
            />
          </>
        ) : (
          <>
            {/* Natural soft shoulder-length minimalist silhouette */}
            <Path
              d="M20 26c0-8.2 5.4-13.5 12-13.5S44 17.8 44 26c0 5.5-1.2 9.5-2.6 11.4H22.6C21.2 35.5 20 31.5 20 26z"
              fill={fgColor}
              fillOpacity={0.86}
            />
            <Circle cx="32" cy="24" r="9.2" fill={fgColor} fillOpacity={0.96} />
            <Path
              d="M15.5 58c2.4-9.8 8.8-15.6 16.5-15.6S46.1 48.2 48.5 58"
              fill={fgColor}
              fillOpacity={0.92}
            />
          </>
        )}
      </Svg>
    </View>
  );
};

const styles = StyleSheet.create({
  circle: {
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
