import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../supabaseClient';
import { ALL_PROGRESS_KEY, CARDS_KEY, DECKS_KEY, PENDING_RETRY_INTERVAL_MS } from '../lib/constants';
import { nowIso, toCardRow } from '../lib/utils';
import { readJson, writeJson } from '../lib/localStorageJson';
import { usePendingQueue } from './usePendingQueue';

// --- Evita que una escritura vieja (offline/encolada) pise una más nueva ya guardada remotamente ---
const isSafeToOverwrite = async (table, match, localUpdatedAt) => {
  try {
    const { data, error } = await supabase.from(table).select('updated_at').match(match).maybeSingle();
    if (error || !data || !data.updated_at) return true;
    return new Date(localUpdatedAt) >= new Date(data.updated_at);
  } catch (e) {
    return true;
  }
};

const readLocalDecks = () => readJson(DECKS_KEY, []);

// --- Datos principales de la app: tarjetas, mazos y progreso, con sincronización
// offline-first contra Supabase (cola de pendientes, tiempo real, LWW) ---
export function useCardsAndDecks({ userName, canDelete }) {
  const [cards, setCards] = useState([]);
  const [decks, setDecks] = useState([]);
  // Progreso de TODOS los usuarios, para la pestaña Gráficos. Se cachea en localStorage
  // igual que 'cards'/'decks' para que Gráficos no quede vacío si falla la carga inicial offline.
  const [allProgress, setAllProgress] = useState(() => readJson(ALL_PROGRESS_KEY, []));
  const [isLoaded, setIsLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);

  const { pendingCount, readPending, writePending, hasPendingOpFor, hasPendingDeckOpFor } = usePendingQueue();

  // --- Sincronizar operaciones encoladas cuando falló la conexión ---
  const syncPendingOperations = async (currentUser = userName) => {
    if (!supabase || !navigator.onLine) return;

    const pending = readPending();
    if (pending.length === 0) return;

    console.log('Sincronizando operaciones pendientes con Supabase:', pending);
    const remaining = [];

    for (const op of pending) {
      try {
        if (op.type === 'upsert') {
          // Usar el usuario que generó la operación, no el usuario activo al momento de sincronizar
          // (evita atribuir el progreso de un usuario a otro si hubo un cambio de usuario offline)
          const actingUser = op.actingUser || currentUser;
          const updated_at = op.card.updated_at || nowIso();
          const cardData = toCardRow(op.card, updated_at);
          const progressData = {
            card_id: op.card.id,
            user_name: actingUser,
            rating: op.card.rating || null,
            updated_at
          };

          const cardOk = await isSafeToOverwrite('cards', { id: op.card.id }, updated_at);
          if (cardOk) {
            const { error: e1 } = await supabase.from('cards').upsert(cardData);
            if (e1) throw e1;
          } else {
            console.warn('Conflicto: hay una versión remota más nueva de la tarjeta, se descarta el cambio encolado.', op.card.id);
          }

          const progressOk = await isSafeToOverwrite('user_progress', { card_id: op.card.id, user_name: actingUser }, updated_at);
          if (progressOk) {
            const { error: e2 } = await supabase.from('user_progress').upsert(progressData, { onConflict: 'card_id,user_name' });
            if (e2) throw e2;
          } else {
            console.warn('Conflicto: hay progreso remoto más nuevo, se descarta el cambio encolado.', op.card.id);
          }
        } else if (op.type === 'delete') {
          // Borrar el progreso asociado primero (por las dudas de que haya una FK sin cascada)
          const { error: eProgress } = await supabase.from('user_progress').delete().eq('card_id', op.id);
          if (eProgress) throw eProgress;
          const { error } = await supabase.from('cards').delete().eq('id', op.id);
          if (error) throw error;
        } else if (op.type === 'deck_upsert') {
          const { error } = await supabase.from('decks').upsert({ name: op.name, updated_at: op.updated_at || nowIso() });
          if (error) throw error;
        } else if (op.type === 'deck_delete') {
          const { error } = await supabase.from('decks').delete().eq('name', op.name);
          if (error) throw error;
        } else if (op.type === 'deck_rename') {
          const renamed_at = op.updated_at || nowIso();
          const { error: eDeck } = await supabase
            .from('decks')
            .update({ name: op.newName, updated_at: renamed_at })
            .eq('name', op.oldName);
          if (eDeck) throw eDeck;
          const { error: eCards } = await supabase
            .from('cards')
            .update({ deck: op.newName, updated_at: renamed_at })
            .eq('deck', op.oldName);
          if (eCards) throw eCards;
        }
      } catch (e) {
        console.error('Fallo al sincronizar operación pendiente, re-encolando:', e);
        remaining.push(op);
      }
    }

    writePending(remaining);
  };

  const loadLocalCards = (user) => {
    const parsed = readJson(CARDS_KEY, []);
    if (!parsed.length) {
      setCards([]);
      writeJson(CARDS_KEY, []);
    } else {
      setCards(parsed);
    }
  };

  const loadLocalProgress = () => {
    setAllProgress(readJson(ALL_PROGRESS_KEY, []));
  };

  // --- Cargar tarjetas desde Supabase o LocalStorage ---
  const loadCards = async (user) => {
    setIsLoaded(false);

    if (supabase) {
      // Intentar limpiar pendientes antes de consultar para garantizar consistencia eventual (LWW)
      if (navigator.onLine) {
        await syncPendingOperations(user);
      }

      try {
        // Obtenemos TODAS las tarjetas y el progreso de TODOS los usuarios
        // (el propio para armar la cola de estudio, y el resto para la pestaña de Gráficos)
        const { data: cardsData, error: cardsError } = await supabase.from('cards').select('*');
        if (cardsError) throw cardsError;

        const { data: progressData, error: progressError } = await supabase
          .from('user_progress')
          .select('*');
        if (progressError) throw progressError;

        const progressList = progressData || [];
        setAllProgress(progressList);
        writeJson(ALL_PROGRESS_KEY, progressList);

        if (cardsData && cardsData.length > 0) {
          const progressMap = {};
          (progressData || []).forEach(p => {
            if (p.user_name === user) progressMap[p.card_id] = p;
          });

          const normalized = cardsData.map(c => ({
            ...c,
            rating: progressMap[c.id] ? progressMap[c.id].rating || null : null
          }));

          setCards(normalized);
          writeJson(CARDS_KEY, normalized);
        } else {
          setCards([]);
          writeJson(CARDS_KEY, []);
        }
      } catch (e) {
        console.error('Error cargando de Supabase, usando LocalStorage de respaldo:', e);
        loadLocalCards(user);
        loadLocalProgress();
      } finally {
        setIsLoaded(true);
      }
    } else {
      loadLocalCards(user);
      setIsLoaded(true);
    }
  };

  const loadDecks = async () => {
    if (supabase) {
      try {
        const { data, error } = await supabase.from('decks').select('name').order('name');
        if (error) throw error;
        const names = (data || []).map((d) => d.name);
        setDecks(names);
        writeJson(DECKS_KEY, names);
        return;
      } catch (e) {
        console.error('Error cargando mazos de Supabase, usando LocalStorage de respaldo:', e);
      }
    }
    setDecks(readLocalDecks());
  };

  // --- Monitorear estado de red y sincronizar pendientes ---
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      syncPendingOperations();
    };
    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Intentar sincronizar al inicio si estamos online
    if (navigator.onLine) {
      syncPendingOperations();
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [userName]);

  // --- Reintento periódico en segundo plano mientras haya pendientes ---
  // (los eventos 'online'/carga inicial no alcanzan si la pestaña queda abierta
  // y el fallo fue transitorio, ej. un error puntual del servidor)
  const hasPending = pendingCount > 0;
  useEffect(() => {
    if (!hasPending) return;
    const interval = setInterval(() => {
      if (navigator.onLine) syncPendingOperations();
    }, PENDING_RETRY_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [hasPending, userName]);

  // --- Aplicar en memoria/caché un cambio remoto recibido por Realtime ---
  const applyRemoteCardChange = (payload) => {
    const { eventType, new: newRow, old: oldRow } = payload;

    if (eventType === 'DELETE') {
      const id = oldRow?.id;
      if (!id || hasPendingOpFor(id)) return; // no pisar un borrado/edición local aún no sincronizado
      setCards((prev) => {
        const next = prev.filter((c) => c.id !== id);
        writeJson(CARDS_KEY, next);
        return next;
      });
      return;
    }

    const id = newRow?.id;
    if (!id || hasPendingOpFor(id)) return;

    setCards((prev) => {
      const exists = prev.some((c) => c.id === id);
      const next = exists
        ? prev.map((c) => (c.id === id ? { ...c, ...newRow } : c))
        : [...prev, { ...newRow, rating: null }];
      writeJson(CARDS_KEY, next);
      return next;
    });
  };

  const applyRemoteProgressChange = (payload) => {
    const { eventType, new: newRow, old: oldRow } = payload;
    const row = eventType === 'DELETE' ? oldRow : newRow;
    if (!row) return;

    // Solo se protege esta fila puntual si es un cambio propio con una escritura local
    // todavía sin confirmar — un pendiente propio en OTRA tarjeta no debe bloquear que
    // se reflejen cambios de la compañera/o en 'allProgress' (Gráficos).
    const isOwnUnsynced = row.user_name === userName && hasPendingOpFor(row.card_id);
    if (isOwnUnsynced) return;

    if (row.user_name === userName) {
      setCards((prev) => {
        const next = prev.map((c) => {
          if (c.id !== row.card_id) return c;
          return { ...c, rating: eventType === 'DELETE' ? null : (newRow.rating || null) };
        });
        writeJson(CARDS_KEY, next);
        return next;
      });
    }

    // Progreso de cualquier usuario (propio o de un compañero) para la pestaña de Gráficos
    setAllProgress((prev) => {
      const next = prev.filter((p) => !(p.card_id === row.card_id && p.user_name === row.user_name));
      if (eventType !== 'DELETE') next.push(newRow);
      writeJson(ALL_PROGRESS_KEY, next);
      return next;
    });
  };

  const applyRemoteDeckChange = (payload) => {
    const { eventType, new: newRow, old: oldRow } = payload;

    if (eventType === 'DELETE') {
      const name = oldRow?.name;
      if (!name || hasPendingDeckOpFor(name)) return;
      setDecks((prev) => {
        const next = prev.filter((d) => d !== name);
        writeJson(DECKS_KEY, next);
        return next;
      });
      return;
    }

    const name = newRow?.name;
    const oldName = oldRow?.name;
    if (!name || hasPendingDeckOpFor(name) || (oldName && hasPendingDeckOpFor(oldName))) return;

    // Si vino con nombre distinto al anterior, es un renombre: sacar el viejo y dejar el nuevo
    setDecks((prev) => {
      const withoutOld = oldName && oldName !== name ? prev.filter((d) => d !== oldName) : prev;
      const next = withoutOld.includes(name) ? withoutOld : [...withoutOld, name];
      writeJson(DECKS_KEY, next);
      return next;
    });
  };

  // --- Suscripción en tiempo real: refleja cambios de otros usuarios/dispositivos sin recargar ---
  useEffect(() => {
    if (!supabase || !userName) return;

    const channel = supabase
      .channel(`sync-${userName}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'cards' }, applyRemoteCardChange)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'user_progress' },
        applyRemoteProgressChange
      )
      .on('postgres_changes', { event: '*', schema: 'public', table: 'decks' }, applyRemoteDeckChange)
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userName]);

  // --- Subir la imagen opcional (frente o dorso) de una tarjeta al bucket 'card-images' de Storage ---
  const uploadCardImage = async (file, cardId, side) => {
    if (!supabase || !file) return null;
    try {
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase();
      const path = `${cardId}-${side}-${Date.now()}.${ext}`;
      const { error } = await supabase.storage.from('card-images').upload(path, file, { upsert: true });
      if (error) throw error;
      const { data } = supabase.storage.from('card-images').getPublicUrl(path);
      return data.publicUrl;
    } catch (e) {
      console.error('Error al subir la imagen:', e);
      window.alert(
        'No se pudo subir la imagen (¿corriste la migración 004_add_card_images.sql en Supabase?). ' +
        'La tarjeta se guarda igual, sin la imagen.'
      );
      return null;
    }
  };

  // --- Guardar tarjeta individual (Inserción/Actualización tolerante a fallos) ---
  const syncSaveCard = async (card) => {
    const updated_at = nowIso();
    const cardWithTimestamp = { ...card, updated_at };

    // 1. Guardar de inmediato en LocalStorage
    const parsed = readJson(CARDS_KEY, []);
    const index = parsed.findIndex(c => c.id === card.id);
    if (index >= 0) {
      parsed[index] = cardWithTimestamp;
    } else {
      parsed.push(cardWithTimestamp);
    }
    writeJson(CARDS_KEY, parsed);

    // 2. Intentar escribir en Supabase
    let syncSuccess = false;
    if (supabase && navigator.onLine) {
      try {
        const cardData = toCardRow(cardWithTimestamp, updated_at);
        const progressData = {
          card_id: card.id,
          user_name: userName,
          rating: card.rating || null,
          updated_at
        };

        // Evitar pisar una versión remota más nueva (escrita por otro usuario/dispositivo)
        const cardOk = await isSafeToOverwrite('cards', { id: card.id }, updated_at);
        if (cardOk) {
          const { error: e1 } = await supabase.from('cards').upsert(cardData);
          if (e1) throw e1;
        } else {
          console.warn('Conflicto: hay una versión remota más nueva de la tarjeta, se descarta esta escritura.', card.id);
        }

        const progressOk = await isSafeToOverwrite('user_progress', { card_id: card.id, user_name: userName }, updated_at);
        if (progressOk) {
          const { error: e2 } = await supabase.from('user_progress').upsert(progressData, { onConflict: 'card_id,user_name' });
          if (e2) throw e2;
        } else {
          console.warn('Conflicto: hay progreso remoto más nuevo, se descarta esta escritura.', card.id);
        }

        syncSuccess = true;
      } catch (e) {
        console.error('Error al guardar en Supabase:', e);
      }
    }

    // 3. Si falló o estamos offline, agregar a la cola de pendientes junto con quién la originó
    if (!syncSuccess) {
      const pending = readPending();
      const pIdx = pending.findIndex(p => p.card && p.card.id === card.id);
      const op = { type: 'upsert', card: cardWithTimestamp, actingUser: userName };
      if (pIdx >= 0) {
        pending[pIdx] = op;
      } else {
        pending.push(op);
      }
      writePending(pending);
    }
  };

  // --- Borrar tarjeta individual (Borrado tolerante a fallos) ---
  const syncDeleteCard = async (id) => {
    // Solo usuarios con permiso ('can_delete' en la tabla 'users') pueden borrar
    // (ver useUserPermissions); punto único de entrada para borrar una tarjeta.
    if (!canDelete) {
      console.warn('Usuario sin permiso para borrar tarjetas:', userName);
      return;
    }

    // 1. Borrar de inmediato en LocalStorage (tarjeta + su progreso cacheado)
    const saved = localStorage.getItem(CARDS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved).filter(c => c.id !== id);
      writeJson(CARDS_KEY, parsed);
    }
    setAllProgress((prev) => {
      const next = prev.filter((p) => p.card_id !== id);
      writeJson(ALL_PROGRESS_KEY, next);
      return next;
    });

    // 2. Intentar borrar en Supabase (progreso primero, por si hay una FK sin cascada)
    let syncSuccess = false;
    if (supabase && navigator.onLine) {
      try {
        const { error: eProgress } = await supabase.from('user_progress').delete().eq('card_id', id);
        if (eProgress) throw eProgress;
        const { error } = await supabase.from('cards').delete().eq('id', id);
        if (error) throw error;
        syncSuccess = true;
      } catch (e) {
        console.error('Error al borrar en Supabase:', e);
      }
    }

    // 3. Si falló o estamos offline, encolar eliminación pendiente
    if (!syncSuccess) {
      const pending = readPending();
      // Limpiar upserts pendientes de este id para evitar colisiones e inyectar el borrado
      const cleanPending = pending.filter(p => !(p.card && p.card.id === id));
      cleanPending.push({ type: 'delete', id, actingUser: userName });
      writePending(cleanPending);
    }
  };

  // --- Guardar mazo nuevo (Inserción tolerante a fallos) ---
  const syncSaveDeck = async (name) => {
    const updated_at = nowIso();

    // 1. Guardar de inmediato en LocalStorage y memoria
    const local = readLocalDecks();
    if (!local.includes(name)) {
      writeJson(DECKS_KEY, [...local, name]);
    }
    setDecks((prev) => (prev.includes(name) ? prev : [...prev, name]));

    // 2. Intentar escribir en Supabase
    let syncSuccess = false;
    if (supabase && navigator.onLine) {
      try {
        const { error } = await supabase.from('decks').upsert({ name, updated_at });
        if (error) throw error;
        syncSuccess = true;
      } catch (e) {
        console.error('Error al guardar mazo en Supabase:', e);
      }
    }

    // 3. Si falló o estamos offline, encolar
    if (!syncSuccess) {
      const pending = readPending().filter((p) => !(p.type === 'deck_delete' && p.name === name));
      pending.push({ type: 'deck_upsert', name, updated_at });
      writePending(pending);
    }
  };

  // --- Renombrar mazo (y reasignar todas sus tarjetas al nuevo nombre) ---
  const syncRenameDeck = async (oldName, newName) => {
    const updated_at = nowIso();

    // 1. Guardar de inmediato en LocalStorage y memoria: mazo y tarjetas afectadas
    // (el ajuste del mazo activo, si corresponde, lo hace el caller: ver App.jsx)
    writeJson(DECKS_KEY, readLocalDecks().map((d) => (d === oldName ? newName : d)));
    setDecks((prev) => prev.map((d) => (d === oldName ? newName : d)));

    setCards((prev) => {
      const next = prev.map((c) => (c.deck === oldName ? { ...c, deck: newName, updated_at } : c));
      writeJson(CARDS_KEY, next);
      return next;
    });

    // 2. Intentar escribir en Supabase (mazo + reasignación masiva de tarjetas)
    let syncSuccess = false;
    if (supabase && navigator.onLine) {
      try {
        const { error: eDeck } = await supabase
          .from('decks')
          .update({ name: newName, updated_at })
          .eq('name', oldName);
        if (eDeck) throw eDeck;
        const { error: eCards } = await supabase
          .from('cards')
          .update({ deck: newName, updated_at })
          .eq('deck', oldName);
        if (eCards) throw eCards;
        syncSuccess = true;
      } catch (e) {
        console.error('Error al renombrar mazo en Supabase:', e);
      }
    }

    // 3. Si falló o estamos offline, encolar (reemplaza cualquier otra operación pendiente sobre este mazo)
    if (!syncSuccess) {
      const pending = readPending().filter((p) => {
        if (p.type === 'deck_upsert' || p.type === 'deck_delete') return p.name !== oldName;
        if (p.type === 'deck_rename') return p.oldName !== oldName;
        return true;
      });
      pending.push({ type: 'deck_rename', oldName, newName, updated_at });
      writePending(pending);
    }
  };

  // --- Borrar mazo (y todas sus tarjetas) ---
  const syncDeleteDeck = async (name) => {
    // Mismo permiso que borrar tarjetas individuales (ver syncDeleteCard)
    if (!canDelete) {
      console.warn('Usuario sin permiso para borrar mazos:', userName);
      return;
    }

    // Borrar todas las tarjetas del mazo (reutiliza el borrado tolerante a fallos)
    const cardsToDelete = cards.filter((c) => c.deck === name);

    // Confirmar contra el servidor qué tarjetas tiene realmente el mazo, por si llegó una
    // tarjeta nueva (de otro usuario/dispositivo) que este cliente todavía no vio reflejada
    // en su estado local — evita dejarla huérfana con un mazo que ya no existe.
    if (supabase && navigator.onLine) {
      try {
        const { data, error } = await supabase.from('cards').select('id').eq('deck', name);
        if (!error && data) {
          const knownIds = new Set(cardsToDelete.map((c) => c.id));
          data.forEach((row) => {
            if (!knownIds.has(row.id)) cardsToDelete.push({ id: row.id, deck: name });
          });
        }
      } catch (e) {
        console.error('No se pudo confirmar contra el servidor la lista completa de tarjetas del mazo:', e);
      }
    }

    setCards((prev) => prev.filter((c) => c.deck !== name));
    for (const c of cardsToDelete) {
      await syncDeleteCard(c.id);
    }

    // 1. Borrar de inmediato en LocalStorage y memoria
    writeJson(DECKS_KEY, readLocalDecks().filter((d) => d !== name));
    setDecks((prev) => prev.filter((d) => d !== name));

    // 2. Intentar borrar en Supabase
    let syncSuccess = false;
    if (supabase && navigator.onLine) {
      try {
        const { error } = await supabase.from('decks').delete().eq('name', name);
        if (error) throw error;
        syncSuccess = true;
      } catch (e) {
        console.error('Error al borrar mazo en Supabase:', e);
      }
    }

    // 3. Si falló o estamos offline, encolar
    if (!syncSuccess) {
      const pending = readPending().filter((p) => !(p.type === 'deck_upsert' && p.name === name));
      pending.push({ type: 'deck_delete', name });
      writePending(pending);
    }
    // (el ajuste del mazo activo, si corresponde, lo hace el caller: ver App.jsx)
  };

  // --- Obtener mazos disponibles (mazos guardados + mazos derivados de tarjetas existentes) ---
  const existingDeckNames = useMemo(() => {
    const names = new Set(decks);
    cards.forEach((c) => names.add(c.deck));
    return [...names].sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  }, [cards, decks]);

  const decksList = useMemo(() => ['Todos', ...existingDeckNames], [existingDeckNames]);

  return {
    cards,
    setCards,
    decks,
    setDecks,
    allProgress,
    isLoaded,
    setIsLoaded,
    isOnline,
    pendingCount,
    existingDeckNames,
    decksList,
    loadCards,
    loadDecks,
    syncSaveCard,
    syncDeleteCard,
    syncSaveDeck,
    syncRenameDeck,
    syncDeleteDeck,
    uploadCardImage,
    syncPendingOperations,
    readPending
  };
}
