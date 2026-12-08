-- JamVibes database. Paste into Supabase > SQL Editor > Run.
-- Needs: Authentication > Sign In / Providers > "Allow anonymous sign-ins" ON.

-- People ---------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null default 'Listener',
  spotify_id text,
  avatar_url text,
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
create policy "profiles readable" on public.profiles for select using (true);
create policy "own profile insert" on public.profiles for insert with check (auth.uid() = id);
create policy "own profile update" on public.profiles for update using (auth.uid() = id);

-- Room chat ------------------------------------------------------------
-- room_id is "spotify:<track id>" or "indie:<uuid>"
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  room_id text not null,
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  display_name text not null,
  text text not null check (char_length(text) between 1 and 500),
  quote text check (char_length(quote) <= 300),
  quote_ms int,
  tag text check (char_length(tag) <= 40),
  created_at timestamptz not null default now()
);
create index if not exists messages_room_idx on public.messages (room_id, created_at desc);
alter table public.messages enable row level security;
-- Anyone can read (share links work without the app). Only signed-in users post as themselves.
create policy "messages readable" on public.messages for select using (true);
create policy "post as self" on public.messages for insert with check (auth.uid() = user_id);
create policy "delete own" on public.messages for delete using (auth.uid() = user_id);
alter publication supabase_realtime add table public.messages;

-- Reports (keeps rooms kind) --------------------------------------------
create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  message_id uuid references public.messages on delete cascade,
  reporter uuid not null default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
create policy "report as self" on public.reports for insert with check (auth.uid() = reporter);

-- Indie catalog ----------------------------------------------------------
create table if not exists public.indie_tracks (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references auth.users on delete cascade default auth.uid(),
  title text not null,
  artist_name text not null,
  audio_path text not null,
  cover_path text,
  lyrics jsonb not null default '[]'::jsonb, -- [{ "ms": 0, "text": "..." }]
  rights_confirmed boolean not null default false,
  created_at timestamptz not null default now()
);
alter table public.indie_tracks enable row level security;
create policy "indie readable" on public.indie_tracks for select using (true);
create policy "indie insert own" on public.indie_tracks
  for insert with check (auth.uid() = owner and rights_confirmed);
create policy "indie update own" on public.indie_tracks for update using (auth.uid() = owner);
create policy "indie delete own" on public.indie_tracks for delete using (auth.uid() = owner);

-- Fan feedback and version requests on indie songs
create table if not exists public.feedback (
  id uuid primary key default gen_random_uuid(),
  track_id uuid not null references public.indie_tracks on delete cascade,
  user_id uuid not null default auth.uid(),
  display_name text not null,
  kind text not null check (kind in ('feedback', 'version', 'collab')),
  text text not null check (char_length(text) between 1 and 500),
  created_at timestamptz not null default now()
);
alter table public.feedback enable row level security;
create policy "feedback readable" on public.feedback for select using (true);
create policy "feedback as self" on public.feedback for insert with check (auth.uid() = user_id);

-- Storage bucket for indie audio and covers (public read, signed-in upload into own folder)
insert into storage.buckets (id, name, public) values ('indie', 'indie', true)
  on conflict (id) do nothing;
create policy "indie upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'indie' and (storage.foldername(name))[1] = auth.uid()::text);

-- Music twin ------------------------------------------------------------
-- The songs each person loves (from Spotify liked songs + indie likes)
create table if not exists public.user_tracks (
  user_id uuid not null references auth.users on delete cascade default auth.uid(),
  track_key text not null, -- "spotify:<id>" or "indie:<uuid>"
  title text not null,
  artist text not null,
  primary key (user_id, track_key)
);
alter table public.user_tracks enable row level security;
create policy "own tracks read" on public.user_tracks for select using (auth.uid() = user_id);
create policy "own tracks write" on public.user_tracks for insert with check (auth.uid() = user_id);
create policy "own tracks delete" on public.user_tracks for delete using (auth.uid() = user_id);

-- Top 5 people whose songs overlap most with mine (Jaccard score, 0..1).
-- Runs as definer so it can compare libraries without exposing them.
create or replace function public.twin_matches()
returns table (user_id uuid, display_name text, avatar_url text, shared int, score float, shared_songs jsonb)
language sql security definer set search_path = public stable as $$
  with mine as (select track_key, title, artist from user_tracks where user_id = auth.uid()),
  my_n as (select count(*)::float n from mine),
  overlap as (
    select ut.user_id, count(*) shared,
           jsonb_agg(jsonb_build_object('key', m.track_key, 'title', m.title, 'artist', m.artist)) songs
    from user_tracks ut join mine m using (track_key)
    where ut.user_id <> auth.uid()
    group by ut.user_id
  ),
  their_n as (select user_id, count(*)::float n from user_tracks where user_id in (select user_id from overlap) group by user_id)
  select o.user_id, p.display_name, p.avatar_url, o.shared::int,
         o.shared / nullif((select n from my_n) + t.n - o.shared, 0) as score,
         (select jsonb_agg(x) from (select * from jsonb_array_elements(o.songs) limit 8) s(x))
  from overlap o join their_n t using (user_id) join profiles p on p.id = o.user_id
  order by score desc nulls last
  limit 5;
$$;
revoke execute on function public.twin_matches() from public, anon;
grant execute on function public.twin_matches() to authenticated;
