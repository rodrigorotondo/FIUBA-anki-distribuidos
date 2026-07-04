import { useState } from 'react';
import { NAME_KEY, VALID_USERS } from '../lib/constants';

// --- Usuario activo (Tania/Santiago son fijos y ya existen en la base) ---
// Solo posee el estado y la validación del usuario guardado; la carga de datos al
// iniciar/cambiar de usuario la orquesta App.jsx (necesita cards/decks/study).
export function useAuthUser() {
  const [userName, setUserName] = useState(() => {
    const savedName = localStorage.getItem(NAME_KEY);
    if (savedName && VALID_USERS.includes(savedName)) return savedName;
    if (savedName) {
      // Usuario local inválido/corrupto: limpiar y mandar a la pantalla de inicio
      localStorage.removeItem(NAME_KEY);
    }
    return '';
  });

  return { userName, setUserName };
}
