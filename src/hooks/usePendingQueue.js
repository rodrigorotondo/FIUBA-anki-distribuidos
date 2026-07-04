import { useEffect, useState } from 'react';
import { PENDING_KEY } from '../lib/constants';
import { readJson, writeJson } from '../lib/localStorageJson';

// --- Cola de operaciones pendientes de sincronizar con Supabase (offline-first) ---
export function usePendingQueue() {
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    setPendingCount(readPending().length);
  }, []);

  const readPending = () => readJson(PENDING_KEY, []);

  const writePending = (pending) => {
    writeJson(PENDING_KEY, pending);
    setPendingCount(pending.length);
  };

  const hasPendingOpFor = (id) => readPending().some((p) => (p.card && p.card.id === id) || p.id === id);
  const hasPendingDeckOpFor = (name) => readPending().some((p) => {
    if (p.type === 'deck_upsert' || p.type === 'deck_delete') return p.name === name;
    if (p.type === 'deck_rename') return p.oldName === name || p.newName === name;
    return false;
  });

  return { pendingCount, readPending, writePending, hasPendingOpFor, hasPendingDeckOpFor };
}
