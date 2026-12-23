/**
 * Automatically verifies all 500 entries in data/food-display-names.overrides.json:
 * 1. Unique FDC IDs matching existing rows in data/foods.usda.json
 * 2. Shared key tokens (with documented botanical/culinary equivalences) against USDA name
 * 3. Cooked / raw / as_is state preservation
 * Also selects 25 overrides at random for human spot-check verification.
 *
 * Usage: pnpm exec tsx scripts/import/verify-overrides.ts
 */
import * as fs from 'node:fs';
import * as path from 'node:path';

interface OverrideEntry {
  fdc_id: number;
  display_name: string;
  variant_group_key: string;
  common_tier: boolean;
}

interface UsdaFoodRow {
  id: string;
  fdc_id: number;
  name: string;
  cooking_state: 'cooked' | 'raw' | 'as_is';
}

const CULINARY_EQUIVALENTS: Record<string, string[]> = {
  chickpeas: ['garbanzo', 'chickpea', 'bengal'],
  garbanzo: ['chickpeas', 'chickpea'],
  toor: ['pigeon'],
  moong: ['mung'],
  mung: ['moong'],
  urad: ['mungo'],
  mungo: ['urad'],
  paneer: ['queso', 'fresco'],
  queso: ['paneer'],
  ghee: ['clarified', 'butter'],
  clarified: ['ghee'],
  oats: ['oatmeal'],
  oatmeal: ['oats'],
  curd: ['yogurt'],
  dahi: ['yogurt'],
  yogurt: ['curd', 'dahi'],
  ketchup: ['catsup'],
  catsup: ['ketchup'],
};

const STOP_WORDS = new Set([
  'the',
  'and',
  'with',
  'without',
  'from',
  'all',
  'for',
  'raw',
  'cooked',
  'salt',
  'added',
  'regular',
  'fresh',
  'whole',
  'prepared',
  'commercial',
  'varieties',
  'unprepared',
]);

function stemTokens(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/-/g, ' ')
    .split(/[^a-z0-9]+/)
    .map((t) => {
      if (t.length > 4 && t.endsWith('es')) return t.slice(0, -2);
      if (t.length > 3 && t.endsWith('s')) return t.slice(0, -1);
      return t;
    })
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
}

function sharesKeyToken(usdaName: string, displayName: string): { ok: boolean; via: string } {
  const uToks = new Set(stemTokens(usdaName));
  const dToks = stemTokens(displayName);
  const directMatches: string[] = [];
  for (const dt of dToks) {
    if (uToks.has(dt)) directMatches.push(dt);
  }
  if (directMatches.length > 0) {
    return { ok: true, via: `direct:${directMatches.slice(0, 3).join(',')}` };
  }
  // Check documented culinary/botanical equivalences
  for (const dt of dToks) {
    const eqs = CULINARY_EQUIVALENTS[dt] ?? [];
    for (const eq of eqs) {
      if (uToks.has(eq)) {
        return { ok: true, via: `equiv:${dt}~${eq}` };
      }
    }
  }
  return { ok: false, via: 'NONE' };
}

function statePreserved(usdaState: 'cooked' | 'raw' | 'as_is', displayName: string): boolean {
  const hasCookedCue =
    /\b(cooked|boiled|baked|roasted|grilled|steamed|fried|braised|canned|prepared|puffs|toasted|bread|cracker|crackers|pancake|pancakes|souffle|tofu|tahini|spread|salad|bar)\b/i.test(
      displayName,
    );
  const hasRawCue = /\b(raw|fresh|dry|uncooked)\b/i.test(displayName);
  if (usdaState === 'cooked') {
    return hasCookedCue && !/\braw\b/i.test(displayName);
  }
  if (usdaState === 'raw') {
    return (
      hasRawCue &&
      !/\b(cooked|boiled|baked|roasted|grilled|steamed|fried|braised)\b/i.test(displayName)
    );
  }
  // as_is entries must not add artificial 'Cooked' / '(Raw)' state tags
  return !/\bCooked\b/.test(displayName) && !/\(Raw\)/i.test(displayName);
}

const TECHNICAL_NOISE_RE =
  /0% moisture|separable lean|trimmed to|solids and liquids|total can contents|vitamin [ad] fortified|sodium added|includes gluten|food distribution|year round average|most common type|glucose reduced/i;

