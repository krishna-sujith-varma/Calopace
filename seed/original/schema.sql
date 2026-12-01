-- ============================================================================
-- Fitness app schema for Supabase (Postgres). Run in the Supabase SQL editor.
--
-- Privacy design:
--  * Contact details (email/phone) live ONLY in Supabase auth.users.
--  * Every app table is keyed by user_id (a random UUID). Health data is never
--    stored next to a name or phone number, and only user_id-free numbers are
--    ever sent to an AI model.
--  * Row Level Security: a user can only read/write their own rows.
--  * Deleting the auth user cascades and removes everything (account deletion).
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------- Settings (non-sensitive) ----------
create table public.profiles (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  country      text,
  locale       text not null default 'en',
  units        text not null default 'metric' check (units in ('metric','imperial')),
  created_at   timestamptz not null default now()
);

-- ---------- Health profile (sensitive: collected only after explicit consent) ----------
create table public.health_profiles (
  user_id          uuid primary key references auth.users(id) on delete cascade,
  birth_year       int  check (birth_year between 1900 and 2100),
  sex              text check (sex in ('male','female','other')),
  height_cm        numeric(5,1),
  goal             text check (goal in ('lose_fat','build_muscle','maintain','recomp')),
  target_weight_kg numeric(5,1),
  activity         text check (activity in ('sedentary','light','moderate','high')),
  training_days    int  check (training_days between 0 and 7),
  level            text check (level in ('beginner','intermediate','advanced')),
  equipment        text[] not null default '{}',
  session_minutes  int  default 45,
  diet             text, -- omnivore | eggetarian | vegetarian | vegan | jain | pescatarian | halal ...
  allergies        text[] not null default '{}',
  dislikes         text[] not null default '{}',
  cuisines         text[] not null default '{}',
  meals_per_day    int  default 3,
  flags            jsonb not null default '{}'::jsonb, -- pregnantOrNursing, eatingDisorderHistory, medicalConditions, injuries[]
  updated_at       timestamptz not null default now()
);

-- ---------- Consent log (DPDP / GDPR: record what, which version, when; allow withdrawal) ----------
create table public.consents (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  purpose    text not null,   -- 'health_data' | 'ai_processing' | 'analytics' | 'marketing'
  version    text not null,   -- version of the notice shown
  granted    boolean not null,
  created_at timestamptz not null default now()
);
create index on public.consents (user_id, purpose, created_at desc);

-- ---------- Body metrics ----------
create table public.body_metrics (
  id        uuid primary key default gen_random_uuid(),
  user_id   uuid not null references auth.users(id) on delete cascade,
  logged_on date not null,
  weight_kg numeric(5,1) check (weight_kg between 20 and 400),
  waist_cm  numeric(5,1),
  unique (user_id, logged_on)
);

-- ---------- Plans produced by the engine ----------
create table public.plans (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  kcal           int not null,
  protein_g      int not null,
  carbs_g        int not null,
  fat_g          int not null,
  fiber_g        int,
  tdee           int,
  weekly_rate_kg numeric(4,2),
  reason         text, -- 'initial' | 'weekly_adapt' | 'goal_change'
  created_at     timestamptz not null default now()
);
create index on public.plans (user_id, created_at desc);

-- ---------- Food database (shared, read-only for users) ----------
create table public.foods (
  id          uuid primary key default gen_random_uuid(),
  source      text not null check (source in ('usda','off','indb','user')),
  source_id   text,
  name        text not null,
  brand       text,
  barcode     text,
  kcal_100g   numeric(6,1) not null,
  protein_100g numeric(5,1) not null default 0,
  carbs_100g  numeric(5,1) not null default 0,
  fat_100g    numeric(5,1) not null default 0,
  fiber_100g  numeric(5,1) not null default 0,
  servings    jsonb not null default '[]'::jsonb, -- [{"label":"1 katori","grams":150},{"label":"1 roti","grams":40}]
  region      text,
  verified    boolean not null default false,
  created_by  uuid references auth.users(id) on delete set null,
  unique (source, source_id)
);
create index on public.foods using gin (to_tsvector('simple', name));
create index on public.foods (barcode) where barcode is not null;

