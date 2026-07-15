import { useState } from 'react';
import { NAME_KEY } from '../lib/constants';

// --- Usuario activo (nombre arbitrario elegido por la persona al ingresar) ---
// Solo posee el estado del usuario guardado; la carga de datos al
// iniciar/cambiar de usuario la orquesta App.jsx (necesita cards/decks/study).
export function useAuthUser() {
  const [userName, setUserName] = useState(() => {
    const savedName = localStorage.getItem(NAME_KEY);
    if (savedName && savedName.trim()) return savedName;
    if (savedName) {
      // Usuario local vacío/corrupto: limpiar y mandar a la pantalla de inicio
      localStorage.removeItem(NAME_KEY);
    }
    return '';
  });

  return { userName, setUserName };
}
