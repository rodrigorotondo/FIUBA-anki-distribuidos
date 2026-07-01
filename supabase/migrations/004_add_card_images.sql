-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto).
-- Permite adjuntar una imagen opcional a cada tarjeta: columna 'image_url' en
-- 'cards' + un bucket público de Storage donde subir los archivos.

alter table public.cards
  add column if not exists image_url text;

-- Bucket público de Storage para las imágenes de tarjetas. Se usa el plan free
-- de Supabase (1GB incluido), más que suficiente para un mazo de 2 usuarios.
insert into storage.buckets (id, name, public)
values ('card-images', 'card-images', true)
on conflict (id) do nothing;

-- Políticas de storage.objects: mismo criterio de acceso abierto que el resto
-- de la app (sin autenticación real, todo con la anon key). storage.objects
-- tiene RLS habilitado por defecto en Supabase, así que hace falta declarar
-- estas políticas explícitamente o las subidas fallan con "row-level security".
drop policy if exists "card-images read" on storage.objects;
create policy "card-images read"
  on storage.objects for select
  using (bucket_id = 'card-images');

drop policy if exists "card-images insert" on storage.objects;
create policy "card-images insert"
  on storage.objects for insert
  with check (bucket_id = 'card-images');

drop policy if exists "card-images update" on storage.objects;
create policy "card-images update"
  on storage.objects for update
  using (bucket_id = 'card-images');

drop policy if exists "card-images delete" on storage.objects;
create policy "card-images delete"
  on storage.objects for delete
  using (bucket_id = 'card-images');
