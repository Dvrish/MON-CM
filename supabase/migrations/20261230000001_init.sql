-- MON-CM : schéma initial.
-- Principe : chaque ligne appartient à un utilisateur, et la base elle-même
-- (RLS) refuse tout accès aux lignes d'un autre.

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  job text not null check (char_length(job) <= 120),
  goal text not null check (char_length(goal) <= 120),
  networks text[] not null check (
    cardinality(networks) between 1 and 4
    and networks <@ array['linkedin', 'instagram', 'tiktok', 'facebook']
  ),
  hours smallint not null check (hours between 1 and 20),
  pillars text[] not null default '{}' check (cardinality(pillars) <= 6),
  voice text not null default '' check (char_length(voice) <= 300),
  limits text not null default '' check (char_length(limits) <= 4000),
  posts_per_week smallint not null default 1 check (posts_per_week between 1 and 7),
  created_at timestamptz not null default now()
);

create table public.stories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  story text not null check (char_length(story) between 1 and 8000),
  result text not null default '' check (char_length(result) <= 1000),
  lesson text not null default '' check (char_length(lesson) <= 1000),
  created_at timestamptz not null default now(),
  unique (id, user_id)
);

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  turns jsonb not null check (jsonb_typeof(turns) = 'array' and pg_column_size(turns) < 40000),
  status text not null default 'open' check (status in ('open', 'done', 'skipped')),
  followed boolean not null default false,
  story_id uuid,
  created_at timestamptz not null default now(),
  -- La clé composée empêche de rattacher l'histoire d'un autre utilisateur.
  foreign key (story_id, user_id) references public.stories (id, user_id) on delete set null (story_id)
);
-- Une seule question ouverte à la fois.
create unique index questions_one_open on public.questions (user_id) where status = 'open';

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  story_id uuid,
  title text not null check (char_length(title) <= 160),
  network text not null check (network in ('linkedin', 'instagram', 'tiktok', 'facebook')),
  text text not null check (char_length(text) between 1 and 10000),
  status text not null default 'new' check (status in ('new', 'approved', 'refused', 'published')),
  reason text not null default '' check (char_length(reason) <= 1000),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  published_at timestamptz,
  foreign key (story_id, user_id) references public.stories (id, user_id) on delete set null (story_id),
  -- Un texte à trous ne peut être ni approuvé ni publié.
  constraint posts_no_hole check (
    status in ('new', 'refused') or text !~* '\[[^]]*(compl[ée]ter|remplir|xx)[^]]*\]'
  )
);

create table public.rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  text text not null check (char_length(text) between 1 and 500),
  created_at timestamptz not null default now()
);

create index stories_user on public.stories (user_id, created_at desc);
create index questions_user on public.questions (user_id, created_at desc);
create index posts_user on public.posts (user_id, created_at desc);
create index rules_user on public.rules (user_id, created_at);

-- Rien n'est publié sans avoir été approuvé.
create function public.guard_post_status() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'new' then raise exception 'post_must_start_new'; end if;
  elsif new.status is distinct from old.status then
    if new.status = 'published' and old.status <> 'approved' then raise exception 'post_not_approved'; end if;
    if old.status = 'published' then raise exception 'post_already_published'; end if;
    if new.status = 'published' and new.text is distinct from old.text then raise exception 'post_text_locked'; end if;
  elsif old.status in ('approved', 'published') and new.text is distinct from old.text then
    raise exception 'post_text_locked';
  end if;
  return new;
end $$;
create trigger posts_guard before insert or update on public.posts
  for each row execute function public.guard_post_status();

-- Forfait et consommation : lisibles par l'utilisateur, écrits par le serveur seulement.
create table public.subscriptions (
  user_id uuid primary key references auth.users (id) on delete cascade,
  plan text not null default 'free' check (plan in ('free', 'pro')),
  valid_until timestamptz
);
create table public.ai_usage (
  user_id uuid not null references auth.users (id) on delete cascade,
  month date not null,
  used integer not null default 0 check (used >= 0),
  primary key (user_id, month)
);

create function public.ai_limit(p_user uuid) returns integer
language sql stable set search_path = '' as $$
  select case when exists (
    select 1 from public.subscriptions s
    where s.user_id = p_user and s.plan = 'pro' and (s.valid_until is null or s.valid_until > now())
  ) then 150 else 20 end
$$;

-- Réserve un appel IA. Une seule instruction : deux appels simultanés ne dépassent pas la limite.
create function public.consume_ai(p_user uuid) returns boolean
language plpgsql set search_path = '' as $$
declare v integer;
begin
  insert into public.ai_usage as u (user_id, month, used)
  values (p_user, date_trunc('month', now())::date, 1)
  on conflict (user_id, month) do update set used = u.used + 1
    where u.used < public.ai_limit(p_user)
  returning used into v;
  return v is not null;
end $$;

create function public.refund_ai(p_user uuid) returns void
language sql set search_path = '' as $$
  update public.ai_usage set used = greatest(used - 1, 0)
  where user_id = p_user and month = date_trunc('month', now())::date
$$;

create function public.my_ai_quota() returns table (used integer, quota integer)
language sql stable set search_path = '' as $$
  select coalesce((select u.used from public.ai_usage u
    where u.user_id = auth.uid() and u.month = date_trunc('month', now())::date), 0),
  public.ai_limit(auth.uid())
$$;

alter table public.profiles enable row level security;
alter table public.stories enable row level security;
alter table public.questions enable row level security;
alter table public.posts enable row level security;
alter table public.rules enable row level security;
alter table public.subscriptions enable row level security;
alter table public.ai_usage enable row level security;

create policy own_rows on public.profiles for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.stories for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.questions for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.posts for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy own_rows on public.rules for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy read_own on public.subscriptions for select to authenticated using (user_id = (select auth.uid()));
create policy read_own on public.ai_usage for select to authenticated using (user_id = (select auth.uid()));

-- Droits explicites : on retire tout, puis on n'accorde que le nécessaire.
revoke all on all tables in schema public from anon, authenticated;
grant select, insert, update, delete on public.profiles, public.stories, public.questions, public.posts, public.rules to authenticated;
grant select on public.subscriptions, public.ai_usage to authenticated;
grant all on all tables in schema public to service_role;

revoke all on function public.consume_ai(uuid), public.refund_ai(uuid), public.my_ai_quota(), public.ai_limit(uuid), public.guard_post_status() from public, anon, authenticated;
grant execute on function public.my_ai_quota(), public.ai_limit(uuid) to authenticated;
grant execute on function public.consume_ai(uuid), public.refund_ai(uuid), public.ai_limit(uuid) to service_role;
