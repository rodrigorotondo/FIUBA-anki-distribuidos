import { NOTES_RAW_BASE } from '../lib/constants';

// --- Resuelve imágenes con ruta relativa contra la carpeta de apuntes en GitHub ---
export default function NoteImage({ src, alt }) {
  const resolved = /^https?:\/\//.test(src || '') ? src : NOTES_RAW_BASE + src;
  return <img src={resolved} alt={alt} style={{ maxWidth: '100%', borderRadius: '8px' }} />;
}
