-- Longbox: Datenbank für Konten und Abgleich zwischen Geräten.
-- Läuft im selben Supabase-Projekt wie armoire und Lumi (ein Konto für alle). Alle Namen beginnen mit longbox_,
-- damit nichts von armoire oder Lumi berührt wird. Einmal unter "SQL Editor" ausführen (Anleitung: SETUP.md).
-- Darf mehrfach ausgeführt werden.

create table if not exists public.longbox_records (
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  k          text not null,
  data       jsonb,
  deleted    boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, k),
  constraint longbox_k_len check (char_length(k) between 1 and 200)
);

create index if not exists longbox_user_updated on public.longbox_records (user_id, updated_at);

-- Der Server setzt Zeitstempel und Besitzer selbst, damit Uhren auf den Geräten keine Rolle spielen.
create or replace function public.longbox_touch() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  new.user_id := auth.uid();
  return new;
end $$;

drop trigger if exists longbox_touch on public.longbox_records;
create trigger longbox_touch before insert or update on public.longbox_records
for each row execute function public.longbox_touch();

-- Jede Person sieht und ändert nur ihre eigenen Einträge.
alter table public.longbox_records enable row level security;

drop policy if exists longbox_select on public.longbox_records;
drop policy if exists longbox_insert on public.longbox_records;
drop policy if exists longbox_update on public.longbox_records;
drop policy if exists longbox_delete on public.longbox_records;
create policy longbox_select on public.longbox_records for select to authenticated using (user_id = auth.uid());
create policy longbox_insert on public.longbox_records for insert to authenticated with check (user_id = auth.uid());
create policy longbox_update on public.longbox_records for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy longbox_delete on public.longbox_records for delete to authenticated using (user_id = auth.uid());

-- Neue Supabase-Projekte geben Tabellen nicht automatisch frei (sonst "Abgleich fehlgeschlagen").
grant select, insert, update, delete on public.longbox_records to authenticated;
revoke all on public.longbox_records from anon;

-- ============================================================================
-- 02.01.2027: Beliebt bei allen Nutzern und Verbesserungsvorschläge.
-- ============================================================================

-- Beliebt: zählt je Katalog-Reihe, wie viele Nutzer sie mögen (einen Band mit 4 oder 5 Sternen
-- oder "Neue Bände verfolgen") und wie viele sie besitzen. Gibt nur Zahlen zurück, keine Personen,
-- und nur Reihen, die mindestens 3 Nutzer haben oder mögen (damit niemand erkennbar ist).
create or replace function public.longbox_beliebt()
returns table (s text, likes int, have int)
language sql stable security definer set search_path = public as $$
  with c as (
    select user_id, data->>'s' as s,
           case when (data->>'stars') ~ '^[0-9]+(\.[0-9]+)?$' then (data->>'stars')::numeric else 0 end as st
    from public.longbox_records
    where k like 'c/%' and not deleted and coalesce(data->>'s', '') <> ''
  ), f as (
    select user_id, x as s
    from public.longbox_records, jsonb_array_elements_text(case when jsonb_typeof(data->'fol') = 'array' then data->'fol' else '[]'::jsonb end) x
    where k = 'set' and not deleted and x not like 'own:%'
  ), l as (
    select user_id, s from c where st >= 4 union select user_id, s from f
  ), h as (
    select distinct user_id, s from c
  ), a as (
    select user_id, s from l union select user_id, s from h
  )
  select a.s,
         (select count(distinct l.user_id) from l where l.s = a.s)::int,
         (select count(*) from h where h.s = a.s)::int
  from a group by a.s having count(distinct a.user_id) >= 3;
$$;
revoke all on function public.longbox_beliebt() from public;
grant execute on function public.longbox_beliebt() to anon, authenticated;

-- Verbesserungsvorschläge aus der App. Lesen, abhaken und löschen darf nur ein Admin
-- (Tabelle admins und Funktion is_admin() aus armoire, dort ist Marvin schon eingetragen).
create table if not exists public.longbox_feedback (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  client_id  text unique,
  user_id    uuid references auth.users(id) on delete set null,
  email      text,
  kind       text not null default 'Wunsch',
  text       text not null,
  status     text not null default 'neu',
  constraint longbox_feedback_kind check (kind in ('Wunsch','Idee','Fehler')),
  constraint longbox_feedback_len check (char_length(text) between 1 and 5000),
  constraint longbox_feedback_status check (status in ('neu','erledigt'))
);

create or replace function public.longbox_send_feedback(p_client_id text, p_kind text, p_text text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and (select count(*) from public.longbox_feedback
      where user_id = auth.uid() and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'Zu viele Nachrichten, bitte später noch einmal.';
  end if;
  if auth.uid() is null and (select count(*) from public.longbox_feedback
      where user_id is null and created_at > now() - interval '1 hour') >= 100 then
    raise exception 'Zu viele Nachrichten, bitte später noch einmal.';
  end if;
  insert into public.longbox_feedback (client_id, user_id, email, kind, text)
  values (left(p_client_id, 64), auth.uid(),
          (select email from auth.users where id = auth.uid()),
          case when p_kind in ('Wunsch','Idee','Fehler') then p_kind else 'Wunsch' end, left(p_text, 5000))
  on conflict (client_id) do nothing;
end $$;
revoke all on function public.longbox_send_feedback(text, text, text) from public;
grant execute on function public.longbox_send_feedback(text, text, text) to anon, authenticated;

-- Falls armoire hier noch nicht eingerichtet ist: Admins und is_admin() anlegen (ändert Bestehendes nicht).
create table if not exists public.admins (user_id uuid primary key references auth.users(id) on delete cascade);
alter table public.admins enable row level security;
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;
grant execute on function public.is_admin() to anon, authenticated;

alter table public.longbox_feedback enable row level security;
drop policy if exists "longbox_feedback_read" on public.longbox_feedback;
drop policy if exists "longbox_feedback_update" on public.longbox_feedback;
drop policy if exists "longbox_feedback_delete" on public.longbox_feedback;
create policy "longbox_feedback_read" on public.longbox_feedback for select to authenticated using (public.is_admin());
create policy "longbox_feedback_update" on public.longbox_feedback for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "longbox_feedback_delete" on public.longbox_feedback for delete to authenticated using (public.is_admin());
grant select, update, delete on public.longbox_feedback to authenticated;
