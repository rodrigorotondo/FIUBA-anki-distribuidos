export const uid = () => Math.random().toString(36).slice(2, 9);
export const nowIso = () => new Date().toISOString();

// Lista blanca de columnas de 'cards': evita mandar campos obsoletos (ej. contadores
// de un esquema viejo que puedan haber quedado colgados en una operación encolada).
export const toCardRow = (card, updated_at) => ({
  id: card.id,
  deck: card.deck,
  front: card.front,
  back: card.back,
  image_url: card.image_url || null,
  back_image_url: card.back_image_url || null,
  exam_flag: card.exam_flag || false,
  user_name: card.user_name,
  updated_at
});

export const displayName = (name) => (name ? name.charAt(0).toUpperCase() + name.slice(1) : name);

// --- Nombre de usuario: solo letras (sin espacios, números ni símbolos/inyección) ---
export const sanitizeUserName = (raw) => raw.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, '');

// --- Título legible a partir del nombre de archivo (ClaseXX_Titulo_Resumen.md) ---
export const noteTitle = (filename) => {
  const match = filename.match(/^Clase(\d+)_(.+)_Resumen\.md$/i);
  if (!match) return filename.replace(/\.md$/i, '');
  const [, num, rest] = match;
  return `Clase ${num} — ${rest.replace(/_/g, ' ')}`;
};