-- ---------- Food logs ----------
create table public.food_logs (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  logged_at      timestamptz not null default now(),
  meal           text check (meal in ('breakfast','lunch','dinner','snack')),
  food_id        uuid references public.foods(id) on delete set null,
  name           text not null,
  grams          numeric(7,1) not null check (grams > 0),
  kcal           numeric(7,1) not null,
  protein_g      numeric(6,1) not null default 0,
  carbs_g        numeric(6,1) not null default 0,
  fat_g          numeric(6,1) not null default 0,
  fiber_g        numeric(6,1) not null default 0,
  method         text not null check (method in ('search','barcode','photo','manual')),
  ai_confidence  numeric(3,2),           -- for photo logs
  user_corrected boolean not null default false -- corrections improve your data over time
);
create index on public.food_logs (user_id, logged_at desc);

-- ---------- Exercises (seed from free-exercise-db; keep license/attribution fields) ----------
create table public.exercises (
  id                text primary key,
  name              text not null,
  level             text,
  equipment         text,
  primary_muscles   text[] not null default '{}',
  secondary_muscles text[] not null default '{}',
  mechanic          text,
  category          text,
  source            text not null default 'free-exercise-db',
  license           text
);

-- ---------- Workouts ----------
create table public.workout_plans (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  week_index int  not null default 0,
  data       jsonb not null, -- output of buildWorkouts()
  created_at timestamptz not null default now()
);

create table public.workout_sessions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users(id) on delete cascade,
  started_at timestamptz not null default now(),
  plan_day   text,
  notes      text
);

create table public.set_logs (
  id          uuid primary key default gen_random_uuid(),
  session_id  uuid not null references public.workout_sessions(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  exercise_id text not null references public.exercises(id),
  set_no      int  not null,
  reps        int  not null check (reps >= 0),
  weight_kg   numeric(6,2) not null default 0,
  rpe         numeric(3,1)
);
create index on public.set_logs (user_id, exercise_id, session_id);

-- ---------- Weekly check-ins ----------
create table public.checkins (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users(id) on delete cascade,
  week_start    date not null,
  energy        int check (energy between 1 and 5),
  hunger        int check (hunger between 1 and 5),
  soreness      int check (soreness between 1 and 5),
  adherence_pct int check (adherence_pct between 0 and 100),
  notes         text,
  unique (user_id, week_start)
);

-- ---------- Metering AI usage (photo scans / coach chats) so free users are capped ----------
create table public.ai_usage (
  user_id uuid not null references auth.users(id) on delete cascade,
  day     date not null default current_date,
  scans   int  not null default 0,
  chats   int  not null default 0,
  primary key (user_id, day)
);

-- ---------- Subscription state (written by your server from RevenueCat webhooks, NOT by the client) ----------
create table public.entitlements (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  tier       text not null default 'free' check (tier in ('free','pro')),
  source     text, -- 'app_store' | 'play_store' | 'razorpay'
  expires_at timestamptz
);

-- ============================================================================
-- Row Level Security
-- ============================================================================
do $$
declare t text;
begin
  foreach t in array array[
    'profiles','health_profiles','consents','body_metrics','plans','food_logs',
    'workout_plans','workout_sessions','set_logs','checkins','ai_usage','entitlements'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "own rows: select" on public.%I for select using (auth.uid() = user_id)', t);
  end loop;

  -- Users may write their own rows in these tables.
  foreach t in array array[
    'profiles','health_profiles','consents','body_metrics','plans','food_logs',
    'workout_plans','workout_sessions','set_logs','checkins'
  ] loop
    execute format('create policy "own rows: insert" on public.%I for insert with check (auth.uid() = user_id)', t);
    execute format('create policy "own rows: update" on public.%I for update using (auth.uid() = user_id) with check (auth.uid() = user_id)', t);
    execute format('create policy "own rows: delete" on public.%I for delete using (auth.uid() = user_id)', t);
  end loop;
end $$;
-- ai_usage and entitlements: clients can READ their row; only your server (service role) writes them.

-- Shared reference data: everyone signed in can read; users can add their own custom foods.
alter table public.foods enable row level security;
create policy "foods: read" on public.foods for select using (auth.role() = 'authenticated');
create policy "foods: add own" on public.foods for insert with check (source = 'user' and created_by = auth.uid());

alter table public.exercises enable row level security;
create policy "exercises: read" on public.exercises for select using (auth.role() = 'authenticated');

-- ============================================================================
-- Account deletion: delete the auth user (server-side, service role) and every table above
-- cascades. Expose this through a Cloudflare Worker / Supabase Edge Function:
--     supabase.auth.admin.deleteUser(userId)
-- Both Apple and Google require an in-app way to delete the account.
-- ============================================================================
