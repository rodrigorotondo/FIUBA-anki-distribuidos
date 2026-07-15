import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { readJson, writeJson } from '../lib/localStorageJson';

const CAN_DELETE_KEY = 'anki_can_delete_v1';

// --- Permiso de borrado de tarjetas: solo usuarios con 'can_delete' = true en la
// tabla 'user_permissions' (ver supabase/migrations/007_add_user_delete_permission.sql).
// Los usuarios nuevos (nombre arbitrario, sin fila en 'users') quedan denegados
// por defecto. Se cachea por nombre para no perder el permiso si se abre offline.
export function useUserPermissions(userName) {
  const [canDelete, setCanDelete] = useState(() => !!readJson(CAN_DELETE_KEY, {})[userName]);

  useEffect(() => {
    if (!userName) return;
    setCanDelete(!!readJson(CAN_DELETE_KEY, {})[userName]);

    if (!supabase || !navigator.onLine) return;
    supabase
      .from('user_permissions')
      .select('can_delete')
      .eq('name', userName)
      .maybeSingle()
      .then(({ data, error }) => {
        if (error) return;
        const allowed = !!data?.can_delete;
        setCanDelete(allowed);
        writeJson(CAN_DELETE_KEY, { ...readJson(CAN_DELETE_KEY, {}), [userName]: allowed });
      });
  }, [userName]);

  return { canDelete };
}
