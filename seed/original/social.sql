-- ============================================================================
-- Social layer. Run AFTER schema.sql.
--
-- Design rules:
--  * PUBLIC identity (public_profiles, posts) is separate from PRIVATE health data
--    (health_profiles, body_metrics, food_logs). Nothing private becomes public unless the
--    user explicitly shares it in a post (stats + show_numbers).
--  * Weight / calorie numbers are hidden on posts by default (show_numbers = false) to reduce
--    harm from comparison and disordered-eating content.
--  * Store requirements (Apple 1.2 / Google UGC): terms acceptance before posting, report,
--    block, filtering, and moderation. All are supported here; contact info + UI are app-side.
-- ============================================================================

create table public.public_profiles (
  user_id           uuid primary key references auth.users(id) on delete cascade,
  username          text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  bio               text check (char_length(bio) <= 280),
  avatar_path       text,
  goal_tag          text check (char_length(goal_tag) <= 40), -- chosen by user, display only
  is_private        boolean not null default false,
  is_verified_coach boolean not null default false,           -- admin-only (trigger below)
  created_at        timestamptz not null default now()
);

create table public.posts (
  id           uuid primary key default gen_random_uuid(),
  author_id    uuid not null references auth.users(id) on delete cascade,
  kind         text not null default 'text'
               check (kind in ('text','photo','workout','pr','streak','checkin','recipe','routine')),
  body         text check (char_length(body) <= 2000),
  media_paths  text[] not null default '{}' check (cardinality(media_paths) <= 4),
  stats        jsonb not null default '{}'::jsonb, -- auto-generated card data (only fields the user chose to share)
  show_numbers boolean not null default false,
  visibility   text not null default 'public' check (visibility in ('public','followers')),
  status       text not null default 'visible' check (status in ('visible','hidden','removed')),
  created_at   timestamptz not null default now()
);
create index on public.posts (author_id, created_at desc);
create index on public.posts (created_at desc) where status = 'visible';

create table public.follows (
  follower_id uuid not null references auth.users(id) on delete cascade,
  followee_id uuid not null references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index on public.follows (followee_id);

create table public.likes (
  post_id    uuid not null references public.posts(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  post_id    uuid not null references public.posts(id) on delete cascade,
  author_id  uuid not null references auth.users(id) on delete cascade,
  body       text not null check (char_length(body) between 1 and 500),
  status     text not null default 'visible' check (status in ('visible','hidden','removed')),
  created_at timestamptz not null default now()
);
create index on public.comments (post_id, created_at);

create table public.blocks (
  blocker_id uuid not null references auth.users(id) on delete cascade,
  blocked_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);

create table public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references auth.users(id) on delete cascade,
  target_type text not null check (target_type in ('post','comment','user')),
  target_id   uuid not null,
  reason      text not null check (reason in
              ('spam','harassment','nudity','self_harm_or_eating_disorder','dangerous_advice','scam','impersonation','other')),
  details     text check (char_length(details) <= 500),
  status      text not null default 'open' check (status in ('open','actioned','dismissed')),
  created_at  timestamptz not null default now(),
  resolved_at timestamptz,
  unique (reporter_id, target_type, target_id)
);
create index on public.reports (status, created_at);

-- Shareable routines / meal plans / recipes that other users can copy into their own plan
create table public.shared_plans (
  id         uuid primary key default gen_random_uuid(),
  author_id  uuid not null references auth.users(id) on delete cascade,
  type       text not null check (type in ('routine','meal_plan','recipe')),
  title      text not null check (char_length(title) between 3 and 80),
  data       jsonb not null, -- same shape the app already uses (buildWorkouts() output, etc.)
  copies     int  not null default 0,
  status     text not null default 'visible' check (status in ('visible','hidden','removed')),
  created_at timestamptz not null default now()
);

-- ============================================================================
-- Helpers + triggers
-- ============================================================================

-- True if the user's LATEST social-terms consent is "granted" (the terms step cannot be skipped).
create function public.has_accepted_social_terms(uid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select granted from public.consents
                   where user_id = uid and purpose = 'social_terms'
                   order by created_at desc limit 1), false)
$$;

-- True if either user has blocked the other.
create function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.blocks
                 where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

-- Only admins (service role) may grant the verified-coach badge.
create function public.protect_verified_flag() returns trigger
language plpgsql as $$
begin
  if new.is_verified_coach is distinct from (case when tg_op = 'INSERT' then false else old.is_verified_coach end)
     and coalesce(auth.role(), '') <> 'service_role' then
    raise exception 'is_verified_coach can only be changed by an admin';
  end if;
  return new;
end $$;
create trigger trg_protect_verified before insert or update on public.public_profiles
  for each row execute function public.protect_verified_flag();

