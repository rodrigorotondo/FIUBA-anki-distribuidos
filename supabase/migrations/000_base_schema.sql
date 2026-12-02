-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto),
-- ANTES que el resto de las migraciones. Crea las tablas base que las migraciones
-- 001-008 asumen existentes. Solo hace falta en un proyecto de Supabase nuevo:
-- es idempotente, así que en uno existente no cambia nada.
-- Las columnas que se agregan después (rating, image_url, back_image_url,
-- exam_flag, ...) quedan a cargo de sus propias migraciones.

create table if not exists public.cards (
  id text primary key,
  deck text not null,
  front text not null,
  back text not null,
  user_name text,
  updated_at timestamptz not null default now()
);

create table if not exists public.user_progress (
  card_id text not null references public.cards(id) on delete cascade,
  user_name text not null,
  updated_at timestamptz not null default now(),
  primary key (card_id, user_name)
);
