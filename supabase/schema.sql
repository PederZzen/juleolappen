-- ============================================================
--  Juleølappen 🍺🎄 – databaseoppsett for Supabase
--  Lim inn hele filen i Supabase → SQL Editor → Run.
--  Filen kan kjøres flere ganger uten å ødelegge noe.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Tabeller ----------

create table if not exists public.games (
  id              uuid primary key default gen_random_uuid(),
  code            text not null unique,
  host_user_id    uuid not null default auth.uid(),
  status          text not null default 'lobby'
                  check (status in ('lobby', 'round', 'reveal', 'finished')),
  current_beer_id uuid,
  created_at      timestamptz not null default now()
);

create table if not exists public.players (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  user_id    uuid not null default auth.uid(),
  name       text not null check (char_length(trim(name)) between 1 and 24),
  emoji      text not null default '🍺',
  created_at timestamptz not null default now(),
  unique (game_id, user_id)
);

create table if not exists public.beers (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  player_id  uuid references public.players (id) on delete set null,
  name       text not null check (char_length(trim(name)) between 1 and 80),
  brewery    text check (brewery is null or char_length(brewery) <= 80),
  style      text check (style is null or char_length(style) <= 60),
  abv        numeric(4, 1) check (abv is null or (abv >= 0 and abv <= 99)),
  barcode    text,
  image_url  text,
  tasted_at  timestamptz,
  created_at timestamptz not null default now()
);

do $$
begin
  if not exists (select 1 from pg_constraint where conname = 'games_current_beer_fk') then
    alter table public.games
      add constraint games_current_beer_fk
      foreign key (current_beer_id) references public.beers (id) on delete set null;
  end if;
end $$;

create table if not exists public.votes (
  id         uuid primary key default gen_random_uuid(),
  game_id    uuid not null references public.games (id) on delete cascade,
  beer_id    uuid not null references public.beers (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  taste      smallint not null check (taste between 1 and 5),
  look       smallint not null check (look between 1 and 5),
  smell      smallint not null check (smell between 1 and 5),
  christmas  smallint not null check (christmas between 1 and 5),
  note       text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (beer_id, player_id)
);

create index if not exists players_game_idx on public.players (game_id);
create index if not exists beers_game_idx   on public.beers (game_id);
create index if not exists votes_game_idx   on public.votes (game_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists votes_touch on public.votes;
create trigger votes_touch before update on public.votes
  for each row execute function public.touch_updated_at();

-- ---------- Hjelpefunksjoner for tilgang ----------

create or replace function public.is_game_host(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from games where id = gid and host_user_id = auth.uid());
$$;

create or replace function public.is_game_member(gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where game_id = gid and user_id = auth.uid())
      or exists (select 1 from games   where id = gid      and host_user_id = auth.uid());
$$;

create or replace function public.owns_player(pid uuid, gid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from players where id = pid and game_id = gid and user_id = auth.uid());
$$;

create or replace function public.is_current_round(gid uuid, bid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from games where id = gid and status = 'round' and current_beer_id = bid
  );
$$;

-- ---------- Row Level Security ----------

alter table public.games   enable row level security;
alter table public.players enable row level security;
alter table public.beers   enable row level security;
alter table public.votes   enable row level security;

-- games
drop policy if exists "games_select" on public.games;
drop policy if exists "games_insert" on public.games;
drop policy if exists "games_update" on public.games;
drop policy if exists "games_delete" on public.games;
create policy "games_select" on public.games for select to authenticated using (true);
create policy "games_insert" on public.games for insert to authenticated
  with check (host_user_id = auth.uid());
create policy "games_update" on public.games for update to authenticated
  using (host_user_id = auth.uid()) with check (host_user_id = auth.uid());
create policy "games_delete" on public.games for delete to authenticated
  using (host_user_id = auth.uid());

-- players
drop policy if exists "players_select" on public.players;
drop policy if exists "players_insert" on public.players;
drop policy if exists "players_update" on public.players;
drop policy if exists "players_delete" on public.players;
create policy "players_select" on public.players for select to authenticated
  using (user_id = auth.uid() or public.is_game_member(game_id));
create policy "players_insert" on public.players for insert to authenticated
  with check (user_id = auth.uid());
create policy "players_update" on public.players for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "players_delete" on public.players for delete to authenticated
  using (user_id = auth.uid() or public.is_game_host(game_id));

-- beers
drop policy if exists "beers_select" on public.beers;
drop policy if exists "beers_insert" on public.beers;
drop policy if exists "beers_update" on public.beers;
drop policy if exists "beers_delete" on public.beers;
create policy "beers_select" on public.beers for select to authenticated
  using (public.is_game_member(game_id));
create policy "beers_insert" on public.beers for insert to authenticated
  with check (public.owns_player(player_id, game_id));
create policy "beers_update" on public.beers for update to authenticated
  using (public.owns_player(player_id, game_id) or public.is_game_host(game_id))
  with check (public.is_game_member(game_id));
create policy "beers_delete" on public.beers for delete to authenticated
  using (public.owns_player(player_id, game_id) or public.is_game_host(game_id));

-- votes (kan bare avgis/endres mens runden for ølet pågår)
drop policy if exists "votes_select" on public.votes;
drop policy if exists "votes_insert" on public.votes;
drop policy if exists "votes_update" on public.votes;
create policy "votes_select" on public.votes for select to authenticated
  using (public.is_game_member(game_id));
create policy "votes_insert" on public.votes for insert to authenticated
  with check (public.owns_player(player_id, game_id) and public.is_current_round(game_id, beer_id));
create policy "votes_update" on public.votes for update to authenticated
  using (public.owns_player(player_id, game_id))
  with check (public.owns_player(player_id, game_id) and public.is_current_round(game_id, beer_id));

-- ---------- Rettigheter ----------
-- Nye Supabase-prosjekter eksponerer ikke nye tabeller automatisk.
-- RLS-reglene over bestemmer fortsatt hva hver bruker faktisk får se og gjøre.

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.games, public.players, public.beers, public.votes to authenticated;
grant execute on function
  public.is_game_host(uuid),
  public.is_game_member(uuid),
  public.owns_player(uuid, uuid),
  public.is_current_round(uuid, uuid)
to authenticated;

-- ---------- Sanntid ----------

do $$
declare t text;
begin
  foreach t in array array['games', 'players', 'beers', 'votes'] loop
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t
    ) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end $$;

-- ---------- Bildelagring ----------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('beer-images', 'beer-images', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

drop policy if exists "beer_images_insert" on storage.objects;
create policy "beer_images_insert" on storage.objects for insert to authenticated
  with check (
    bucket_id = 'beer-images'
    and public.is_game_member(((storage.foldername(name))[1])::uuid)
  );