-- Auto-hide a post/comment once 3 different users have an open report on it,
-- so harmful content disappears quickly while you review (supports "timely response").
create function public.auto_hide_on_reports() returns trigger
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  select count(distinct reporter_id) into n from public.reports
   where target_type = new.target_type and target_id = new.target_id and status = 'open';
  if n >= 3 then
    if new.target_type = 'post'    then update public.posts    set status = 'hidden' where id = new.target_id and status = 'visible'; end if;
    if new.target_type = 'comment' then update public.comments set status = 'hidden' where id = new.target_id and status = 'visible'; end if;
  end if;
  return new;
end $$;
create trigger trg_auto_hide after insert on public.reports
  for each row execute function public.auto_hide_on_reports();

-- Home feed: posts from people you follow + your own. RLS (below) still filters blocked/hidden/private.
create function public.home_feed(p_limit int default 20, p_before timestamptz default now())
returns setof public.posts language sql stable security invoker as $$
  select p.* from public.posts p
   where p.created_at < p_before
     and (p.author_id = auth.uid()
          or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = p.author_id))
   order by p.created_at desc
   limit least(p_limit, 50)
$$;

-- ============================================================================
-- Row Level Security
-- ============================================================================
alter table public.public_profiles enable row level security;
create policy "profiles: read" on public.public_profiles for select
  using (auth.role() = 'authenticated' and not public.is_blocked_between(auth.uid(), user_id));
create policy "profiles: insert own" on public.public_profiles for insert with check (auth.uid() = user_id);
create policy "profiles: update own" on public.public_profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "profiles: delete own" on public.public_profiles for delete using (auth.uid() = user_id);

alter table public.posts enable row level security;
create policy "posts: read" on public.posts for select using (
  auth.uid() = author_id
  or (status = 'visible'
      and not public.is_blocked_between(auth.uid(), author_id)
      and (visibility = 'public'
           or exists (select 1 from public.follows f where f.follower_id = auth.uid() and f.followee_id = author_id)))
);
create policy "posts: create (terms accepted)" on public.posts for insert
  with check (auth.uid() = author_id and public.has_accepted_social_terms(auth.uid()));
create policy "posts: edit own" on public.posts for update using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "posts: delete own" on public.posts for delete using (auth.uid() = author_id);

alter table public.follows enable row level security;
create policy "follows: read" on public.follows for select using (auth.role() = 'authenticated');
create policy "follows: follow" on public.follows for insert
  with check (auth.uid() = follower_id and not public.is_blocked_between(follower_id, followee_id));
create policy "follows: unfollow" on public.follows for delete using (auth.uid() = follower_id);

alter table public.likes enable row level security;
create policy "likes: read" on public.likes for select using (auth.role() = 'authenticated');
create policy "likes: add" on public.likes for insert
  with check (auth.uid() = user_id and exists (select 1 from public.posts p where p.id = post_id)); -- post RLS applies
create policy "likes: remove" on public.likes for delete using (auth.uid() = user_id);

alter table public.comments enable row level security;
create policy "comments: read" on public.comments for select using (
  auth.uid() = author_id
  or (status = 'visible' and exists (select 1 from public.posts p where p.id = post_id)
      and not public.is_blocked_between(auth.uid(), author_id))
);
create policy "comments: add (terms accepted)" on public.comments for insert with check (
  auth.uid() = author_id and public.has_accepted_social_terms(auth.uid())
  and exists (select 1 from public.posts p where p.id = post_id)
);
create policy "comments: delete own" on public.comments for delete using (auth.uid() = author_id);

alter table public.blocks enable row level security;
create policy "blocks: own" on public.blocks for all using (auth.uid() = blocker_id) with check (auth.uid() = blocker_id);

alter table public.reports enable row level security;
create policy "reports: file" on public.reports for insert with check (auth.uid() = reporter_id);
create policy "reports: see own" on public.reports for select using (auth.uid() = reporter_id);
-- Moderators read/resolve reports with the service role (admin dashboard), never from the client.

alter table public.shared_plans enable row level security;
create policy "shared_plans: read" on public.shared_plans for select
  using (auth.uid() = author_id or (status = 'visible' and not public.is_blocked_between(auth.uid(), author_id)));
create policy "shared_plans: create (terms accepted)" on public.shared_plans for insert
  with check (auth.uid() = author_id and public.has_accepted_social_terms(auth.uid()));
create policy "shared_plans: edit own" on public.shared_plans for update using (auth.uid() = author_id) with check (auth.uid() = author_id);
create policy "shared_plans: delete own" on public.shared_plans for delete using (auth.uid() = author_id);
