-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto).
-- Agrega un flag booleano para marcar tarjetas cuya pregunta salió en un
-- examen tomado, para poder priorizarlas al estudiar.

alter table public.cards
  add column if not exists exam_flag boolean not null default false;
