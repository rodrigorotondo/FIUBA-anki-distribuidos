import { useEffect, useState } from 'react';

// useState sincronizado con localStorage. migrateFn(rawValue) es opcional y permite
// corregir/descartar un valor guardado antes de usarlo como estado inicial.
export function usePersistedState(key, defaultValue, migrateFn) {
  const [value, setValue] = useState(() => {
    const saved = localStorage.getItem(key);
    if (saved === null) return defaultValue;
    return migrateFn ? migrateFn(saved) : saved;
  });

  useEffect(() => {
    localStorage.setItem(key, value);
  }, [key, value]);

  return [value, setValue];
}