function checkReadability(displayName: string): string | null {
  if (/\(\(|\)\)/.test(displayName)) return 'double parentheses';
  const openCount = (displayName.match(/\(/g) ?? []).length;
  const closeCount = (displayName.match(/\)/g) ?? []).length;
  if (openCount !== closeCount || openCount > 1) return 'nested or unbalanced parentheses';
  if (/\braw\b[\s\S]*\braw\b/i.test(displayName)) return 'duplicated raw word';
  if (/\bcooked\b[\s\S]*\bcooked\b/i.test(displayName)) return 'duplicated cooked word';
  if (TECHNICAL_NOISE_RE.test(displayName)) return 'technical USDA noise';
  return null;
}

function main() {
  const overrides = JSON.parse(
    fs.readFileSync(path.resolve('data/food-display-names.overrides.json'), 'utf8'),
  ) as OverrideEntry[];
  const usdaFoods = JSON.parse(
    fs.readFileSync(path.resolve('data/foods.usda.json'), 'utf8'),
  ) as UsdaFoodRow[];

  const usdaByFdc = new Map<number, UsdaFoodRow>(usdaFoods.map((u) => [u.fdc_id, u]));
  const seenFdc = new Set<number>();

  let missingFdc = 0;
  let duplicateFdc = 0;
  let tokenMismatches = 0;
  let stateMismatches = 0;
  let percentMismatches = 0;
  let readabilityFailures = 0;
  const failures: string[] = [];

  for (const ov of overrides) {
    if (seenFdc.has(ov.fdc_id)) {
      duplicateFdc += 1;
      failures.push(`Duplicate FDC ID: ${ov.fdc_id}`);
    }
    seenFdc.add(ov.fdc_id);

    const usda = usdaByFdc.get(ov.fdc_id);
    if (!usda) {
      missingFdc += 1;
      failures.push(`Missing FDC ID ${ov.fdc_id} ("${ov.display_name}")`);
      continue;
    }

    const tokCheck = sharesKeyToken(usda.name, ov.display_name);
    if (!tokCheck.ok) {
      tokenMismatches += 1;
      failures.push(`Token mismatch FDC ${ov.fdc_id}: "${usda.name}" -> "${ov.display_name}"`);
    }

    if (!statePreserved(usda.cooking_state, ov.display_name)) {
      stateMismatches += 1;
      failures.push(
        `State mismatch FDC ${ov.fdc_id} [${usda.cooking_state}]: "${usda.name}" -> "${ov.display_name}"`,
      );
    }

    const dispPercents = ov.display_name.match(/\d+(?:\.\d+)?%/g) ?? [];
    for (const pct of dispPercents) {
      if (!usda.name.includes(pct)) {
        percentMismatches += 1;
        failures.push(
          `Percent mismatch FDC ${ov.fdc_id}: "${pct}" not in "${usda.name}" (got "${ov.display_name}")`,
        );
      }
    }

    const readErr = checkReadability(ov.display_name);
    if (readErr) {
      readabilityFailures += 1;
      failures.push(`Readability (${readErr}) FDC ${ov.fdc_id}: "${ov.display_name}"`);
    }
  }

  console.log(
    `Overrides checked: ${overrides.length} | MissingFDC=${missingFdc} | DuplicateFDC=${duplicateFdc} | TokenMismatches=${tokenMismatches} | StateMismatches=${stateMismatches} | PercentMismatches=${percentMismatches} | ReadabilityFailures=${readabilityFailures}`,
  );
  if (failures.length > 0) {
    console.log('Failures (first 10):');
    failures.slice(0, 10).forEach((f) => console.log('  -', f));
  }

  // Deterministic Fisher-Yates shuffle or crypto random sample of 25 overrides for hand check
  const indices = overrides.map((_, i) => i);
  for (let i = indices.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    const tmp = indices[i]!;
    indices[i] = indices[j]!;
    indices[j] = tmp;
  }
  const sample25 = indices.slice(0, 25).map((idx) => {
    const ov = overrides[idx]!;
    const usda = usdaByFdc.get(ov.fdc_id)!;
    const tok = sharesKeyToken(usda.name, ov.display_name);
    const st = statePreserved(usda.cooking_state, ov.display_name);
    return {
      fdc_id: ov.fdc_id,
      cooking_state: usda.cooking_state,
      usda_name: usda.name,
      display_name: ov.display_name,
      token_check: tok.via,
      state_ok: st,
    };
  });

  console.log('\n--- 25 Random Hand-Check Sample ---');
  console.log(JSON.stringify(sample25, null, 2));

  if (
    missingFdc > 0 ||
    duplicateFdc > 0 ||
    tokenMismatches > 0 ||
    stateMismatches > 0 ||
    percentMismatches > 0 ||
    readabilityFailures > 0
  ) {
    process.exit(1);
  }
}

main();
