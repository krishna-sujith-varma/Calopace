import { colors } from '../apps/mobile/src/theme/tokens.js';

/**
 * WCAG 2.1 Contrast Verification Script
 * Enforces >= 4.5:1 for normal text/labels and >= 3.0:1 for large numbers/UI accents
 * across both Dark and Light Sapphire palettes in apps/mobile/src/theme/tokens.ts.
 */
function parseHex(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.slice(0, 6);
  const num = parseInt(full, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function luminance([r, g, b]: [number, number, number]): number {
  const srgb = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * srgb[0]! + 0.7152 * srgb[1]! + 0.0722 * srgb[2]!;
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = luminance(parseHex(fgHex));
  const l2 = luminance(parseHex(bgHex));
  const brightest = Math.max(l1, l2);
  const darkest = Math.min(l1, l2);
  return (brightest + 0.05) / (darkest + 0.05);
}

const dark = colors.dark;
const light = colors.light;

const checks = [
  // Dark mode
  { label: 'Dark primary text on bgStart', fg: dark.textPrimary, bg: dark.bgStart, min: 4.5 },
  { label: 'Dark secondary text on bgStart', fg: dark.textSecondary, bg: dark.bgStart, min: 4.5 },
  {
    label: 'Dark primary text on surfaceContainer',
    fg: dark.textPrimary,
    bg: dark.surfaceContainer,
    min: 4.5,
  },
  {
    label: 'Dark muted/outline text on surfaceContainer',
    fg: dark.outline,
    bg: dark.surfaceContainer,
    min: 4.5,
  },
  {
    label: 'Dark primary accent on surfaceContainer',
    fg: dark.primary,
    bg: dark.surfaceContainer,
    min: 3.0,
  },
  {
    label: 'Dark sapphireIce on sapphireDeep',
    fg: dark.sapphireIce,
    bg: dark.sapphireDeep,
    min: 4.5,
  },
  { label: 'Dark error text on bgStart', fg: dark.error, bg: dark.bgStart, min: 4.5 },
  { label: 'Dark onPrimary text on primary', fg: dark.onPrimary, bg: dark.primary, min: 4.5 },

  // Light mode
  { label: 'Light primary text on bgStart', fg: light.textPrimary, bg: light.bgStart, min: 4.5 },
  {
    label: 'Light secondary text on surfaceLow',
    fg: light.textSecondary,
    bg: light.surfaceLow,
    min: 4.5,
  },
  { label: 'Light muted text on surfaceLow', fg: light.textMuted, bg: light.surfaceLow, min: 4.5 },
  {
    label: 'Light primary accent on surfaceLow',
    fg: light.primary,
    bg: light.surfaceLow,
    min: 4.5,
  },
  {
    label: 'Light calories accent on surfaceLow',
    fg: light.calories,
    bg: light.surfaceLow,
    min: 4.5,
  },
  { label: 'Light water accent on surfaceLow', fg: light.water, bg: light.surfaceLow, min: 4.5 },
  { label: 'Light error text on bgStart', fg: light.error, bg: light.bgStart, min: 4.5 },
  { label: 'Light onPrimary text on primary', fg: light.onPrimary, bg: light.primary, min: 4.5 },
];

let failed = false;
console.log('Calopace WCAG Contrast Check (Dark & Light Sapphire Palettes)');
for (const c of checks) {
  const ratio = contrastRatio(c.fg, c.bg);
  const ok = ratio >= c.min;
  if (!ok) failed = true;
  console.log(
    `${ok ? 'PASS' : 'FAIL'} | ${ratio.toFixed(2)}:1 (min ${c.min}:1) | ${c.label} (${c.fg} on ${c.bg})`,
  );
}

if (failed) {
  console.error(
    '\nContrast check failed. Adjust failing color tokens in apps/mobile/src/theme/tokens.ts.',
  );
  process.exit(1);
}
console.log('\nAll 16 contrast checks passed.');
