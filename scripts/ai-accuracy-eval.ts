/**
 * 40-sentence meal & workout extraction accuracy evaluator.
 *
 * Modes:
 *   --local  Runs against the Worker's deterministic offline parser (no network or key needed).
 *   (default) Calls WORKER_URL/v1/coach with TEST_USER_JWT (or signs in with TEST_EMAIL/TEST_PASSWORD).
 *
 * Never prints keys, tokens, or passwords.
 */

import { extractEasyLogProposals } from '../workers/api/src/providers/ai.js';

interface EvalCase {
  sentence: string;
  expectedType: 'log_food' | 'log_workout' | 'chat';
  expectedItemKeyword: string;
  expectedQty?: number;
  cuisine: string;
}

const EVAL_CASES: EvalCase[] = [
  // Greetings / non-log (4)
  { sentence: 'Hello', expectedType: 'chat', expectedItemKeyword: '', cuisine: 'chat' },
  { sentence: 'Namaste!', expectedType: 'chat', expectedItemKeyword: '', cuisine: 'chat' },
  {
    sentence: 'Thanks for the help',
    expectedType: 'chat',
    expectedItemKeyword: '',
    cuisine: 'chat',
  },
  {
    sentence: 'What should I eat for dinner?',
    expectedType: 'chat',
    expectedItemKeyword: '',
    cuisine: 'chat',
  },
  // Indian / South Indian meals (14)
  {
    sentence: '2 rotis and 1 katori dal for dinner',
    expectedType: 'log_food',
    expectedItemKeyword: 'roti',
    expectedQty: 2,
    cuisine: 'Indian',
  },
  {
    sentence: '3 idlis with sambar for breakfast',
    expectedType: 'log_food',
    expectedItemKeyword: 'idli',
    expectedQty: 3,
    cuisine: 'South Indian',
  },
  {
    sentence: '1 masala dosa for breakfast',
    expectedType: 'log_food',
    expectedItemKeyword: 'dosa',
    expectedQty: 1,
    cuisine: 'South Indian',
  },
  {
    sentence: '150g paneer bhurji for lunch',
    expectedType: 'log_food',
    expectedItemKeyword: 'paneer',
    expectedQty: 150,
    cuisine: 'Indian',
  },
  {
    sentence: '1 cup poha for breakfast',
    expectedType: 'log_food',
    expectedItemKeyword: 'poha',
    expectedQty: 1,
    cuisine: 'Indian',
  },
  {
    sentence: '2 parathas for lunch',
    expectedType: 'log_food',
    expectedItemKeyword: 'paratha',
    expectedQty: 2,
    cuisine: 'Indian',
  },
  {
    sentence: '1 bowl chole and 1 cup rice for dinner',
    expectedType: 'log_food',
    expectedItemKeyword: 'chole',
    expectedQty: 1,
    cuisine: 'Indian',
  },
  {
    sentence: '100g curd with lunch',
    expectedType: 'log_food',
    expectedItemKeyword: 'curd',
    expectedQty: 100,
    cuisine: 'Indian',
  },
  {
    sentence: '2 pesarattu for breakfast',
    expectedType: 'log_food',
    expectedItemKeyword: 'pesarattu',
    expectedQty: 2,
    cuisine: 'South Indian',
  },
  {
    sentence: '1 bowl upma',
    expectedType: 'log_food',
    expectedItemKeyword: 'upma',
    expectedQty: 1,
    cuisine: 'South Indian',
  },
  {
    sentence: '200g rajma chawal for lunch',
    expectedType: 'log_food',
    expectedItemKeyword: 'rajma',
    expectedQty: 200,
    cuisine: 'Indian',
  },
  {
    sentence: '200ml chai for snack',
    expectedType: 'log_food',
    expectedItemKeyword: 'chai',
    expectedQty: 200,
    cuisine: 'Indian',
  },
  {
    sentence: '150g chicken biryani for dinner',
    expectedType: 'log_food',
    expectedItemKeyword: 'biryani',
    expectedQty: 150,
    cuisine: 'Indian',
  },
  {
    sentence: '2 boiled eggs and 1 roti',
    expectedType: 'log_food',
    expectedItemKeyword: 'egg',
    expectedQty: 2,
    cuisine: 'Indian',
  },
  // Western / Mediterranean / East Asian meals (12)
  {
    sentence: '150g chicken breast and 1 cup white rice for lunch',
    expectedType: 'log_food',
    expectedItemKeyword: 'chicken',
    expectedQty: 150,
    cuisine: 'Western',
  },
  {
    sentence: '50g oats with 200ml milk for breakfast',
    expectedType: 'log_food',
    expectedItemKeyword: 'oats',
    expectedQty: 50,
    cuisine: 'Western',
  },
  {
    sentence: '2 slices whole wheat toast',
    expectedType: 'log_food',
    expectedItemKeyword: 'toast',
    expectedQty: 2,
    cuisine: 'Western',
  },
  {
    sentence: '1 banana for snack',
    expectedType: 'log_food',
    expectedItemKeyword: 'banana',
    expectedQty: 1,
    cuisine: 'Global',
  },
  {
    sentence: '30g almonds snack',
    expectedType: 'log_food',
    expectedItemKeyword: 'almonds',
    expectedQty: 30,
    cuisine: 'Global',
  },
  {
    sentence: '1 scoop whey protein shake',
    expectedType: 'log_food',
    expectedItemKeyword: 'whey',
    expectedQty: 1,
    cuisine: 'Global',
  },
  {
    sentence: '150g greek yogurt with berries',
    expectedType: 'log_food',
    expectedItemKeyword: 'yogurt',
    expectedQty: 150,
    cuisine: 'Mediterranean',
  },
  {
    sentence: '100g hummus with 1 pita bread',
    expectedType: 'log_food',
    expectedItemKeyword: 'hummus',
    expectedQty: 100,
    cuisine: 'Mediterranean',
  },
  {
    sentence: '150g grilled salmon for dinner',
    expectedType: 'log_food',
    expectedItemKeyword: 'salmon',
    expectedQty: 150,
    cuisine: 'Western',
  },
  {
    sentence: '200g tofu stir fry for dinner',
    expectedType: 'log_food',
    expectedItemKeyword: 'tofu',
    expectedQty: 200,
    cuisine: 'East Asian',
  },
  {
    sentence: '1 bowl miso soup for lunch',
    expectedType: 'log_food',
    expectedItemKeyword: 'miso',
    expectedQty: 1,
    cuisine: 'East Asian',
  },
  {
    sentence: '1 apple for snack',
    expectedType: 'log_food',
    expectedItemKeyword: 'apple',
    expectedQty: 1,
    cuisine: 'Global',
  },
  // Workouts (10)
  {
    sentence: 'bench press 60 kg 3 sets of 8',
    expectedType: 'log_workout',
    expectedItemKeyword: 'bench',
    expectedQty: 3,
    cuisine: 'Workout',
  },
  {
    sentence: 'squat 80 kg 4 sets of 6',
    expectedType: 'log_workout',
    expectedItemKeyword: 'squat',
    expectedQty: 4,
    cuisine: 'Workout',
  },
  {
    sentence: 'deadlift 100 kg 3 sets of 5',
    expectedType: 'log_workout',
    expectedItemKeyword: 'deadlift',
    expectedQty: 3,
    cuisine: 'Workout',
  },
  {
    sentence: 'overhead press 40 kg 3 sets of 10',
    expectedType: 'log_workout',
    expectedItemKeyword: 'press',
    expectedQty: 3,
    cuisine: 'Workout',
  },
  {
    sentence: 'barbell row 50 kg 3 sets of 10',
    expectedType: 'log_workout',
    expectedItemKeyword: 'row',
    expectedQty: 3,
    cuisine: 'Workout',
  },
  {
    sentence: 'lat pulldown 45 kg 3 sets of 12',
    expectedType: 'log_workout',
    expectedItemKeyword: 'pulldown',
    expectedQty: 3,
    cuisine: 'Workout',
  },
  {
    sentence: 'bicep curl 12 kg 3 sets of 12',
    expectedType: 'log_workout',
    expectedItemKeyword: 'curl',
    expectedQty: 3,
    cuisine: 'Workout',
  },
  {
    sentence: 'leg press 120 kg 4 sets of 10',
    expectedType: 'log_workout',
    expectedItemKeyword: 'leg press',
    expectedQty: 4,
    cuisine: 'Workout',
  },
  {
    sentence: 'incline dumbbell press 20 kg 3 sets of 10',
    expectedType: 'log_workout',
    expectedItemKeyword: 'incline',
    expectedQty: 3,
    cuisine: 'Workout',
  },
  {
    sentence: 'roman deadlift 60 kg 3 sets of 8',
    expectedType: 'log_workout',
    expectedItemKeyword: 'deadlift',
    expectedQty: 3,
    cuisine: 'Workout',
  },
];

