-- Ejecutar manualmente en el SQL Editor de Supabase (dashboard del proyecto).
-- Separa la imagen única de la tarjeta (columna 'image_url', agregada en la
-- migración 004) en dos: la de 'image_url' pasa a ser la del frente, y se
-- suma 'back_image_url' para el dorso. Usa el mismo bucket público
-- 'card-images' ya creado en 004_add_card_images.sql.

alter table public.cards
  add column if not exists back_image_url text;
