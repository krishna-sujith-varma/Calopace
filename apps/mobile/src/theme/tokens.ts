/**
 * Calopace Design System Tokens — ZIR TECH Sapphire Palette
 * Single source of truth for all colors, fonts, typography, spacing, and radii.
 * No hex literals are permitted outside apps/mobile/src/theme/.
 */

export const sapphire = {
  deep: '#03195b',
  cobalt: '#0b2cb1',
  electric: '#1951fc',
  azure: '#3781fc',
  ice: '#cbe9fd',
} as const;

export const fonts = {
  display: 'PlusJakartaSans_800ExtraBold',
  headline: 'PlusJakartaSans_700Bold',
  title: 'PlusJakartaSans_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  label: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
} as const;

export interface ThemePalette {
  sapphireDeep: string;
  sapphireCobalt: string;
  sapphireElectric: string;
  sapphireAzure: string;
  sapphireIce: string;

  bgStart: string;
  bgEnd: string;
  surface: string;
  surfaceLow: string;
  surfaceContainer: string;
  surfaceHigh: string;
  surfaceHighest: string;

  glassBlur: string;
  glassTranslucent: string;
  glassCapsule: string;
  glassSolid: string;
  glassBorder: string;
  glassBorderHighlight: string;
  tabBarBackground: string;
  tabBarBorder: string;
  tabActivePill: string;
  modalBackdrop: string;
  divider: string;
  overlayPill: string;
  tickInactive: string;

  primary: string;
  primaryContainer: string;
  onPrimary: string;
  onPrimaryContainer: string;

  secondary: string;
  secondaryContainer: string;
  onSecondary: string;

  tertiary: string;
  tertiaryContainer: string;

  outline: string;
  outlineVariant: string;

  calories: string;
  water: string;
  progress: string;
  steps: string;
  stepsNeon: string;

  macroProtein: string;
  macroProteinBg: string;
  macroCarbs: string;
  macroCarbsBg: string;
  macroFat: string;
  macroFatBg: string;

  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  textDim: string;
  textInverse: string;

  success: string;
  warning: string;
  error: string;
  errorContainer: string;
  errorSubtleBg: string;

  ctaSurface: string;
  ctaText: string;
  ctaIconBg: string;
  ctaIconFg: string;

  chipActiveBg: string;
  chipActiveBorder: string;
  chipInactiveBg: string;
  chipInactiveBorder: string;
}

