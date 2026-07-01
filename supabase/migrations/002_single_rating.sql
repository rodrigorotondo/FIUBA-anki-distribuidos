-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto).
-- Simplifica user_progress a un único voto por tarjeta/usuario: reemplaza los
-- contadores acumulativos (again_count, hard_count, easy_count) por una sola
-- columna 'rating', y elimina due/interval, que nunca se usaron para
-- programar repasos (la cola de estudio siempre mostró todas las tarjetas).

alter table public.user_progress
  add column if not exists rating text check (rating in ('again', 'hard', 'easy'));

-- Backfill: aproxima el voto único a partir del historial de contadores.
-- Prioriza el resultado más "negativo" registrado, ya que no hay forma de
-- saber cuál fue la última calificación real con el esquema anterior.
-- Se ejecuta solo si las columnas viejas todavía existen (si ya se corrió
-- una vez, o si la tabla nunca las tuvo, no hay nada que migrar).
do $$
begin
  if exists (
    select 1 from information_schema.columns
    where table_schema = 'public' and table_name = 'user_progress' and column_name = 'again_count'
  ) then
    update public.user_progress
    set rating = case
      when again_count > 0 then 'again'
      when hard_count > 0 then 'hard'
      when easy_count > 0 then 'easy'
      else null
    end
    where rating is null;
  end if;
end $$;

alter table public.user_progress
  drop column if exists again_count,
  drop column if exists hard_count,
  drop column if exists easy_count,
  drop column if exists due,
  drop column if exists interval;
