import { createClient } from '@supabase/supabase-js';

// Intentar obtener de variables de entorno (Vite / Vercel)
const ENV_URL = import.meta.env.VITE_SUPABASE_URL;
const ENV_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY;

// Obtener configuración activa (prioriza localStorage si el usuario configuró sus datos en la app,
// de lo contrario cae en las variables de entorno).
export function getSupabaseConfig() {
  const localUrl = localStorage.getItem('anki_supabase_url');
  const localKey = localStorage.getItem('anki_supabase_key');
  
  return {
    url: localUrl || ENV_URL || '',
    key: localKey || ENV_KEY || '',
    isConfigured: !!(localUrl || ENV_URL) && !!(localKey || ENV_KEY)
  };
}

let supabaseInstance = null;

export function getSupabaseClient(forceRecreate = false) {
  if (supabaseInstance && !forceRecreate) {
    return supabaseInstance;
  }

  const { url, key, isConfigured } = getSupabaseConfig();
  
  if (!isConfigured) {
    supabaseInstance = null;
    return null;
  }

  try {
    supabaseInstance = createClient(url, key);
    return supabaseInstance;
  } catch (error) {
    console.error('Error al inicializar cliente de Supabase:', error);
    supabaseInstance = null;
    return null;
  }
}
