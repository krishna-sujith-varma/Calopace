/**
 * Calopace Design System Tokens
 * Ported directly from Google Stitch specifications and Brand Single Source of Truth.
 */

export const colors = {
  dark: {
    // Backgrounds & Gradients
    bgStart: '#070B14',
    bgEnd: '#0E1629',
    surface: '#0F131D',
    surfaceLow: '#171B26',
    surfaceContainer: '#1B1F2A',
    surfaceHigh: '#262A34',
    surfaceHighest: '#313540',

    // Glass Surfaces
    glassBlur: 'rgba(23, 27, 38, 0.85)',
    glassTranslucent: 'rgba(255, 255, 255, 0.05)',
    glassSolid: '#0F131D',
    glassBorder: 'rgba(255, 255, 255, 0.10)',
    glassBorderHighlight: 'rgba(255, 255, 255, 0.16)',

    // Primaries & Accents
    primary: '#618BFF',
    primaryContainer: '#2563EB',
    onPrimary: '#00174B',
    onPrimaryContainer: '#FFFFFF',

    secondary: '#FFB59D',
    secondaryContainer: '#B83900',
    onSecondary: '#5D1900',

    tertiary: '#75D1FF',
    tertiaryContainer: '#C2E8FF',

    outline: '#8D90A0',
    outlineVariant: '#434655',

    // Calopace Functional Metrics
    calories: '#FF6B35', // Warm orange
    water: '#00C2FF', // Hydro cyan
    progress: '#00E676', // Emerald
    steps: '#2563EB', // Stitch Blue
    stepsNeon: '#D4FB44', // Neon lime accent

    // Macros
    macroProtein: '#8B7CFF', // Soft Purple
    macroCarbs: '#FFB800', // Gold
    macroFat: '#FF5C8A', // Coral Pink

    // Text & Content
    textPrimary: '#FFFFFF',
    textSecondary: '#DFE2F0',
    textMuted: '#8D90A0',
    textDim: '#434655',

    // Status
    success: '#00E676',
    warning: '#FFB800',
    error: '#FFB4AB',
    errorContainer: '#93000A',
  },
  light: {
    bgStart: '#FAF8FF',
    bgEnd: '#EBEDFC',
    surface: '#FAF8FF',
    surfaceLow: '#F1F3FF',
    surfaceContainer: '#EBEDFC',
    surfaceHigh: '#E5E7F6',
    surfaceHighest: '#DFE2F0',

    glassBlur: 'rgba(255, 255, 255, 0.88)',
    glassTranslucent: 'rgba(0, 0, 0, 0.03)',
    glassSolid: '#FFFFFF',
    glassBorder: 'rgba(0, 0, 0, 0.08)',
    glassBorderHighlight: 'rgba(0, 0, 0, 0.12)',

    primary: '#004AC6',
    primaryContainer: '#2563EB',
    onPrimary: '#FFFFFF',
    onPrimaryContainer: '#EEEFFF',

    secondary: '#AB3500',
    secondaryContainer: '#FE6A34',
    onSecondary: '#FFFFFF',

    tertiary: '#006688',
    tertiaryContainer: '#D6EFFF',

    outline: '#737686',
    outlineVariant: '#C3C6D7',

    calories: '#D84918',
    water: '#0083B0',
    progress: '#008A45',
    steps: '#2563EB',
    stepsNeon: '#5A7D00',

    macroProtein: '#5A49CB',
    macroCarbs: '#7C5800',
    macroFat: '#B32053',

    textPrimary: '#171B26',
    textSecondary: '#434655',
    textMuted: '#737686',
    textDim: '#C3C6D7',

    success: '#008A45',
    warning: '#7C5800',
    error: '#BA1A1A',
    errorContainer: '#FFDAD6',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  gutter12: 12,
  md: 16,
  pageMargin: 16,
  section: 24,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const radius = {
  xs: 4,
  sm: 8,
  md: 14,
  lg: 16,
  xl: 20,
  card: 22,
  xxl: 24,
  pill: 9999,
} as const;

export const typography = {
  displayLg: {
    fontSize: 32,
    lineHeight: 36,
    letterSpacing: -0.5,
    fontWeight: '800' as const,
  },
  headlineLg: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.4,
    fontWeight: '700' as const,
  },
  headlineMd: {
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.25,
    fontWeight: '700' as const,
  },
  titleLg: {
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.15,
    fontWeight: '700' as const,
  },
  titleMd: {
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600' as const,
  },
  bodyLg: {
    fontSize: 16,
    lineHeight: 24,
    fontWeight: '400' as const,
  },
  bodyMd: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400' as const,
  },
  bodySm: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '400' as const,
  },
  labelLg: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '600' as const,
  },
  labelMd: {
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500' as const,
  },
  labelSm: {
    fontSize: 11,
    lineHeight: 14,
    letterSpacing: 0.2,
    fontWeight: '500' as const,
  },
  monoMd: {
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
  },
} as const;

// Backward-compatible alias for existing consumers
export const darkTokens = {
  bg: {
    baseStart: colors.dark.bgStart,
    baseEnd: colors.dark.bgEnd,
    elevated: colors.dark.surfaceLow,
    card: colors.dark.glassTranslucent,
    cardBorder: colors.dark.glassBorder,
    surfaceTranslucent: colors.dark.glassTranslucent,
  },
  text: {
    primary: colors.dark.textPrimary,
    secondary: colors.dark.textSecondary,
    muted: colors.dark.textMuted,
    inverse: colors.dark.bgStart,
  },
  accent: {
    steps: colors.dark.stepsNeon,
    calories: colors.dark.calories,
    water: colors.dark.water,
    progress: colors.dark.progress,
    amber: colors.dark.macroCarbs,
  },
  macro: {
    protein: colors.dark.macroProtein,
    carbs: colors.dark.macroCarbs,
    fat: colors.dark.macroFat,
  },
  status: {
    success: colors.dark.success,
    warning: colors.dark.warning,
    error: colors.dark.error,
  },
} as const;

export const lightTokens = {
  bg: {
    baseStart: colors.light.bgStart,
    baseEnd: colors.light.bgEnd,
    elevated: colors.light.surface,
    card: colors.light.glassTranslucent,
    cardBorder: colors.light.glassBorder,
    surfaceTranslucent: colors.light.glassTranslucent,
  },
  text: {
    primary: colors.light.textPrimary,
    secondary: colors.light.textSecondary,
    muted: colors.light.textMuted,
    inverse: colors.light.bgStart,
  },
  accent: {
    steps: colors.light.stepsNeon,
    calories: colors.light.calories,
    water: colors.light.water,
    progress: colors.light.progress,
    amber: colors.light.macroCarbs,
  },
  macro: {
    protein: colors.light.macroProtein,
    carbs: colors.light.macroCarbs,
    fat: colors.light.macroFat,
  },
  status: {
    success: colors.light.success,
    warning: colors.light.warning,
    error: colors.light.error,
  },
} as const;

export type ThemeTokens = typeof darkTokens;
