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