async function run() {
  const isLocal = process.argv.includes('--local');
  const workerUrl = (process.env.WORKER_URL ?? '').trim().replace(/\/+$/, '');
  const jwt = (process.env.TEST_USER_JWT ?? '').trim();

  if (!isLocal && (!workerUrl || !jwt)) {
    console.error(
      'Live mode requires WORKER_URL and TEST_USER_JWT. Pass --local for offline baseline.',
    );
    process.exit(1);
  }

  let passed = 0;
  let requests = 0;
  const latencies: number[] = [];
  const misses: Array<{ sentence: string; reason: string }> = [];

  for (const c of EVAL_CASES) {
    const start = Date.now();
    let proposals: Array<{
      type: string;
      items?: Array<{ name: string; quantity: number }>;
      exercise?: string;
      sets?: unknown[];
    }> = [];
    if (isLocal) {
      proposals = extractEasyLogProposals(c.sentence) as typeof proposals;
    } else {
      requests += 1;
      const res = await fetch(`${workerUrl}/v1/coach`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${jwt}`,
        },
        body: JSON.stringify({
          message: c.sentence,
          context: { goal: 'maintenance', sensitiveMode: false, blocked: false },
        }),
      });
      if (!res.ok) {
        misses.push({ sentence: c.sentence, reason: `HTTP ${res.status}` });
        latencies.push(Date.now() - start);
        continue;
      }
      const json = (await res.json()) as { proposals?: typeof proposals };
      proposals = json.proposals ?? [];
    }
    latencies.push(Date.now() - start);

    if (c.expectedType === 'chat') {
      if (proposals.length === 0) passed += 1;
      else
        misses.push({
          sentence: c.sentence,
          reason: `expected chat (no card), got ${proposals[0]?.type}`,
        });
      continue;
    }

    const match = proposals.find((p) => p.type === c.expectedType);
    if (!match) {
      misses.push({
        sentence: c.sentence,
        reason: `expected ${c.expectedType}, got ${proposals[0]?.type ?? 'none'}`,
      });
      continue;
    }

    if (c.expectedType === 'log_food') {
      const items = match.items ?? [];
      const itemHit = items.find((i) => i.name.toLowerCase().includes(c.expectedItemKeyword));
      if (!itemHit) {
        misses.push({ sentence: c.sentence, reason: `missing item "${c.expectedItemKeyword}"` });
      } else if (c.expectedQty !== undefined && Math.abs(itemHit.quantity - c.expectedQty) > 0.01) {
        misses.push({
          sentence: c.sentence,
          reason: `qty expected ${c.expectedQty}, got ${itemHit.quantity}`,
        });
      } else {
        passed += 1;
      }
    } else {
      const exOk = (match.exercise ?? '').toLowerCase().includes(c.expectedItemKeyword);
      const setsOk = c.expectedQty === undefined || (match.sets?.length ?? 0) === c.expectedQty;
      if (exOk && setsOk) passed += 1;
      else
        misses.push({
          sentence: c.sentence,
          reason: `exercise="${match.exercise}" sets=${match.sets?.length ?? 0}`,
        });
    }
  }

  const avgMs = Math.round(latencies.reduce((a, b) => a + b, 0) / Math.max(1, latencies.length));
  console.log(`Mode: ${isLocal ? 'LOCAL_PARSER' : 'LIVE_WORKER'}`);
  console.log(
    `Passed: ${passed}/${EVAL_CASES.length} (${Math.round((passed / EVAL_CASES.length) * 100)}%)`,
  );
  console.log(`Requests: ${requests}, Avg latency: ${avgMs} ms`);
  if (misses.length > 0) {
    console.log('Misses:');
    for (const m of misses) console.log(`  - "${m.sentence}" => ${m.reason}`);
  }
}

void run();
