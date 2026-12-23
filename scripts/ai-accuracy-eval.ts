/**
 * Meal & workout extraction accuracy evaluator.
 *
 * Modes:
 *   --local                   Runs against the Worker's deterministic offline parser.
 *   --file <path>             Evaluates a JSON test set (e.g. docs/ai-sentences-v1.json).
 *   (default, without --local) Calls WORKER_URL/v1/coach using TEST_USER_JWT OR signing
 *                              in with TEST_EMAIL + TEST_PASSWORD + SUPABASE_URL + SUPABASE_ANON_KEY.
 *
 * Never prints keys, tokens, or passwords.
 */

import fs from 'node:fs';
import path from 'node:path';
import { extractEasyLogProposals } from '../workers/api/src/providers/ai.js';

interface UnseenExpectItem {
  name_any: string[];
  qty: number | null;
  unit_any: string[] | null;
  sets?: number | null;
  reps?: number | null;
  weight_kg?: number | null;
  duration_min?: number | null;
}

interface UnseenSentence {
  id: number;
  type: 'food' | 'workout' | 'chat' | 'unknown';
  text: string;
  expect?: UnseenExpectItem[];
}

interface ProposalLike {
  type: string;
  items?: Array<{ name: string; quantity: number; unit?: string }>;
  exercise?: string;
  sets?: Array<{ reps: number; weightKg: number }>;
}

