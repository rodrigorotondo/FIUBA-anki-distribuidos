-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto).
-- Hasta ahora, 'can_delete' (migración 007) solo se validaba del lado del cliente:
-- cualquiera con la anon key podía borrar cards/decks/user_progress directo contra
-- la API REST de Supabase, sin pasar por la app. Esta migración cierra ese hueco:
--
-- 1. Habilita RLS en las 4 tablas. Lectura y escritura (insert/update) quedan
--    abiertas, igual que hasta ahora (la app no tiene autenticación real).
-- 2. NO se crean políticas de "delete" en cards/decks/user_progress: sin política,
--    RLS bloquea el borrado directo por completo.
-- 3. El único camino para borrar es a través de las funciones 'delete_card' y
--    'delete_deck' (SECURITY DEFINER), que validan 'can_delete' en el servidor
--    antes de ejecutar el borrado.
-- 4. 'user_permissions' también se protege: cualquiera puede leerse a sí mismo/a
--    los demás e insertar su propia fila (así se auto-registra un usuario nuevo,
--    ver useUserPermissions), pero solo con can_delete = false, y no se permite
--    actualizar ni borrar filas por API (otorgar permiso es una acción manual,
--    vía SQL Editor).
--
-- Importante: sin autenticación real (Supabase Auth) no hay forma criptográfica
-- de verificar que 'p_user_name' es quien dice ser -- esto eleva mucho la barrera
-- (ya no alcanza con un DELETE directo a la API), pero no es infalible ante alguien
-- que lea el código y llame al RPC pasando un nombre ajeno.

alter table public.cards enable row level security;
alter table public.decks enable row level security;
alter table public.user_progress enable row level security;
alter table public.user_permissions enable row level security;

-- cards: lectura y escritura abiertas, sin política de delete (bloqueado)
drop policy if exists "cards select" on public.cards;
create policy "cards select" on public.cards for select using (true);
drop policy if exists "cards insert" on public.cards;
create policy "cards insert" on public.cards for insert with check (true);
drop policy if exists "cards update" on public.cards;
create policy "cards update" on public.cards for update using (true) with check (true);

-- decks: lectura y escritura abiertas, sin política de delete (bloqueado)
drop policy if exists "decks select" on public.decks;
create policy "decks select" on public.decks for select using (true);
drop policy if exists "decks insert" on public.decks;
create policy "decks insert" on public.decks for insert with check (true);
drop policy if exists "decks update" on public.decks;
create policy "decks update" on public.decks for update using (true) with check (true);

-- user_progress: lectura y escritura abiertas, sin política de delete (bloqueado;
-- las filas de progreso solo se borran en cascada al borrar la tarjeta, vía RPC)
drop policy if exists "user_progress select" on public.user_progress;
create policy "user_progress select" on public.user_progress for select using (true);
drop policy if exists "user_progress insert" on public.user_progress;
create policy "user_progress insert" on public.user_progress for insert with check (true);
drop policy if exists "user_progress update" on public.user_progress;
create policy "user_progress update" on public.user_progress for update using (true) with check (true);

-- user_permissions: lectura abierta; alta solo con can_delete = false (auto-registro
-- de usuarios nuevos); sin políticas de update/delete (otorgar permiso es manual)
drop policy if exists "user_permissions select" on public.user_permissions;
create policy "user_permissions select" on public.user_permissions for select using (true);
drop policy if exists "user_permissions insert" on public.user_permissions;
create policy "user_permissions insert" on public.user_permissions for insert with check (can_delete = false);

-- Borrado de una tarjeta (y su progreso asociado), permitido solo si p_user_name
-- tiene can_delete = true en 'user_permissions'.
create or replace function public.delete_card(p_card_id text, p_user_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.user_permissions
    where name = p_user_name and can_delete = true
  ) then
    raise exception 'Usuario % no tiene permiso para borrar tarjetas', p_user_name;
  end if;

  delete from public.user_progress where card_id = p_card_id;
  delete from public.cards where id = p_card_id;
end;
$$;

grant execute on function public.delete_card(text, text) to anon, authenticated;

-- Borrado de un mazo completo (todas sus tarjetas + el progreso asociado), permitido
-- solo si p_user_name tiene can_delete = true.
create or replace function public.delete_deck(p_deck_name text, p_user_name text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.user_permissions
    where name = p_user_name and can_delete = true
  ) then
    raise exception 'Usuario % no tiene permiso para borrar mazos', p_user_name;
  end if;

  delete from public.user_progress where card_id in (select id from public.cards where deck = p_deck_name);
  delete from public.cards where deck = p_deck_name;
  delete from public.decks where name = p_deck_name;
end;
$$;

grant execute on function public.delete_deck(text, text) to anon, authenticated;