export const colors: {
  sapphire: typeof sapphire;
  dark: ThemePalette;
  light: ThemePalette;
} = {
  sapphire,
  dark: {
    sapphireDeep: sapphire.deep,
    sapphireCobalt: sapphire.cobalt,
    sapphireElectric: sapphire.electric,
    sapphireAzure: sapphire.azure,
    sapphireIce: sapphire.ice,

    bgStart: '#06080E',
    bgEnd: '#0D1322',
    surface: '#0A0D16',
    surfaceLow: '#101522',
    surfaceContainer: '#141A29',
    surfaceHigh: '#1B2336',
    surfaceHighest: '#232D45',

    glassBlur: 'rgba(20, 26, 41, 0.72)',
    glassTranslucent: 'rgba(20, 26, 41, 0.58)',
    glassCapsule: 'rgba(255, 255, 255, 0.10)',
    glassSolid: '#141A29',
    glassBorder: 'rgba(255, 255, 255, 0.14)',
    glassBorderHighlight: 'rgba(203, 233, 253, 0.28)',
    tabBarBackground: 'rgba(6, 8, 14, 0.92)',
    tabBarBorder: 'rgba(203, 233, 253, 0.16)',
    tabActivePill: '#334155',
    modalBackdrop: 'rgba(6, 8, 14, 0.75)',
    divider: 'rgba(255, 255, 255, 0.08)',
    overlayPill: 'rgba(25, 81, 252, 0.28)',
    tickInactive: '#1E336E',

    primary: '#2563EB',
    primaryContainer: '#1E40AF',
    onPrimary: '#FFFFFF',
    onPrimaryContainer: '#FFFFFF',

    secondary: '#cbe9fd',
    secondaryContainer: '#0b2cb1',
    onSecondary: '#03195b',

    tertiary: '#cbe9fd',
    tertiaryContainer: '#0b2cb1',

    outline: '#94A3B8',
    outlineVariant: '#28334D',

    calories: '#2563EB',
    water: '#93C5FD',
    progress: '#10B981',
    steps: '#1D4ED8',
    stepsNeon: '#93C5FD',

    macroProtein: '#C7BFFF',
    macroProteinBg: 'rgba(66, 45, 178, 0.55)',
    macroCarbs: '#3781fc',
    macroCarbsBg: 'rgba(55, 129, 252, 0.25)',
    macroFat: '#cbe9fd',
    macroFatBg: 'rgba(203, 233, 253, 0.20)',

    textPrimary: '#FFFFFF',
    textSecondary: '#CBD5E1',
    textMuted: '#94A3B8',
    textDim: '#28334D',
    textInverse: '#06080E',

    success: '#00E475',
    warning: '#60A5FA',
    error: '#FFB4AB',
    errorContainer: '#93000A',
    errorSubtleBg: 'rgba(147, 0, 10, 0.32)',

    ctaSurface: '#FFFFFF',
    ctaText: '#06080E',
    ctaIconBg: '#03195b',
    ctaIconFg: '#cbe9fd',

    chipActiveBg: 'rgba(255, 255, 255, 0.16)',
    chipActiveBorder: '#cbe9fd',
    chipInactiveBg: '#1B2336',
    chipInactiveBorder: 'rgba(255, 255, 255, 0.14)',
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
    surfaceContainer: '#FFFFFF',
    surfaceHigh: '#D8E7FE',
    surfaceHighest: '#CBE9FD',

    glassBlur: 'rgba(255, 255, 255, 0.90)',
    glassTranslucent: 'rgba(237, 244, 255, 0.86)',
    glassCapsule: 'rgba(216, 231, 254, 0.88)',
    glassSolid: '#FFFFFF',
    glassBorder: 'rgba(184, 199, 224, 0.70)',
    glassBorderHighlight: 'rgba(25, 81, 252, 0.28)',
    tabBarBackground: 'rgba(245, 249, 255, 0.94)',
    tabBarBorder: 'rgba(184, 199, 224, 0.65)',
    tabActivePill: '#D4DDE8',
    modalBackdrop: 'rgba(11, 18, 36, 0.45)',
    divider: 'rgba(11, 18, 36, 0.08)',
    overlayPill: 'rgba(11, 44, 177, 0.12)',
    tickInactive: '#B8C7E0',

    primary: '#0b2cb1',
    primaryContainer: '#1951fc',
    onPrimary: '#FFFFFF',
    onPrimaryContainer: '#FFFFFF',

    secondary: '#03195b',
    secondaryContainer: '#3781fc',
    onSecondary: '#FFFFFF',

    tertiary: '#006688',
    tertiaryContainer: '#cbe9fd',

    outline: '#515D78',
    outlineVariant: '#B8C7E0',

    calories: '#0b2cb1',
    water: '#005E80',
    progress: '#006D35',
    steps: '#1951fc',
    stepsNeon: '#0b2cb1',

    macroProtein: '#5A49CB',
    macroProteinBg: 'rgba(90, 73, 203, 0.14)',
    macroCarbs: '#0b2cb1',
    macroCarbsBg: 'rgba(11, 44, 177, 0.14)',
    macroFat: '#005E80',
    macroFatBg: 'rgba(0, 94, 128, 0.14)',

    textPrimary: '#0B1224',
    textSecondary: '#36415C',
    textMuted: '#515D78',
    textDim: '#B8C7E0',
    textInverse: '#FFFFFF',

    success: '#006D35',
    warning: '#0b2cb1',
    error: '#BA1A1A',
    errorContainer: '#FFDAD6',
    errorSubtleBg: 'rgba(255, 218, 214, 0.65)',

    ctaSurface: '#0B1224',
    ctaText: '#FFFFFF',
    ctaIconBg: '#cbe9fd',
    ctaIconFg: '#03195b',

    chipActiveBg: '#0b2cb1',
    chipActiveBorder: '#0b2cb1',
    chipInactiveBg: '#EDF4FF',
    chipInactiveBorder: '#B8C7E0',
  },
};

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
