import { useEffect, useState } from 'react';
import { supabase } from '../supabaseClient';
import { readJson, writeJson } from '../lib/localStorageJson';

const CAN_DELETE_KEY = 'anki_can_delete_v1';

// --- Permiso de borrado de tarjetas: solo usuarios con 'can_delete' = true en la
// tabla 'user_permissions' (ver supabase/migrations/007_add_user_delete_permission.sql).
// Los usuarios nuevos (nombre arbitrario, sin fila todavía) se crean ahí mismo con
// 'can_delete' en false. Se cachea por nombre para no perder el permiso si se abre offline.
export function useUserPermissions(userName) {
  const [canDelete, setCanDelete] = useState(() => !!readJson(CAN_DELETE_KEY, {})[userName]);

  useEffect(() => {
    if (!userName) return;
    setCanDelete(!!readJson(CAN_DELETE_KEY, {})[userName]);

    if (!supabase || !navigator.onLine) return;

    const rememberAndSet = (allowed) => {
      setCanDelete(allowed);
      writeJson(CAN_DELETE_KEY, { ...readJson(CAN_DELETE_KEY, {}), [userName]: allowed });
    };

    supabase
      .from('user_permissions')
      .select('can_delete')
      .eq('name', userName)
      .maybeSingle()
      .then(async ({ data, error }) => {
        if (error) return;

        if (!data) {
          // Usuario nuevo: se registra con el permiso de borrado denegado por defecto
          const { error: insertError } = await supabase
            .from('user_permissions')
            .upsert({ name: userName, can_delete: false }, { onConflict: 'name', ignoreDuplicates: true });
          if (insertError) console.error('Error al registrar usuario nuevo en user_permissions:', insertError);
          rememberAndSet(false);
          return;
        }

        rememberAndSet(!!data.can_delete);
      });
  }, [userName]);

  return { canDelete };
}
