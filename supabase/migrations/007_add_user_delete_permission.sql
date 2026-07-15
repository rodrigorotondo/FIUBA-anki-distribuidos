-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto).
-- Agrega una tabla 'user_permissions' con un flag 'can_delete' para restringir
-- quién puede borrar tarjetas: ahora que cualquiera puede ingresar con un nombre
-- arbitrario (ver login), solo los usuarios que ya existían (Tania, Santiago)
-- conservan el permiso de borrado. Los usuarios nuevos no aparecen en esta tabla
-- y por lo tanto quedan sin permiso (deniega por defecto).
-- Nombre distinto de 'users' a propósito: ese nombre ya está en uso en el
-- proyecto para otra cosa ajena a este repo.

create table if not exists public.user_permissions (
  name text primary key,
  can_delete boolean not null default false,
  created_at timestamptz not null default now()
);

insert into public.user_permissions (name, can_delete) values
  ('tania', true),
  ('santiago', true)
on conflict (name) do update set can_delete = excluded.can_delete;
