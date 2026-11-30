/**
 * Calopace Design System Tokens — ZIR TECH Sapphire Palette
 * Ported directly from Google Stitch specifications and Brand Single Source of Truth.
 */

export const sapphire = {
  deep: '#03195b',
  cobalt: '#0b2cb1',
  electric: '#1951fc',
  azure: '#3781fc',
  ice: '#cbe9fd',
} as const;

export const colors = {
  sapphire,
  dark: {
    // Sapphire Core
    sapphireDeep: sapphire.deep,
    sapphireCobalt: sapphire.cobalt,
    sapphireElectric: sapphire.electric,
    sapphireAzure: sapphire.azure,
    sapphireIce: sapphire.ice,

    // Backgrounds & Gradients
    bgStart: '#06080E',
    bgEnd: '#0D1322',
    surface: '#0A0D16',
    surfaceLow: '#101522',
    surfaceContainer: '#141A29',
    surfaceHigh: '#1B2336',
    surfaceHighest: '#232D45',

    // Glass Surfaces (Sapphire Frosted System)
    glassBlur: 'rgba(20, 26, 41, 0.72)',
    glassTranslucent: 'rgba(20, 26, 41, 0.58)',
    glassCapsule: 'rgba(255, 255, 255, 0.10)',
    glassSolid: '#0A0D16',
    glassBorder: 'rgba(255, 255, 255, 0.14)',
    glassBorderHighlight: 'rgba(203, 233, 253, 0.28)',

    // Primaries & Accents
    primary: '#3781fc',
    primaryContainer: '#1951fc',
    onPrimary: '#06080E',
    onPrimaryContainer: '#FFFFFF',

    secondary: '#cbe9fd',
    secondaryContainer: '#0b2cb1',
    onSecondary: '#03195b',

    tertiary: '#cbe9fd',
    tertiaryContainer: '#0b2cb1',

    outline: '#94A3B8',
    outlineVariant: '#28334D',

    // Calopace Functional Metrics (Sapphire Unified)
    calories: '#3781fc', // Sapphire Azure arc & calorie accent
    water: '#cbe9fd', // Sapphire Ice
    progress: '#00E676', // Emerald positive delta
    steps: '#1951fc', // Electric Sapphire
    stepsNeon: '#cbe9fd', // Luminous Sapphire Ice

    // Macros
    macroProtein: '#C7BFFF', // Soft Luminous Violet
    macroCarbs: '#3781fc', // Sapphire Azure
    macroFat: '#cbe9fd', // Sapphire Ice

    // Text & Content
    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    textDim: '#28334D',

    // Status
    success: '#00E475',
    warning: '#3781fc',
    error: '#FFB4AB',
    errorContainer: '#93000A',
  },
  light: {
    sapphireDeep: sapphire.deep,
    sapphireCobalt: sapphire.cobalt,
    sapphireElectric: sapphire.electric,
    sapphireAzure: sapphire.azure,
    sapphireIce: sapphire.ice,

    bgStart: '#F5F9FF',
    bgEnd: '#E3EEFF',
    surface: '#F5F9FF',
    surfaceLow: '#EDF4FF',
    surfaceContainer: '#E3EEFF',
    surfaceHigh: '#D8E7FE',
    surfaceHighest: '#CBE9FD',

    glassBlur: 'rgba(255, 255, 255, 0.88)',
    glassTranslucent: 'rgba(237, 244, 255, 0.82)',
    glassCapsule: 'rgba(216, 231, 254, 0.85)',
    glassSolid: '#FFFFFF',
    glassBorder: 'rgba(184, 199, 224, 0.6)',
    glassBorderHighlight: 'rgba(25, 81, 252, 0.25)',

    primary: '#0b2cb1',
    primaryContainer: '#1951fc',
    onPrimary: '#FFFFFF',
    onPrimaryContainer: '#FFFFFF',

    secondary: '#03195b',
    secondaryContainer: '#3781fc',
    onSecondary: '#FFFFFF',

    tertiary: '#006688',
    tertiaryContainer: '#cbe9fd',

    outline: '#64708D',
    outlineVariant: '#B8C7E0',

    calories: '#1951fc',
    water: '#006688',
    progress: '#006D35',
    steps: '#1951fc',
    stepsNeon: '#0b2cb1',

    macroProtein: '#5A49CB',
    macroCarbs: '#0b2cb1',
    macroFat: '#006688',

    textPrimary: '#0B1224',
    textSecondary: '#36415C',
    textMuted: '#64708D',
    textDim: '#B8C7E0',

    success: '#006D35',
    warning: '#0b2cb1',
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
  card: 20,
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
    fontSize: 28,
    lineHeight: 34,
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
    fontSize: 12,
    lineHeight: 16,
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
