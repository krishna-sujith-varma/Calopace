/**
 * Calopace Design System Tokens
 * Single source of truth for all colors, spacing, borders, and typography.
 */

export const darkTokens = {
  bg: {
    baseStart: '#0B0E14',
    baseEnd: '#121620',
    elevated: '#161B26',
    card: 'rgba(255, 255, 255, 0.06)',
    cardBorder: 'rgba(255, 255, 255, 0.10)',
    surfaceTranslucent: 'rgba(255, 255, 255, 0.05)',
  },
  text: {
    primary: '#FFFFFF',
    secondary: '#94A3B8',
    muted: '#64748B',
    inverse: '#0B0E14',
  },
  accent: {
    steps: '#D4FB44', // Neon lime
    calories: '#FF6B35', // Warm orange
    water: '#00C2FF', // Hydro cyan
    progress: '#00E676', // Emerald
    amber: '#FFB800', // Warning / gentle notice
  },
  macro: {
    protein: '#8B7CFF', // Purple
    carbs: '#FFB800', // Gold
    fat: '#FF5C8A', // Rose
  },
  status: {
    success: '#00E676',
    warning: '#FFB800',
    error: '#FF4D4D',
  },
} as const;

export const lightTokens = {
  bg: {
    baseStart: '#F8FAFC',
    baseEnd: '#F1F5F9',
    elevated: '#FFFFFF',
    card: 'rgba(255, 255, 255, 0.90)',
    cardBorder: 'rgba(0, 0, 0, 0.08)',
    surfaceTranslucent: 'rgba(0, 0, 0, 0.03)',
  },
  text: {
    primary: '#0F172A',
    secondary: '#475569',
    muted: '#94A3B8',
    inverse: '#FFFFFF',
  },
  accent: {
    steps: '#5A7D00', // Darker lime for contrast (>= 4.5:1 on white)
    calories: '#D84918',
    water: '#0083B0',
    progress: '#008A45',
    amber: '#B8860B',
  },
  macro: {
    protein: '#6351DE',
    carbs: '#B8860B',
    fat: '#D6225B',
  },
  status: {
    success: '#008A45',
    warning: '#B8860B',
    error: '#D32F2F',
  },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
} as const;

export const radius = {
  sm: 8,
  md: 14,
  lg: 20,
  card: 22,
  pill: 9999,
} as const;

export type ThemeTokens = typeof darkTokens;
