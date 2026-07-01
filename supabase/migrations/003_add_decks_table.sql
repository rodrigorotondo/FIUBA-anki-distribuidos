-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto).
-- Agrega una tabla propia para los mazos, separada de las tarjetas, para poder
-- crear/quitar mazos (incluso vacíos) y que se vean sincronizados entre
-- Tania y Santiago en tiempo real, igual que 'cards'.

create table if not exists public.decks (
  name text primary key,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Backfill: crea una fila por cada mazo que ya exista implícito en las tarjetas.
insert into public.decks (name)
select distinct deck from public.cards
on conflict (name) do nothing;

-- Habilitar replicación completa de filas para que los eventos de Realtime
-- incluyan los valores anteriores (necesario para filtrar updates propios).
alter table public.decks replica identity full;

-- Habilitar Realtime (idempotente: ignora si ya está agregada).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'decks'
  ) then
    alter publication supabase_realtime add table public.decks;
  end if;
end $$;