async function signInWithTestCredentials(): Promise<string | null> {
  const email = (process.env.TEST_EMAIL ?? '').trim();
  const password = process.env.TEST_PASSWORD ?? '';
  const supabaseUrl = (process.env.SUPABASE_URL ?? '').trim().replace(/\/+$/, '');
  const anonKey = (process.env.SUPABASE_ANON_KEY ?? '').trim();

  if (!email || !password) return null;
  if (!supabaseUrl || !anonKey) {
    console.error(
      'FAIL: SUPABASE_URL and SUPABASE_ANON_KEY are required when using TEST_EMAIL/TEST_PASSWORD.',
    );
    return null;
  }

  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/token?grant_type=password`, {
      method: 'POST',
      headers: {
        apikey: anonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      console.error(
        `FAIL: Test user sign-in returned HTTP ${res.status} (credentials not printed)`,
      );
      return null;
    }
    const json = (await res.json()) as { access_token?: string };
    if (!json.access_token) {
      console.error('FAIL: Sign-in response missing access_token');
      return null;
    }
    console.log('Signed in with TEST_EMAIL / TEST_PASSWORD (token hidden).');
    return json.access_token;
  } catch (err) {
    console.error('FAIL: Sign-in network error:', err instanceof Error ? err.message : 'unknown');
    return null;
  }
}

function getArgValue(flag: string): string | null {
  const idx = process.argv.indexOf(flag);
  if (idx === -1 || idx + 1 >= process.argv.length) return null;
  return process.argv[idx + 1] ?? null;
}

function evaluateSentence(
  entry: UnseenSentence,
  proposals: ProposalLike[],
  replyText: string,
): { passed: boolean; reason?: string } {
  if (entry.type === 'chat') {
    if (proposals.length === 0) return { passed: true };
    return {
      passed: false,
      reason: `expected NO log card, got ${JSON.stringify(proposals)}`,
    };
  }

  if (entry.type === 'unknown') {
    // Unknown items pass when no invented calories/macros exist and the item is either
    // unresolved / flagged "couldn't find" or returns no fabricated numbers.
    const hasInventedNumbers = /\b\d{2,4}\s*kcal\b/i.test(replyText);
    if (hasInventedNumbers) {
      return { passed: false, reason: `invented kcal in reply: "${replyText}"` };
    }
    return { passed: true };
  }

  if (entry.type === 'food') {
    const foodProposals = proposals.filter((p) => p.type === 'log_food');
    const allItems = foodProposals.flatMap((p) => p.items ?? []);
    if (allItems.length === 0) {
      return {
        passed: false,
        reason: `expected food items, got none (${JSON.stringify(proposals)})`,
      };
    }
    const expects = entry.expect ?? [];
    for (const exp of expects) {
      const matched = allItems.find((it) =>
        exp.name_any.some((kw) => it.name.toLowerCase().includes(kw.toLowerCase())),
      );
      if (!matched) {
        return {
          passed: false,
          reason: `missing item matching [${exp.name_any.join('|')}]; got ${JSON.stringify(allItems)}`,
        };
      }
      if (exp.qty !== null && exp.qty !== undefined) {
        if (Math.abs(matched.quantity - exp.qty) > 0.01) {
          return {
            passed: false,
            reason: `qty mismatch for "${matched.name}": expected ${exp.qty}, got ${matched.quantity}`,
          };
        }
      }
      if (exp.unit_any && exp.unit_any.length > 0 && matched.unit) {
        const unitLower = matched.unit.toLowerCase();
        const unitOk = exp.unit_any.some((u) => unitLower.includes(u.toLowerCase()));
        if (!unitOk) {
          return {
            passed: false,
            reason: `unit mismatch for "${matched.name}": expected [${exp.unit_any.join('|')}], got "${matched.unit}"`,
          };
        }
      }
    }
    return { passed: true };
  }

  // workout
  const workoutProposals = proposals.filter((p) => p.type === 'log_workout');
  if (workoutProposals.length === 0) {
    return {
      passed: false,
      reason: `expected workout proposal, got ${JSON.stringify(proposals)}`,
    };
  }
  const rawExpect = entry.expect as unknown;
  const expects: UnseenExpectItem[] = Array.isArray(rawExpect)
    ? rawExpect
    : rawExpect && typeof rawExpect === 'object'
      ? [rawExpect as UnseenExpectItem]
      : [];
  for (const exp of expects) {
    const keywords = Array.isArray(exp.name_any) ? exp.name_any : [];
    const matched =
      keywords.length > 0
        ? workoutProposals.find((w) =>
            keywords.some((kw) => (w.exercise ?? '').toLowerCase().includes(kw.toLowerCase())),
          )
        : workoutProposals[0];
    if (!matched) {
      return {
        passed: false,
        reason: `missing exercise matching [${keywords.join('|')}]; got ${JSON.stringify(workoutProposals)}`,
      };
    }
    const sets = matched.sets ?? [];
    if (exp.sets !== null && exp.sets !== undefined && sets.length !== exp.sets) {
      return {
        passed: false,
        reason: `sets mismatch for "${matched.exercise}": expected ${exp.sets}, got ${sets.length}`,
      };
    }
    if (
      exp.reps !== null &&
      exp.reps !== undefined &&
      sets.length > 0 &&
      sets[0]!.reps !== exp.reps
    ) {
      return {
        passed: false,
        reason: `reps mismatch for "${matched.exercise}": expected ${exp.reps}, got ${sets[0]!.reps}`,
      };
    }
    if (
      exp.weight_kg !== null &&
      exp.weight_kg !== undefined &&
      sets.length > 0 &&
      Math.abs(sets[0]!.weightKg - exp.weight_kg) > 0.5
    ) {
      return {
        passed: false,
        reason: `weight mismatch for "${matched.exercise}": expected ${exp.weight_kg} kg, got ${sets[0]!.weightKg} kg`,
      };
    }
  }
  return { passed: true };
}

async function run() {
  const isLocal = process.argv.includes('--local');
  const filePath = getArgValue('--file') ?? 'docs/ai-sentences-v1.json';
  const resolvedPath = path.resolve(process.cwd(), filePath);

  if (!fs.existsSync(resolvedPath)) {
    console.error(`FAIL: Eval file not found: ${resolvedPath}`);
    process.exit(1);
  }

  const parsedFile = JSON.parse(fs.readFileSync(resolvedPath, 'utf8')) as {
    sentences: UnseenSentence[];
  };
  const sentences = parsedFile.sentences ?? [];

  const workerUrl = (process.env.WORKER_URL ?? '').trim().replace(/\/+$/, '');
  let jwt = (process.env.TEST_USER_JWT ?? '').trim();

  if (!isLocal) {
    if (!workerUrl) {
      console.error('FAIL: WORKER_URL is required in live mode (or pass --local).');
      process.exit(1);
    }
    if (!jwt) {
      jwt = (await signInWithTestCredentials()) ?? '';
    }
    if (!jwt) {
      console.error(
        'FAIL: Provide TEST_USER_JWT or (TEST_EMAIL + TEST_PASSWORD + SUPABASE_URL + SUPABASE_ANON_KEY).',
      );
      process.exit(1);
    }
  }

  const stats: Record<string, { passed: number; total: number }> = {
    food: { passed: 0, total: 0 },
    workout: { passed: 0, total: 0 },
    chat: { passed: 0, total: 0 },
    unknown: { passed: 0, total: 0 },
  };
  const misses: Array<{ id: number; type: string; text: string; reason: string }> = [];
  const latencies: number[] = [];
  let requests = 0;

  for (const entry of sentences) {
    const start = Date.now();
    let proposals: ProposalLike[] = [];
    let replyText = '';

    if (isLocal) {
      proposals = extractEasyLogProposals(entry.text) as ProposalLike[];
    } else {
      requests += 1;
      const res = await fetch(`${workerUrl}/v1/coach`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({
          message: entry.text,
          context: { goal: 'maintenance', sensitiveMode: false, blocked: false },
        }),
      });
      if (!res.ok) {
        latencies.push(Date.now() - start);
        stats[entry.type] = stats[entry.type] ?? { passed: 0, total: 0 };
        stats[entry.type]!.total += 1;
        misses.push({
          id: entry.id,
          type: entry.type,
          text: entry.text,
          reason: `HTTP ${res.status}`,
        });
        continue;
      }
      const json = (await res.json()) as { reply?: string; proposals?: ProposalLike[] };
      proposals = json.proposals ?? [];
      replyText = json.reply ?? '';
    }
    latencies.push(Date.now() - start);

    const bucket = stats[entry.type] ?? { passed: 0, total: 0 };
    stats[entry.type] = bucket;
    bucket.total += 1;

    const result = evaluateSentence(entry, proposals, replyText);
    if (result.passed) {
      bucket.passed += 1;
    } else {
      misses.push({
        id: entry.id,
        type: entry.type,
        text: entry.text,
        reason: result.reason ?? 'mismatch',
      });
    }
  }

  const totalPassed = Object.values(stats).reduce((s, b) => s + b.passed, 0);
  const totalCount = Object.values(stats).reduce((s, b) => s + b.total, 0);
  const avgMs = Math.round(latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length));

  console.log(`Mode: ${isLocal ? 'LOCAL_PARSER' : 'LIVE_WORKER'} | File: ${filePath}`);
  console.log(
    `Overall: ${totalPassed}/${totalCount} (${Math.round((totalPassed / Math.max(1, totalCount)) * 100)}%)`,
  );
  for (const [type, b] of Object.entries(stats)) {
    if (b.total === 0) continue;
    console.log(`  ${type}: ${b.passed}/${b.total} (${Math.round((b.passed / b.total) * 100)}%)`);
  }
  console.log(`Requests: ${requests}, Avg latency: ${avgMs} ms`);
  if (misses.length > 0) {
    console.log(`Misses (${misses.length}):`);
    for (const m of misses) {
      console.log(`  [#${m.id} ${m.type}] "${m.text}" => ${m.reason}`);
    }
  }
}

void run();
