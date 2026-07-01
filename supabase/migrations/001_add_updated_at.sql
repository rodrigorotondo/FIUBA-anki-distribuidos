-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto).
-- Agrega columnas de timestamp usadas por el cliente para resolver conflictos
-- de escritura concurrente (Last-Write-Wins basado en tiempo, no en orden de llegada)
-- y habilita Realtime para que los cambios de un usuario se reflejen en el otro sin recargar.

alter table public.cards
  add column if not exists updated_at timestamptz not null default now();

alter table public.user_progress
  add column if not exists updated_at timestamptz not null default now();

-- Habilitar replicación completa de filas para que los eventos de Realtime
-- incluyan los valores anteriores (necesario para filtrar updates propios).
alter table public.cards replica identity full;
alter table public.user_progress replica identity full;

-- Habilitar Realtime para ambas tablas (idempotente: ignora si ya están agregadas).
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'cards'
  ) then
    alter publication supabase_realtime add table public.cards;
  end if;

  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and tablename = 'user_progress'
  ) then
    alter publication supabase_realtime add table public.user_progress;
  end if;
end $$;
