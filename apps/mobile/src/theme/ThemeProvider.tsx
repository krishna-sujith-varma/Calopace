import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AccessibilityInfo, Platform, useColorScheme } from 'react-native';
import { colors, fonts, radius, spacing, typography, type ThemePalette } from './tokens';

export type ThemeMode = 'system' | 'dark' | 'light';
export type VisualEffectsMode = 'auto' | 'reduced';
export type GlassTier = 'blur' | 'translucent' | 'capsule' | 'solid';

export interface ThemeContextValue {
  themeMode: ThemeMode;
  setThemeMode: (mode: ThemeMode) => void;
  visualEffects: VisualEffectsMode;
  setVisualEffects: (mode: VisualEffectsMode) => void;
  isDark: boolean;
  colors: ThemePalette;
  fonts: typeof fonts;
  typography: typeof typography;
  spacing: typeof spacing;
  radius: typeof radius;
  reduceMotion: boolean;
  reduceTransparency: boolean;
  resolveGlassTier: (requested: GlassTier) => GlassTier;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export const ThemeProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const systemScheme = useColorScheme();
  const [themeMode, setThemeMode] = useState<ThemeMode>('dark');
  const [visualEffects, setVisualEffects] = useState<VisualEffectsMode>('auto');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [osReduceTransparency, setOsReduceTransparency] = useState(false);

  useEffect(() => {
    let mounted = true;

    void AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (mounted) setReduceMotion(Boolean(enabled));
      })
      .catch(() => {});

    if (typeof AccessibilityInfo.isReduceTransparencyEnabled === 'function') {
      void AccessibilityInfo.isReduceTransparencyEnabled()
        .then((enabled) => {
          if (mounted) setOsReduceTransparency(Boolean(enabled));
        })
        .catch(() => {});
    }

    const motionSub = AccessibilityInfo.addEventListener('reduceMotionChanged', (enabled) => {
      setReduceMotion(Boolean(enabled));
    });
    const transSub = AccessibilityInfo.addEventListener('reduceTransparencyChanged', (enabled) => {
      setOsReduceTransparency(Boolean(enabled));
    });

    return () => {
      mounted = false;
      motionSub.remove();
      transSub.remove();
    };
  }, []);

  const isDark = themeMode === 'system' ? systemScheme !== 'light' : themeMode === 'dark';
  const reduceTransparency = osReduceTransparency || visualEffects === 'reduced';

  const value = useMemo<ThemeContextValue>(() => {
    const activeColors = isDark ? colors.dark : colors.light;

    const resolveGlassTier = (requested: GlassTier): GlassTier => {
      if (reduceTransparency) return 'solid';
      if (
        requested === 'blur' &&
        Platform.OS === 'android' &&
        typeof Platform.Version === 'number' &&
        Platform.Version < 31
      ) {
        return 'solid';
      }
      return requested;
    };

    return {
      themeMode,
      setThemeMode,
      visualEffects,
      setVisualEffects,
      isDark,
      colors: activeColors,
      fonts,
      typography,
      spacing,
      radius,
      reduceMotion,
      reduceTransparency,
      resolveGlassTier,
    };
  }, [themeMode, visualEffects, isDark, reduceMotion, reduceTransparency]);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
};

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    return {
      themeMode: 'dark',
      setThemeMode: () => {},
      visualEffects: 'auto',
      setVisualEffects: () => {},
      isDark: true,
      colors: colors.dark,
      fonts,
      typography,
      spacing,
      radius,
      reduceMotion: false,
      reduceTransparency: false,
      resolveGlassTier: (t) => t,
    };
  }
  return ctx;
}
