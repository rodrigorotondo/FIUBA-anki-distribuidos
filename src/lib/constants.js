export const CARDS_KEY = 'anki_cards_v1';
export const DECKS_KEY = 'anki_decks_v1';
export const NAME_KEY = 'anki_username_v1';
export const PENDING_KEY = 'anki_pending_syncs_v1';
export const NOTES_LIST_KEY = 'anki_notes_list_v1';
// v2: bump para invalidar cachés viejas con rutas de imagen pre-refactor (ver Clase02)
export const NOTES_CONTENT_KEY = 'anki_notes_content_v2';
export const ALL_PROGRESS_KEY = 'anki_all_progress_v1';
export const PENDING_RETRY_INTERVAL_MS = 45000;

export const VALID_USERS = ['tania', 'santiago'];

export const RATING_LABELS = { again: 'De nuevo', hard: 'Difícil', easy: 'Fácil' };
// Estilo Anki (dentro de la misma sesión): "De nuevo" vuelve a aparecer pronto,
// "Difícil" más tarde, "Fácil" da la tarjeta por aprendida y no vuelve a salir.
export const REQUEUE_OFFSET = { again: 3, hard: 8 };

// --- Repo público con los apuntes (resúmenes por clase) de la materia ---
export const NOTES_REPO = 'TaniaFrieden/Distribuidos-1C2026';
export const NOTES_BRANCH = 'main';
export const NOTES_PATH = 'Presentaciones/Resumenes';
export const NOTES_RAW_BASE = `https://raw.githubusercontent.com/${NOTES_REPO}/${NOTES_BRANCH}/${NOTES_PATH}/`;
