import React, { useState, useEffect, useMemo } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { supabase } from './supabaseClient';

const CARDS_KEY = 'anki_cards_v1';
const DECKS_KEY = 'anki_decks_v1';
const NAME_KEY = 'anki_username_v1';
const PENDING_KEY = 'anki_pending_syncs_v1';
const NOTES_LIST_KEY = 'anki_notes_list_v1';
// v2: bump para invalidar cachés viejas con rutas de imagen pre-refactor (ver Clase02)
const NOTES_CONTENT_KEY = 'anki_notes_content_v2';
const ALL_PROGRESS_KEY = 'anki_all_progress_v1';
const PENDING_RETRY_INTERVAL_MS = 45000;

const uid = () => Math.random().toString(36).slice(2, 9);
const nowIso = () => new Date().toISOString();
const VALID_USERS = ['tania', 'santiago'];
// Lista blanca de columnas de 'cards': evita mandar campos obsoletos (ej. contadores
// de un esquema viejo que puedan haber quedado colgados en una operación encolada).
const toCardRow = (card, updated_at) => ({
  id: card.id,
  deck: card.deck,
  front: card.front,
  back: card.back,
  image_url: card.image_url || null,
  back_image_url: card.back_image_url || null,
  user_name: card.user_name,
  updated_at
});
const displayName = (name) => (name ? name.charAt(0).toUpperCase() + name.slice(1) : name);
const RATING_LABELS = { again: 'De nuevo', hard: 'Difícil', easy: 'Fácil' };
// Estilo Anki (dentro de la misma sesión): "De nuevo" vuelve a aparecer pronto,
// "Difícil" más tarde, "Fácil" da la tarjeta por aprendida y no vuelve a salir.
const REQUEUE_OFFSET = { again: 3, hard: 8 };

// --- Repo público con los apuntes (resúmenes por clase) de la materia ---
const NOTES_REPO = 'TaniaFrieden/Distribuidos-1C2026';
const NOTES_BRANCH = 'main';
const NOTES_PATH = 'Presentaciones/Resumenes';
const NOTES_RAW_BASE = `https://raw.githubusercontent.com/${NOTES_REPO}/${NOTES_BRANCH}/${NOTES_PATH}/`;

// --- Título legible a partir del nombre de archivo (ClaseXX_Titulo_Resumen.md) ---
const noteTitle = (filename) => {
  const match = filename.match(/^Clase(\d+)_(.+)_Resumen\.md$/i);
  if (!match) return filename.replace(/\.md$/i, '');
  const [, num, rest] = match;
  return `Clase ${num} — ${rest.replace(/_/g, ' ')}`;
};

// --- Resuelve imágenes con ruta relativa contra la carpeta de apuntes en GitHub ---
function NoteImage({ src, alt }) {
  const resolved = /^https?:\/\//.test(src || '') ? src : NOTES_RAW_BASE + src;
  return <img src={resolved} alt={alt} style={{ maxWidth: '100%', borderRadius: '8px' }} />;
}

// --- Barra de progreso reutilizable (total y por mazo) ---
function ProgressBar({ title, stats }) {
  const { total, rated, again, hard, easy } = stats;
  const pct = (n) => (total > 0 ? (n / total) * 100 : 0);

  return (
    <div className="progressblock">
      <div className="progressblock-header">
        <span className="progressblock-title">{title}</span>
        <span className="progressblock-count">{rated}/{total}</span>
      </div>
      <div className="progressbar">
        {total === 0 ? (
          <div className="progressbar-seg seg-empty" style={{ width: '100%' }} />
        ) : (
          <>
            <div className="progressbar-seg seg-again" style={{ width: `${pct(again)}%` }} />
            <div className="progressbar-seg seg-hard" style={{ width: `${pct(hard)}%` }} />
            <div className="progressbar-seg seg-easy" style={{ width: `${pct(easy)}%` }} />
          </>
        )}
      </div>
      <div className="progressblock-legend">
        <span><i className="dot dot-again" />De nuevo {again}</span>
        <span><i className="dot dot-hard" />Difícil {hard}</span>
        <span><i className="dot dot-easy" />Fácil {easy}</span>
      </div>
    </div>
  );
}

export default function App() {
  // --- Estados principales ---
  const [userName, setUserName] = useState('');
  const [cards, setCards] = useState([]);
  const [currentDecks, setCurrentDecks] = useState(() => {
    const raw = localStorage.getItem('anki_current_deck');
    if (!raw) return ['Todos'];
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    } catch (e) {
      // Valor antiguo: un solo nombre de mazo guardado como texto plano
      return [raw];
    }
    return ['Todos'];
  });

  // --- Selecciona/deselecciona un mazo para estudiar varios a la vez.
  // "Todos" es excluyente: elegirlo limpia el resto, y elegir uno específico lo saca de la selección ---
  const toggleCurrentDeck = (name) => {
    setCurrentDecks((prev) => {
      if (name === 'Todos') return ['Todos'];
      const withoutTodos = prev.filter((d) => d !== 'Todos');
      const next = withoutTodos.includes(name)
        ? withoutTodos.filter((d) => d !== name)
        : [...withoutTodos, name];
      return next.length === 0 ? ['Todos'] : next;
    });
  };
  const [activeView, setActiveView] = useState(() => {
    const saved = localStorage.getItem('anki_active_view') || 'study';
    return saved === 'add' ? 'list' : saved; // 'add' se fusionó con 'list'
  }); // 'study' | 'list' | 'decks' | 'charts' | 'notes' | 'user'

  useEffect(() => {
    localStorage.setItem('anki_current_deck', JSON.stringify(currentDecks));
  }, [currentDecks]);

  useEffect(() => {
    localStorage.setItem('anki_active_view', activeView);
  }, [activeView]);
  const [decks, setDecks] = useState([]);
  // Progreso de TODOS los usuarios, para la pestaña Gráficos. Se cachea en localStorage
  // igual que 'cards'/'decks' para que Gráficos no quede vacío si falla la carga inicial offline.
  const [allProgress, setAllProgress] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(ALL_PROGRESS_KEY)) || [];
    } catch (e) {
      return [];
    }
  });
  const [chartUser, setChartUser] = useState('all'); // 'all' | uno de VALID_USERS
  const [flipped, setFlipped] = useState(false);
  const [idx, setIdx] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [pendingCount, setPendingCount] = useState(0);
  const [reviewHistory, setReviewHistory] = useState([]);

  // --- Estado de la pestaña "Apuntes" (resúmenes por clase, traídos desde GitHub) ---
  const [notesList, setNotesList] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(NOTES_LIST_KEY)) || [];
    } catch (e) {
      return [];
    }
  });
  const [notesContent, setNotesContent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem(NOTES_CONTENT_KEY)) || {};
    } catch (e) {
      return {};
    }
  });
  const [selectedNote, setSelectedNote] = useState(null);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');

  // --- Helpers de la cola de sincronización pendiente ---
  const readPending = () => {
    const raw = localStorage.getItem(PENDING_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch (e) {
      return [];
    }
  };

  const writePending = (pending) => {
    localStorage.setItem(PENDING_KEY, JSON.stringify(pending));
    setPendingCount(pending.length);
  };

  const hasPendingOpFor = (id) => readPending().some((p) => (p.card && p.card.id === id) || p.id === id);
  const hasPendingDeckOpFor = (name) => readPending().some((p) => {
    if (p.type === 'deck_upsert' || p.type === 'deck_delete') return p.name === name;
    if (p.type === 'deck_rename') return p.oldName === name || p.newName === name;
    return false;
  });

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

  useEffect(() => {
    setPendingCount(readPending().length);
  }, []);

  // --- Estados de formulario (Agregar Tarjeta) ---
  const [deckInput, setDeckInput] = useState('');
  const [frontText, setFrontText] = useState('');
  const [backText, setBackText] = useState('');
  const [frontImageFile, setFrontImageFile] = useState(null);
  const [frontImagePreview, setFrontImagePreview] = useState('');
  const [backImageFile, setBackImageFile] = useState(null);
  const [backImagePreview, setBackImagePreview] = useState('');
  const [isAddingCard, setIsAddingCard] = useState(false);

  // --- Estados de formulario (Gestión de Mazos) ---
  const [newDeckName, setNewDeckName] = useState('');
  const [editingDeckName, setEditingDeckName] = useState(null); // nombre original del mazo en edición
  const [editDeckNameInput, setEditDeckNameInput] = useState('');

  // --- Estados de edición en la lista ---
  const [editingId, setEditingId] = useState(null);
  const [editDeck, setEditDeck] = useState('');
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');
  const [editFrontImageFile, setEditFrontImageFile] = useState(null);
  const [editFrontImagePreview, setEditFrontImagePreview] = useState('');
  const [editFrontRemoveImage, setEditFrontRemoveImage] = useState(false);
  const [editBackImageFile, setEditBackImageFile] = useState(null);
  const [editBackImagePreview, setEditBackImagePreview] = useState('');
  const [editBackRemoveImage, setEditBackRemoveImage] = useState(false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // --- Filtro de mazo y búsqueda de texto en "Todas las tarjetas" ---
  const [listDeckFilter, setListDeckFilter] = useState('Todos');
  const [listSearchQuery, setListSearchQuery] = useState('');

  // --- Pestaña "Repaso": recorrer tarjetas ya marcadas como Fácil, por si conviene bajarlas ---
  const [reviewDeckFilter, setReviewDeckFilter] = useState('Todos');
  const [reviewIdx, setReviewIdx] = useState(0);
  const [reviewFlipped, setReviewFlipped] = useState(false);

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

  // --- Carga de datos inicial (Usuario y Tarjetas) ---
  useEffect(() => {
    const initData = async () => {
      const savedName = localStorage.getItem(NAME_KEY);
      let activeUser = '';
      if (savedName && VALID_USERS.includes(savedName)) {
        // Los usuarios (Tania, Santiago) son fijos y ya existen en la base; no hace falta recrearlos
        setUserName(savedName);
        activeUser = savedName;
      } else if (savedName) {
        // Usuario local inválido/corrupto: limpiar y mandar a la pantalla de inicio
        localStorage.removeItem(NAME_KEY);
      }

      if (activeUser) {
        await Promise.all([loadCards(activeUser), loadDecks()]);
      } else {
        setIsLoaded(true);
      }
    };
    initData();
  }, []);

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
        localStorage.setItem(ALL_PROGRESS_KEY, JSON.stringify(progressList));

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
          localStorage.setItem(CARDS_KEY, JSON.stringify(normalized));
        } else {
          setCards([]);
          localStorage.setItem(CARDS_KEY, JSON.stringify([]));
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

  // --- Leer/Cargar mazos desde Supabase o LocalStorage ---
  const readLocalDecks = () => {
    const raw = localStorage.getItem(DECKS_KEY);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch (e) {
      return [];
    }
  };

  const loadDecks = async () => {
    if (supabase) {
      try {
        const { data, error } = await supabase.from('decks').select('name').order('name');
        if (error) throw error;
        const names = (data || []).map((d) => d.name);
        setDecks(names);
        localStorage.setItem(DECKS_KEY, JSON.stringify(names));
        return;
      } catch (e) {
        console.error('Error cargando mazos de Supabase, usando LocalStorage de respaldo:', e);
      }
    }
    setDecks(readLocalDecks());
  };

  // --- Apuntes: mensaje legible ante un fetch fallido a GitHub (distingue rate limit) ---
  const githubFetchError = (res) => {
    if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') {
      const resetAt = Number(res.headers.get('x-ratelimit-reset')) * 1000;
      const waitMin = resetAt ? Math.max(1, Math.ceil((resetAt - Date.now()) / 60000)) : null;
      return new Error(
        waitMin
          ? `GitHub limitó las requests sin autenticar. Probá de nuevo en ~${waitMin} min.`
          : 'GitHub limitó las requests sin autenticar por ahora. Probá de nuevo más tarde.'
      );
    }
    return new Error(`GitHub respondió ${res.status}`);
  };

  // --- Apuntes: traer la lista de clases del repo público de la materia (GitHub) ---
  const loadNotesList = async () => {
    setNotesError('');
    setNotesLoading(true);
    try {
      const res = await fetch(
        `https://api.github.com/repos/${NOTES_REPO}/contents/${NOTES_PATH}?ref=${NOTES_BRANCH}`
      );
      if (!res.ok) throw githubFetchError(res);
      const data = await res.json();
      const files = data
        .filter((entry) => entry.type === 'file' && entry.name.toLowerCase().endsWith('.md'))
        .map((entry) => ({ name: entry.name, title: noteTitle(entry.name) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
      setNotesList(files);
      localStorage.setItem(NOTES_LIST_KEY, JSON.stringify(files));
    } catch (e) {
      console.error('Error trayendo la lista de apuntes de GitHub, usando caché local:', e);
      if (notesList.length === 0) {
        setNotesError(e.message || 'No se pudo traer la lista de apuntes (sin conexión o sin caché previa).');
      }
    } finally {
      setNotesLoading(false);
    }
  };

  // --- Apuntes: traer el contenido markdown de una clase puntual (con caché) ---
  const loadNoteContent = async (name, force = false) => {
    if (notesContent[name] && !force) return; // ya está en caché

    setNotesError('');
    try {
      const res = await fetch(NOTES_RAW_BASE + encodeURIComponent(name));
      if (!res.ok) throw githubFetchError(res);
      const text = await res.text();
      setNotesContent((prev) => {
        const next = { ...prev, [name]: text };
        localStorage.setItem(NOTES_CONTENT_KEY, JSON.stringify(next));
        return next;
      });
    } catch (e) {
      console.error('Error trayendo el contenido del apunte de GitHub:', e);
      setNotesError(e.message || 'No se pudo traer este apunte (sin conexión y todavía no está en caché).');
    }
  };

  // --- Aplicar en memoria/caché un cambio remoto recibido por Realtime ---
  const applyRemoteCardChange = (payload) => {
    const { eventType, new: newRow, old: oldRow } = payload;

    if (eventType === 'DELETE') {
      const id = oldRow?.id;
      if (!id || hasPendingOpFor(id)) return; // no pisar un borrado/edición local aún no sincronizado
      setCards((prev) => {
        const next = prev.filter((c) => c.id !== id);
        localStorage.setItem(CARDS_KEY, JSON.stringify(next));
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
      localStorage.setItem(CARDS_KEY, JSON.stringify(next));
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
        localStorage.setItem(CARDS_KEY, JSON.stringify(next));
        return next;
      });
    }

    // Progreso de cualquier usuario (propio o de un compañero) para la pestaña de Gráficos
    setAllProgress((prev) => {
      const next = prev.filter((p) => !(p.card_id === row.card_id && p.user_name === row.user_name));
      if (eventType !== 'DELETE') next.push(newRow);
      localStorage.setItem(ALL_PROGRESS_KEY, JSON.stringify(next));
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
        localStorage.setItem(DECKS_KEY, JSON.stringify(next));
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
      localStorage.setItem(DECKS_KEY, JSON.stringify(next));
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

  const loadLocalCards = (user) => {
    const saved = localStorage.getItem(CARDS_KEY);
    let parsed = [];
    try {
      parsed = saved ? JSON.parse(saved) : [];
    } catch (e) {
      parsed = [];
    }
    
    if (!parsed.length) {
      setCards([]);
      localStorage.setItem(CARDS_KEY, JSON.stringify([]));
    } else {
      setCards(parsed);
    }
  };

  const loadLocalProgress = () => {
    try {
      const raw = localStorage.getItem(ALL_PROGRESS_KEY);
      setAllProgress(raw ? JSON.parse(raw) : []);
    } catch (e) {
      setAllProgress([]);
    }
  };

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
    const saved = localStorage.getItem(CARDS_KEY);
    let parsed = saved ? JSON.parse(saved) : [];
    const index = parsed.findIndex(c => c.id === card.id);
    if (index >= 0) {
      parsed[index] = cardWithTimestamp;
    } else {
      parsed.push(cardWithTimestamp);
    }
    localStorage.setItem(CARDS_KEY, JSON.stringify(parsed));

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
    // 1. Borrar de inmediato en LocalStorage (tarjeta + su progreso cacheado)
    const saved = localStorage.getItem(CARDS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved).filter(c => c.id !== id);
      localStorage.setItem(CARDS_KEY, JSON.stringify(parsed));
    }
    setAllProgress((prev) => {
      const next = prev.filter((p) => p.card_id !== id);
      localStorage.setItem(ALL_PROGRESS_KEY, JSON.stringify(next));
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
      localStorage.setItem(DECKS_KEY, JSON.stringify([...local, name]));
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

    // 1. Guardar de inmediato en LocalStorage y memoria: mazo, tarjetas afectadas y mazo activo
    localStorage.setItem(DECKS_KEY, JSON.stringify(readLocalDecks().map((d) => (d === oldName ? newName : d))));
    setDecks((prev) => prev.map((d) => (d === oldName ? newName : d)));

    setCards((prev) => {
      const next = prev.map((c) => (c.deck === oldName ? { ...c, deck: newName, updated_at } : c));
      localStorage.setItem(CARDS_KEY, JSON.stringify(next));
      return next;
    });

    setCurrentDecks((prev) => (prev.includes(oldName) ? prev.map((d) => (d === oldName ? newName : d)) : prev));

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
    localStorage.setItem(DECKS_KEY, JSON.stringify(readLocalDecks().filter((d) => d !== name)));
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

    setCurrentDecks((prev) => {
      const next = prev.filter((d) => d !== name);
      return next.length === 0 ? ['Todos'] : next;
    });
  };

  // --- Registro de nombre ---
  const handleStart = async (selectedUser) => {
    if (!selectedUser) return;

    // Los usuarios (Tania, Santiago) son fijos y ya existen en la base; no hace falta recrearlos
    setUserName(selectedUser);
    localStorage.setItem(NAME_KEY, selectedUser);
    await Promise.all([loadCards(selectedUser), loadDecks()]);
  };


  // --- Cambiar de Usuario ---
  const handleChangeUser = () => {
    localStorage.removeItem(NAME_KEY);
    localStorage.removeItem('anki_active_view');
    localStorage.removeItem('anki_current_deck');
    setUserName('');
    setCards([]);
    setDecks([]);
    setCurrentDecks(['Todos']);
    setIdx(0);
    setFlipped(false);
    setActiveView('study');
  };

  // --- Obtener mazos disponibles (mazos guardados + mazos derivados de tarjetas existentes) ---
  const existingDeckNames = useMemo(() => {
    const names = new Set(decks);
    cards.forEach((c) => names.add(c.deck));
    return [...names].sort((a, b) => a.localeCompare(b));
  }, [cards, decks]);

  const decksList = useMemo(() => ['Todos', ...existingDeckNames], [existingDeckNames]);

  // --- Texto para referirse a la selección activa de mazos (uno, varios, o todos) ---
  const isAllDecksSelected = currentDecks.includes('Todos');
  const activeDeckLabel = isAllDecksSelected
    ? 'de todos los mazos'
    : currentDecks.length > 1
      ? 'de los mazos seleccionados'
      : 'del mazo';
  const emptyDeckText = !isAllDecksSelected && currentDecks.length === 1
    ? 'este mazo'
    : 'estos mazos';

  // --- Tarjetas de "Todas las tarjetas": filtradas por mazo y por texto (frente/dorso) ---
  const listFilteredCards = useMemo(() => {
    const query = listSearchQuery.trim().toLowerCase();
    return cards.filter((c) => {
      const matchesDeck = listDeckFilter === 'Todos' || c.deck === listDeckFilter;
      const matchesQuery = !query
        || c.front?.toLowerCase().includes(query)
        || c.back?.toLowerCase().includes(query);
      return matchesDeck && matchesQuery;
    });
  }, [cards, listDeckFilter, listSearchQuery]);

  // --- Orden aleatorio de la cola: se fija por mazo y solo se vuelve a barajar si
  // cambian las tarjetas que lo componen (no en cada calificación), para que "Anterior"
  // no termine mostrando otra tarjeta distinta a la que se acaba de deshacer ---
  const deckCardIds = useMemo(() => {
    return cards
      .filter((c) => currentDecks.includes('Todos') || currentDecks.includes(c.deck))
      .map((c) => c.id)
      .sort()
      .join(',');
  }, [cards, currentDecks]);

  const [shuffledIds, setShuffledIds] = useState([]);

  useEffect(() => {
    const ids = deckCardIds ? deckCardIds.split(',') : [];
    setShuffledIds(ids.sort(() => Math.random() - 0.5));
  }, [deckCardIds]);

  // --- Cola de repaso (Todas las tarjetas del mazo, en el orden ya barajado) ---
  const queue = useMemo(() => {
    const cardById = new Map(cards.map((c) => [c.id, c]));
    return shuffledIds.map((id) => cardById.get(id)).filter(Boolean);
  }, [shuffledIds, cards]);

  // Solo "Fácil" da una tarjeta por aprendida; "completado" depende de esto, no solo
  // de haber llegado al final del recorrido (el reencolado de "De nuevo"/"Difícil" ya
  // evita que el índice pase de largo, pero esto lo deja explícito y a prueba de bugs).
  const deckCompleted = queue.length > 0 && queue.every((c) => c.rating === 'easy');

  // Tarjetas únicas ya aprendidas ("Fácil"), para el contador. No se usa la posición
  // en la cola (idx) porque "De nuevo"/"Difícil" la reencolan más adelante: mostrar
  // "siguiente N de M" ahí sería engañoso, ya que M no refleja cuántas faltan de verdad.
  const learnedCount = useMemo(() => queue.filter((c) => c.rating === 'easy').length, [queue]);

  // --- Progreso de cada tarjeta por usuario (para poder ver a Tania, a Santiago, o a ambos) ---
  const progressByCardUser = useMemo(() => {
    const map = new Map();
    allProgress.forEach((p) => map.set(`${p.card_id}|${p.user_name}`, p.rating || null));
    return map;
  }, [allProgress]);

  // --- Estadísticas de progreso (total y por mazo) para la pestaña de Gráficos ---
  const progressStats = useMemo(() => {
    const users = chartUser === 'all' ? VALID_USERS : [chartUser];

    const ratingOf = (card, user) =>
      user === userName ? (card.rating || null) : (progressByCardUser.get(`${card.id}|${user}`) || null);

    const computeStats = (list) => {
      let total = 0, rated = 0, again = 0, hard = 0, easy = 0;
      list.forEach((card) => {
        users.forEach((user) => {
          total += 1;
          const r = ratingOf(card, user);
          if (r === 'again') { rated += 1; again += 1; }
          else if (r === 'hard') { rated += 1; hard += 1; }
          else if (r === 'easy') { rated += 1; easy += 1; }
        });
      });
      return { total, rated, again, hard, easy };
    };

    return {
      overall: computeStats(cards),
      byDeck: existingDeckNames.map((deck) => ({
        deck,
        ...computeStats(cards.filter((c) => c.deck === deck))
      }))
    };
  }, [cards, chartUser, progressByCardUser, userName, existingDeckNames]);

  // Asegurar que el índice no quede fuera de rango. idx === queue.length es un valor
  // válido: significa "se llegó al final del mazo" (no hay que resetearlo a 0 ni dar
  // la vuelta a la primera tarjeta); solo se corrige si quedó más allá de eso.
  // Si por algún motivo se llegó al final sin que todas estén en "Fácil" (no debería
  // pasar con el reencolado, pero por las dudas), se salta a la primera pendiente.
  useEffect(() => {
    if (idx >= queue.length && !deckCompleted) {
      const firstPending = queue.findIndex((c) => c.rating !== 'easy');
      setIdx(firstPending === -1 ? 0 : firstPending);
    } else if (idx > queue.length) {
      setIdx(0);
    }
  }, [queue, idx, deckCompleted]);

  // --- Reiniciar mazo activo (borra las calificaciones) ---
  const handleRestartDeck = async () => {
    const updated = cards.map((c) => {
      if (currentDecks.includes('Todos') || currentDecks.includes(c.deck)) {
        const updatedCard = { ...c, rating: null };
        syncSaveCard(updatedCard);
        return updatedCard;
      }
      return c;
    });
    setCards(updated);
    setIdx(0);
    setFlipped(false);
    setReviewHistory([]);
  };

  // --- Volver al inicio del mazo (solo navegación: mantiene calificaciones y estadísticas) ---
  const handleGoToStart = () => {
    setIdx(0);
    setFlipped(false);
    setReviewHistory([]);
  };

  // --- Calificar tarjeta (De nuevo / Difícil / Fácil), estilo Anki dentro de la sesión:
  // "De nuevo"/"Difícil" reinsertan la tarjeta más adelante en la cola para volver a
  // preguntarla en esta misma sesión; solo "Fácil" la da por aprendida y no vuelve a salir ---
  const handleRate = async (rating) => {
    const currentCard = queue[idx];
    if (!currentCard || currentCard.rating === 'easy') return;

    // Snapshot para poder deshacer también el reordenamiento con "Anterior"
    setReviewHistory((prev) => [...prev, { cardId: currentCard.id, idx, shuffledIds: [...shuffledIds] }]);

    const updatedCard = { ...currentCard, rating };
    setCards((prev) => prev.map((c) => (c.id === currentCard.id ? updatedCard : c)));
    await syncSaveCard(updatedCard);
    setFlipped(false);

    if (rating === 'again' || rating === 'hard') {
      const withoutCurrent = shuffledIds.filter((id) => id !== currentCard.id);
      const insertAt = Math.min(idx + REQUEUE_OFFSET[rating], withoutCurrent.length);
      setShuffledIds([...withoutCurrent.slice(0, insertAt), currentCard.id, ...withoutCurrent.slice(insertAt)]);
      // No avanzar más allá de la nueva posición de la tarjeta reencolada, para no "saltearla"
      setIdx((prevIdx) => Math.min(prevIdx + 1, insertAt));
    } else {
      setIdx((prevIdx) => prevIdx + 1);
    }
  };

  // --- No Contestar (Saltar Tarjeta) ---
  const handleSkip = () => {
    const currentCard = queue[idx];
    if (!currentCard) return;

    setReviewHistory((prev) => [...prev, { cardId: currentCard.id, idx, shuffledIds: [...shuffledIds] }]);

    setFlipped(false);

    // Avanzar (sin dar la vuelta al llegar al final; ver comentario en handleRate)
    setIdx((prevIdx) => prevIdx + 1);
  };

  // --- Corregir una calificación puesta por error (acción explícita, no automática) ---
  const handleChangeRating = async () => {
    const currentCard = queue[idx];
    if (!currentCard || !currentCard.rating) return;

    const updatedCard = { ...currentCard, rating: null };
    setCards((prev) => prev.map((c) => (c.id === currentCard.id ? updatedCard : c)));
    await syncSaveCard(updatedCard);
  };

  // --- Cola de repaso: tarjetas ya marcadas "Fácil" (por mazo), para poder bajarlas si
  // al volver a verlas no te acordás. No se reordena en cada acción como en Estudiar: al
  // bajar una tarjeta simplemente sale del filtro y las siguientes se corren un lugar. ---
  const reviewQueue = useMemo(() => {
    return cards.filter(
      (c) => c.rating === 'easy' && (reviewDeckFilter === 'Todos' || c.deck === reviewDeckFilter)
    );
  }, [cards, reviewDeckFilter]);

  useEffect(() => {
    if (reviewIdx >= reviewQueue.length && reviewIdx !== 0) setReviewIdx(0);
  }, [reviewQueue, reviewIdx]);

  // --- Bajar una tarjeta de "Fácil" a "De nuevo"/"Difícil" desde la pestaña Repaso ---
  const handleReviewDowngrade = async (rating) => {
    const currentCard = reviewQueue[reviewIdx];
    if (!currentCard) return;

    const updatedCard = { ...currentCard, rating };
    setCards((prev) => prev.map((c) => (c.id === currentCard.id ? updatedCard : c)));
    await syncSaveCard(updatedCard);
    setReviewFlipped(false);
  };

  // --- Confirmar que sigue siendo fácil y pasar a la próxima (da la vuelta al llegar al final) ---
  const handleReviewKeepEasy = () => {
    setReviewFlipped(false);
    setReviewIdx((i) => (i + 1 >= reviewQueue.length ? 0 : i + 1));
  };

  const handleReviewPrev = () => {
    setReviewFlipped(false);
    setReviewIdx((i) => Math.max(i - 1, 0));
  };

  // --- Volver a ver la tarjeta anterior (solo navegación: no permite recalificarla) ---
  const handleUndo = () => {
    if (reviewHistory.length === 0) return;

    const lastAction = reviewHistory[reviewHistory.length - 1];
    setReviewHistory((prev) => prev.slice(0, -1));

    // Restaurar también el orden de la cola (por si "De nuevo"/"Difícil" la reordenaron),
    // manteniendo la calificación que ya tenía (eso lo maneja "Corregir", no "Anterior")
    setShuffledIds(lastAction.shuffledIds);
    setIdx(lastAction.idx);
    setFlipped(true);
  };

  // --- Agregar Tarjeta ---
  const handleAddCard = async () => {
    if (isAddingCard) return; // evita doble click mientras se sube la imagen

    const front = frontText.trim();
    const back = backText.trim();
    const deck = deckInput;

    if (!front || !back || !deck) return;

    setIsAddingCard(true);
    try {
      const id = uid();
      const image_url = frontImageFile ? await uploadCardImage(frontImageFile, id, 'front') : null;
      const back_image_url = backImageFile ? await uploadCardImage(backImageFile, id, 'back') : null;

      const newCard = {
        id,
        user_name: userName,
        deck,
        front,
        back,
        image_url,
        back_image_url,
        rating: null
      };

      setCards([...cards, newCard]);
      await syncSaveCard(newCard);

      // Resetear formulario
      setFrontText('');
      setBackText('');
      setDeckInput('');
      setFrontImageFile(null);
      setFrontImagePreview('');
      setBackImageFile(null);
      setBackImagePreview('');
    } finally {
      setIsAddingCard(false);
    }
  };

  // --- Agregar Mazo ---
  const handleAddDeck = async () => {
    const name = newDeckName.trim();
    if (!name) return;
    if (existingDeckNames.some((d) => d.toLowerCase() === name.toLowerCase())) {
      setNewDeckName('');
      return;
    }
    await syncSaveDeck(name);
    setNewDeckName('');
  };

  // --- Quitar Mazo (y todas sus tarjetas) ---
  const handleDeleteDeck = async (name) => {
    const count = cards.filter((c) => c.deck === name).length;
    const msg = count > 0
      ? `El mazo "${name}" tiene ${count} tarjeta${count !== 1 ? 's' : ''}. Se van a borrar todas. ¿Continuar?`
      : `¿Quitar el mazo "${name}"?`;
    if (!window.confirm(msg)) return;
    await syncDeleteDeck(name);
  };

  // --- Iniciar edición de nombre de mazo ---
  const startEditingDeck = (name) => {
    setEditingDeckName(name);
    setEditDeckNameInput(name);
  };

  // --- Guardar renombre de mazo ---
  const handleSaveEditDeck = async () => {
    const oldName = editingDeckName;
    const newName = editDeckNameInput.trim();
    if (!oldName || !newName) return;

    if (newName === oldName) {
      setEditingDeckName(null);
      return;
    }
    if (existingDeckNames.some((d) => d !== oldName && d.toLowerCase() === newName.toLowerCase())) {
      window.alert(`Ya existe un mazo llamado "${newName}".`);
      return;
    }

    setEditingDeckName(null);
    await syncRenameDeck(oldName, newName);
  };

  // --- Borrar Tarjeta ---
  const handleDeleteCard = async (id) => {
    setCards(cards.filter((c) => c.id !== id));
    await syncDeleteCard(id);
  };

  // --- Iniciar Edición ---
  const startEditing = (card) => {
    setEditingId(card.id);
    setEditDeck(card.deck);
    setEditFront(card.front);
    setEditBack(card.back);
    setEditFrontImageFile(null);
    setEditFrontImagePreview(card.image_url || '');
    setEditFrontRemoveImage(false);
    setEditBackImageFile(null);
    setEditBackImagePreview(card.back_image_url || '');
    setEditBackRemoveImage(false);
  };

  // --- Guardar Edición ---
  const handleSaveEdit = async (id) => {
    if (isSavingEdit) return; // evita doble click mientras se sube la imagen

    const targetCard = cards.find(c => c.id === id);
    if (!targetCard || !editDeck) return;

    setIsSavingEdit(true);
    try {
      let image_url = targetCard.image_url || null;
      if (editFrontRemoveImage) {
        image_url = null;
      } else if (editFrontImageFile) {
        const uploaded = await uploadCardImage(editFrontImageFile, id, 'front');
        if (uploaded) image_url = uploaded;
      }

      let back_image_url = targetCard.back_image_url || null;
      if (editBackRemoveImage) {
        back_image_url = null;
      } else if (editBackImageFile) {
        const uploaded = await uploadCardImage(editBackImageFile, id, 'back');
        if (uploaded) back_image_url = uploaded;
      }

      const updatedCard = {
        ...targetCard,
        deck: editDeck,
        front: editFront.trim(),
        back: editBack.trim(),
        image_url,
        back_image_url
      };

      setCards(cards.map((c) => (c.id === id ? updatedCard : c)));
      await syncSaveCard(updatedCard);
      setEditingId(null);
      setEditFrontImageFile(null);
      setEditFrontImagePreview('');
      setEditFrontRemoveImage(false);
      setEditBackImageFile(null);
      setEditBackImagePreview('');
      setEditBackRemoveImage(false);
    } finally {
      setIsSavingEdit(false);
    }
  };



  // --- Pantalla de carga ---
  if (!isLoaded) {
    return (
      <div className="namescreen">
        <div className="empty">
          <span className="big">🔄</span>
          Cargando datos y sincronizando...
        </div>
      </div>
    );
  }

  // --- Pantalla de registro de nombre ---
  if (!userName) {
    return (
      <div className="namescreen">
        <h1>Distribuidos - Repaso Final</h1>
        <p>Seleccioná tu usuario para comenzar:</p>
        <div style={{ display: 'flex', gap: '16px', width: '100%', marginTop: '12px' }}>
          <button style={{ flex: 1 }} onClick={() => handleStart('tania')}>Tania</button>
          <button style={{ flex: 1 }} onClick={() => handleStart('santiago')}>Santiago</button>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '60px' }}>
          <button
            onClick={async () => {
              let pending = readPending();
              if (pending.length > 0 && navigator.onLine && supabase) {
                await syncPendingOperations();
                pending = readPending();
              }
              if (pending.length > 0) {
                const confirmed = window.confirm(
                  `Hay ${pending.length} cambio(s) sin sincronizar con el servidor. Si borrás la caché ahora se van a perder. ¿Borrar de todos modos?`
                );
                if (!confirmed) return;
              }
              localStorage.clear();
              window.location.reload();
            }}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--dim)',
              fontSize: '10px',
              opacity: 0.15,
              cursor: 'pointer',
              transition: 'opacity 0.2s'
            }}
            onMouseEnter={(e) => e.target.style.opacity = 0.8}
            onMouseLeave={(e) => e.target.style.opacity = 0.15}
          >
            Borrar caché
          </button>
        </div>
      </div>
    );
  }

  // --- Componente principal ---
  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

      {/* Estado de conexión / sincronización */}
      <div className="syncbar">
        <span>{isOnline ? '🟢 En línea' : '🔴 Sin conexión'}</span>
        {pendingCount > 0 && (
          <span>· {pendingCount} cambio{pendingCount > 1 ? 's' : ''} pendiente{pendingCount > 1 ? 's' : ''} de sincronizar</span>
        )}
      </div>

      {/* Navegación */}
      <div className="navbar">
        <button
          className={`navbtn ${activeView === 'study' ? 'active' : ''}`}
          onClick={() => { setActiveView('study'); setFlipped(false); }}
        >
          Estudiar
        </button>
        <button
          className={`navbtn ${activeView === 'review' ? 'active' : ''}`}
          onClick={() => { setActiveView('review'); setReviewFlipped(false); }}
        >
          Repaso
        </button>
        <button
          className={`navbtn ${activeView === 'decks' ? 'active' : ''}`}
          onClick={() => setActiveView('decks')}
        >
          Mazos
        </button>
        <button
          className={`navbtn ${activeView === 'list' ? 'active' : ''}`}
          onClick={() => setActiveView('list')}
        >
          Tarjetas
        </button>
        <button
          className={`navbtn ${activeView === 'charts' ? 'active' : ''}`}
          onClick={() => setActiveView('charts')}
        >
          Progreso
        </button>
        <button
          className={`navbtn ${activeView === 'notes' ? 'active' : ''}`}
          onClick={() => { setActiveView('notes'); if (notesList.length === 0) loadNotesList(); }}
        >
          Apuntes
        </button>
        <button
          className={`navbtn ${activeView === 'user' ? 'active' : ''}`}
          onClick={() => setActiveView('user')}
        >
          Usuario
        </button>
      </div>

      {activeView === 'study' && (
        <>
          <div className="greet">Hola, {displayName(userName)}</div>
          <h1 style={{ marginBottom: '32px' }}>Distribuidos - Repaso Final</h1>
        </>
      )}

      {/* Selector de Mazos (solo se muestra en Estudiar) */}
      {activeView === 'study' && (
        <div className="deckbar">
          {decksList.map((d) => (
            <button
              key={d}
              className={`deckbtn ${currentDecks.includes(d) ? 'active' : ''}`}
              onClick={() => { toggleCurrentDeck(d); setIdx(0); setFlipped(false); setReviewHistory([]); }}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      {/* VISTA: ESTUDIAR */}
      {activeView === 'study' && (
        <div className="stage">
          <div className="toprow">
            <button
              className="restart"
              onClick={handleUndo}
              disabled={reviewHistory.length === 0}
              style={{ visibility: reviewHistory.length === 0 ? 'hidden' : 'visible' }}
            >
              ‹ Anterior
            </button>
            <div className="counter">
              {queue.length > 0 ? `${learnedCount} / ${queue.length} aprendidas` : ''}
            </div>
          </div>

          <div className={`cardwrap ${flipped ? 'flipped' : ''}`} onClick={() => queue[idx] && !flipped && setFlipped(true)}>
            {/* Spacer en flujo normal (no absoluto): le da a .cardwrap el alto real
                del lado visible, para que la tarjeta crezca con imágenes o texto largo */}
            <div className="card card-spacer" aria-hidden="true">
              {queue.length === 0 || deckCompleted ? (
                <div className="empty">
                  <span className="big">🎉</span>
                  {queue.length === 0 ? `No hay tarjetas pendientes en ${emptyDeckText}` : `¡Completaste todas las tarjetas de ${emptyDeckText}!`}
                </div>
              ) : (
                <div className="card-content">
                  {!flipped
                    ? queue[idx]?.image_url && <img className="card-image" src={queue[idx].image_url} alt="" />
                    : queue[idx]?.back_image_url && <img className="card-image" src={queue[idx].back_image_url} alt="" />}
                  <span className="card-text">{!flipped ? queue[idx]?.front : queue[idx]?.back}</span>
                </div>
              )}
            </div>

            {queue.length === 0 ? (
              <div className="card front">
                <div className="empty">
                  <span className="big">🎉</span>
                  No hay tarjetas pendientes en {emptyDeckText}
                </div>
              </div>
            ) : deckCompleted ? (
              <div className="card front">
                <div className="empty">
                  <span className="big">🎉</span>
                  ¡Completaste todas las tarjetas de {emptyDeckText}!
                </div>
              </div>
            ) : (
              <>
                <div className="card front">
                  <span className="tag">{queue[idx]?.deck}</span>
                  {queue[idx]?.rating && (
                    <span className="ratedBadge">✓ {RATING_LABELS[queue[idx].rating]}</span>
                  )}
                  <div className="card-content">
                    {queue[idx]?.image_url && <img className="card-image" src={queue[idx].image_url} alt="" />}
                    <span className="card-text">{queue[idx]?.front}</span>
                  </div>
                </div>
                <div className="card back">
                  <span className="tag">{queue[idx]?.deck}</span>
                  {queue[idx]?.rating && (
                    <span className="ratedBadge">✓ {RATING_LABELS[queue[idx].rating]}</span>
                  )}
                  <div className="card-content">
                    {queue[idx]?.back_image_url && <img className="card-image" src={queue[idx].back_image_url} alt="" />}
                    <span className="card-text">{queue[idx]?.back}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {queue.length > 0 && idx < queue.length && (
            <>
              {!flipped ? (
                <div className="controls">
                  <button className="answerbtn" style={{ margin: 0, flex: 2 }} onClick={() => setFlipped(true)}>
                    Mostrar respuesta
                  </button>
                  <button className="answerbtn" style={{ margin: 0, flex: 1, background: 'var(--mid)' }} onClick={handleSkip}>
                    Pasapalabra ⏭
                  </button>
                </div>
              ) : queue[idx]?.rating === 'easy' ? (
                <div className="ratedBlock">
                  <div className="ratedBlock-label">
                    Ya calificada: <strong>{RATING_LABELS[queue[idx].rating]}</strong>
                  </div>
                  <div className="controls" style={{ marginTop: 0 }}>
                    <button className="answerbtn" style={{ margin: 0 }} onClick={handleChangeRating}>
                      ✎ Corregir
                    </button>
                    <button className="answerbtn" style={{ margin: 0 }} onClick={handleSkip}>
                      Siguiente →
                    </button>
                  </div>
                </div>
              ) : (
                <div className="controls">
                  <button className="b-bad" onClick={() => handleRate('again')}>De nuevo</button>
                  <button className="b-mid" onClick={() => handleRate('hard')}>Difícil</button>
                  <button className="b-good" onClick={() => handleRate('easy')}>Fácil</button>
                </div>
              )}
            </>
          )}

          <div className="hint">
            De nuevo/Difícil vuelven a aparecer en esta sesión · Fácil la da por aprendida
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center', marginTop: '24px' }}>
            <button className="restart" onClick={handleGoToStart}>
              ⇤ volver al inicio {isAllDecksSelected || currentDecks.length > 1 ? 'de la selección' : 'del mazo'}
            </button>
            <button className="restart" onClick={handleRestartDeck}>
              ↺ reiniciar estadísticas {activeDeckLabel}
            </button>
          </div>
        </div>
      )}

      {/* Selector de Mazos (solo se muestra en Repaso) */}
      {activeView === 'review' && (
        <div className="deckbar">
          {decksList.map((d) => (
            <button
              key={d}
              className={`deckbtn ${d === reviewDeckFilter ? 'active' : ''}`}
              onClick={() => { setReviewDeckFilter(d); setReviewIdx(0); setReviewFlipped(false); }}
            >
              {d}
            </button>
          ))}
        </div>
      )}

      {/* VISTA: REPASO (tarjetas ya marcadas Fácil, por si al volver a verlas no te acordás) */}
      {activeView === 'review' && (
        <div className="stage">
          <div className="toprow">
            <button
              className="restart"
              onClick={handleReviewPrev}
              disabled={reviewIdx === 0}
              style={{ visibility: reviewIdx === 0 ? 'hidden' : 'visible' }}
            >
              ‹ Anterior
            </button>
            <div className="counter">
              {reviewQueue.length > 0 ? `${reviewIdx + 1} / ${reviewQueue.length} fáciles` : ''}
            </div>
          </div>

          <div
            className={`cardwrap ${reviewFlipped ? 'flipped' : ''}`}
            onClick={() => reviewQueue[reviewIdx] && !reviewFlipped && setReviewFlipped(true)}
          >
            <div className="card card-spacer" aria-hidden="true">
              {reviewQueue.length === 0 ? (
                <div className="empty">
                  <span className="big">🎉</span>
                  Todavía no marcaste ninguna tarjeta como Fácil en este mazo
                </div>
              ) : (
                <div className="card-content">
                  {!reviewFlipped
                    ? reviewQueue[reviewIdx]?.image_url && <img className="card-image" src={reviewQueue[reviewIdx].image_url} alt="" />
                    : reviewQueue[reviewIdx]?.back_image_url && <img className="card-image" src={reviewQueue[reviewIdx].back_image_url} alt="" />}
                  <span className="card-text">{!reviewFlipped ? reviewQueue[reviewIdx]?.front : reviewQueue[reviewIdx]?.back}</span>
                </div>
              )}
            </div>

            {reviewQueue.length === 0 ? (
              <div className="card front">
                <div className="empty">
                  <span className="big">🎉</span>
                  Todavía no marcaste ninguna tarjeta como Fácil en este mazo
                </div>
              </div>
            ) : (
              <>
                <div className="card front">
                  <span className="tag">{reviewQueue[reviewIdx]?.deck}</span>
                  <div className="card-content">
                    {reviewQueue[reviewIdx]?.image_url && <img className="card-image" src={reviewQueue[reviewIdx].image_url} alt="" />}
                    <span className="card-text">{reviewQueue[reviewIdx]?.front}</span>
                  </div>
                </div>
                <div className="card back">
                  <span className="tag">{reviewQueue[reviewIdx]?.deck}</span>
                  <div className="card-content">
                    {reviewQueue[reviewIdx]?.back_image_url && <img className="card-image" src={reviewQueue[reviewIdx].back_image_url} alt="" />}
                    <span className="card-text">{reviewQueue[reviewIdx]?.back}</span>
                  </div>
                </div>
              </>
            )}
          </div>

          {reviewQueue.length > 0 && (
            <>
              {!reviewFlipped ? (
                <button className="answerbtn" onClick={() => setReviewFlipped(true)}>
                  Mostrar respuesta
                </button>
              ) : (
                <div className="controls">
                  <button className="b-bad" onClick={() => handleReviewDowngrade('again')}>De nuevo</button>
                  <button className="b-mid" onClick={() => handleReviewDowngrade('hard')}>Difícil</button>
                  <button className="b-good" onClick={handleReviewKeepEasy}>Sigue fácil →</button>
                </div>
              )}
            </>
          )}

          <div className="hint">
            Repasá las que ya diste por aprendidas · De nuevo/Difícil la sacan de esta lista y la vuelven a la cola de Estudiar
          </div>
        </div>
      )}

      {/* VISTA: MAZOS (Agregar/Quitar) */}
      {activeView === 'decks' && (
        <div className="addbar">
          <h2>Mazos</h2>
          <input
            placeholder="Nombre del nuevo mazo"
            value={newDeckName}
            onChange={(e) => setNewDeckName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleAddDeck()}
          />
          <button onClick={handleAddDeck} disabled={!newDeckName.trim()}>+ Agregar mazo</button>
          <div id="listContainer" style={{ marginTop: '28px' }}>
            {existingDeckNames.length === 0 ? (
              <div className="emptylist">No hay mazos todavía.</div>
            ) : (
              existingDeckNames.map((name) => {
                const count = cards.filter((c) => c.deck === name).length;
                const isEditing = editingDeckName === name;
                return (
                  <div key={name} className={`listrow ${isEditing ? 'editing' : ''}`}>
                    {isEditing ? (
                      <>
                        <input
                          value={editDeckNameInput}
                          onChange={(e) => setEditDeckNameInput(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSaveEditDeck()}
                          autoFocus
                        />
                        <div className="lr-actions">
                          <button className="saveB" onClick={handleSaveEditDeck} disabled={!editDeckNameInput.trim()}>Guardar</button>
                          <button className="cancelB" onClick={() => setEditingDeckName(null)}>Cancelar</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="listrow-content">
                          <div className="lr-deck">{name}</div>
                          <div className="lr-front" style={{ color: 'var(--dim)' }}>
                            {count} tarjeta{count !== 1 ? 's' : ''}
                          </div>
                        </div>
                        <div className="lr-actions">
                          <button onClick={() => startEditingDeck(name)}>Editar</button>
                          <button onClick={() => handleDeleteDeck(name)}>Quitar</button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* VISTA: TARJETAS (Agregar arriba, listado abajo) */}
      {activeView === 'list' && (
        <>
          <div className="addbar">
            <h2>Agregar tarjeta</h2>
            {existingDeckNames.length === 0 ? (
              <div className="emptylist">
                Todavía no hay mazos. Creá uno primero en la pestaña "Mazos".
              </div>
            ) : (
              <>
                <select
                  value={deckInput}
                  onChange={(e) => setDeckInput(e.target.value)}
                  disabled={isAddingCard}
                >
                  <option value="" disabled>Elegí un mazo...</option>
                  {existingDeckNames.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
                <textarea
                  placeholder="Frente"
                  rows="2"
                  value={frontText}
                  onChange={(e) => setFrontText(e.target.value)}
                  disabled={isAddingCard}
                />
                {supabase && (
                  <>
                    <label className={`filePicker ${isAddingCard ? 'disabled' : ''}`}>
                      <span className="filePicker-icon">🖼️</span>
                      <span>{frontImageFile ? frontImageFile.name : 'Imagen de frente (opcional)...'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isAddingCard}
                        onChange={(e) => {
                          const file = e.target.files[0] || null;
                          setFrontImageFile(file);
                          setFrontImagePreview(file ? URL.createObjectURL(file) : '');
                        }}
                      />
                    </label>
                    {frontImagePreview && (
                      <div className="imgPreviewWrap">
                        <img src={frontImagePreview} alt="Vista previa del frente" />
                        <button
                          type="button"
                          className="linklike"
                          disabled={isAddingCard}
                          onClick={() => { setFrontImageFile(null); setFrontImagePreview(''); }}
                        >
                          ✕ Quitar imagen
                        </button>
                      </div>
                    )}
                  </>
                )}
                <textarea
                  placeholder="Dorso"
                  rows="2"
                  value={backText}
                  onChange={(e) => setBackText(e.target.value)}
                  disabled={isAddingCard}
                />
                {supabase ? (
                  <>
                    <label className={`filePicker ${isAddingCard ? 'disabled' : ''}`}>
                      <span className="filePicker-icon">🖼️</span>
                      <span>{backImageFile ? backImageFile.name : 'Imagen de dorso (opcional)...'}</span>
                      <input
                        type="file"
                        accept="image/*"
                        disabled={isAddingCard}
                        onChange={(e) => {
                          const file = e.target.files[0] || null;
                          setBackImageFile(file);
                          setBackImagePreview(file ? URL.createObjectURL(file) : '');
                        }}
                      />
                    </label>
                    {backImagePreview && (
                      <div className="imgPreviewWrap">
                        <img src={backImagePreview} alt="Vista previa del dorso" />
                        <button
                          type="button"
                          className="linklike"
                          disabled={isAddingCard}
                          onClick={() => { setBackImageFile(null); setBackImagePreview(''); }}
                        >
                          ✕ Quitar imagen
                        </button>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="emptylist" style={{ padding: '8px 0 16px' }}>
                    Subir imágenes requiere conexión a Supabase.
                  </div>
                )}
                <button onClick={handleAddCard} disabled={isAddingCard}>
                  {isAddingCard ? 'Subiendo…' : 'Agregar tarjeta'}
                </button>
              </>
            )}
          </div>

          <div className="addbar">
            <h2>Todas las tarjetas</h2>
            {cards.length > 0 && (
              <div className="togglebar">
                <button
                  className={`togglebtn ${listDeckFilter === 'Todos' ? 'active' : ''}`}
                  onClick={() => setListDeckFilter('Todos')}
                >
                  Todos
                </button>
                {existingDeckNames.map((d) => (
                  <button
                    key={d}
                    className={`togglebtn ${listDeckFilter === d ? 'active' : ''}`}
                    onClick={() => setListDeckFilter(d)}
                  >
                    {d}
                  </button>
                ))}
              </div>
            )}
            {cards.length > 0 && (
              <input
                type="text"
                placeholder="Buscar en frente o dorso..."
                value={listSearchQuery}
                onChange={(e) => setListSearchQuery(e.target.value)}
              />
            )}
            <div id="listContainer">
              {cards.length === 0 ? (
                <div className="emptylist">No hay tarjetas todavía.</div>
              ) : listFilteredCards.length === 0 ? (
                <div className="emptylist">
                  {listSearchQuery ? 'No hay tarjetas que coincidan con la búsqueda.' : 'No hay tarjetas en este mazo.'}
                </div>
              ) : (
                listFilteredCards
                  .map((card) => (
                  <div key={card.id} className={`listrow ${editingId === card.id ? 'editing' : ''}`}>
                    {editingId === card.id ? (
                      <>
                        <select
                          value={editDeck}
                          onChange={(e) => setEditDeck(e.target.value)}
                          disabled={isSavingEdit}
                        >
                          <option value="" disabled>Elegí un mazo...</option>
                          {existingDeckNames.map((d) => (
                            <option key={d} value={d}>{d}</option>
                          ))}
                        </select>
                        <textarea
                          rows="2"
                          value={editFront}
                          onChange={(e) => setEditFront(e.target.value)}
                          placeholder="Frente"
                          disabled={isSavingEdit}
                        />
                        {supabase && (
                          <>
                            <label className={`filePicker ${isSavingEdit ? 'disabled' : ''}`}>
                              <span className="filePicker-icon">🖼️</span>
                              <span>{editFrontImageFile ? editFrontImageFile.name : 'Imagen de frente (opcional)...'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isSavingEdit}
                                onChange={(e) => {
                                  const file = e.target.files[0] || null;
                                  setEditFrontImageFile(file);
                                  setEditFrontRemoveImage(false);
                                  setEditFrontImagePreview(file ? URL.createObjectURL(file) : (editFrontRemoveImage ? '' : card.image_url || ''));
                                }}
                              />
                            </label>
                            {editFrontImagePreview && !editFrontRemoveImage && (
                              <div className="imgPreviewWrap">
                                <img src={editFrontImagePreview} alt="Vista previa del frente" />
                                <button
                                  type="button"
                                  className="linklike"
                                  disabled={isSavingEdit}
                                  onClick={() => { setEditFrontImageFile(null); setEditFrontImagePreview(''); setEditFrontRemoveImage(true); }}
                                >
                                  ✕ Quitar imagen
                                </button>
                              </div>
                            )}
                          </>
                        )}
                        <textarea
                          rows="2"
                          value={editBack}
                          onChange={(e) => setEditBack(e.target.value)}
                          placeholder="Dorso"
                          disabled={isSavingEdit}
                        />
                        {supabase && (
                          <>
                            <label className={`filePicker ${isSavingEdit ? 'disabled' : ''}`}>
                              <span className="filePicker-icon">🖼️</span>
                              <span>{editBackImageFile ? editBackImageFile.name : 'Imagen de dorso (opcional)...'}</span>
                              <input
                                type="file"
                                accept="image/*"
                                disabled={isSavingEdit}
                                onChange={(e) => {
                                  const file = e.target.files[0] || null;
                                  setEditBackImageFile(file);
                                  setEditBackRemoveImage(false);
                                  setEditBackImagePreview(file ? URL.createObjectURL(file) : (editBackRemoveImage ? '' : card.back_image_url || ''));
                                }}
                              />
                            </label>
                            {editBackImagePreview && !editBackRemoveImage && (
                              <div className="imgPreviewWrap">
                                <img src={editBackImagePreview} alt="Vista previa del dorso" />
                                <button
                                  type="button"
                                  className="linklike"
                                  disabled={isSavingEdit}
                                  onClick={() => { setEditBackImageFile(null); setEditBackImagePreview(''); setEditBackRemoveImage(true); }}
                                >
                                  ✕ Quitar imagen
                                </button>
                              </div>
                            )}
                          </>
                        )}
                        <div className="lr-actions">
                          <button className="saveB" onClick={() => handleSaveEdit(card.id)} disabled={isSavingEdit}>
                            {isSavingEdit ? 'Subiendo…' : 'Guardar'}
                          </button>
                          <button className="cancelB" onClick={() => setEditingId(null)} disabled={isSavingEdit}>Cancelar</button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="listrow-content">
                          <div className="lr-deck">
                            <span className="lr-deck-badge">{card.deck}</span>
                            <span className="lr-author">por {displayName(card.user_name) || 'Desconocido'}</span>
                          </div>
                          <div className="lr-front">{card.front}</div>
                        </div>
                        <div className="lr-actions">
                          <button onClick={() => startEditing(card)}>Editar</button>
                          <button onClick={() => handleDeleteCard(card.id)}>Borrar</button>
                        </div>
                      </>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}
      {/* VISTA: GRÁFICOS */}
      {activeView === 'charts' && (
        <div className="addbar">
          <div className="togglebar">
            <button
              className={`togglebtn ${chartUser === 'all' ? 'active' : ''}`}
              onClick={() => setChartUser('all')}
            >
              Todos
            </button>
            {VALID_USERS.map((u) => (
              <button
                key={u}
                className={`togglebtn ${chartUser === u ? 'active' : ''}`}
                onClick={() => setChartUser(u)}
              >
                {displayName(u)}
              </button>
            ))}
          </div>

          <h2>Progreso total</h2>
          <ProgressBar title="Todos los mazos" stats={progressStats.overall} />

          <h2 style={{ marginTop: '32px' }}>Progreso por mazo</h2>
          {progressStats.byDeck.length === 0 ? (
            <div className="emptylist">No hay mazos todavía.</div>
          ) : (
            progressStats.byDeck.map((d) => (
              <ProgressBar key={d.deck} title={d.deck} stats={d} />
            ))
          )}
        </div>
      )}
      {/* VISTA: APUNTES (resúmenes por clase, traídos del repo público de la materia) */}
      {activeView === 'notes' && (
        <>
          <div className="addbar">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: notesList.length > 0 ? '16px' : 0 }}>
              <h2 style={{ margin: 0 }}>Apuntes</h2>
              <button
                type="button"
                className="linklike"
                onClick={loadNotesList}
                disabled={notesLoading}
              >
                {notesLoading ? 'Actualizando…' : '↻ Actualizar'}
              </button>
            </div>

            {notesError && notesList.length === 0 ? (
              <div className="emptylist">{notesError}</div>
            ) : notesList.length === 0 ? (
              <div className="emptylist">{notesLoading ? 'Cargando lista de clases…' : 'No hay apuntes cargados todavía.'}</div>
            ) : (
              <div className="togglebar togglebar-stacked">
                {notesList.map((note) => (
                  <button
                    key={note.name}
                    className={`togglebtn notebtn ${selectedNote === note.name ? 'active' : ''}`}
                    onClick={() => { setSelectedNote(note.name); loadNoteContent(note.name); }}
                  >
                    {note.title}
                  </button>
                ))}
              </div>
            )}
          </div>

          {notesList.length > 0 && (
            <div className="addbar">
              {!selectedNote ? (
                <div className="emptylist">Elegí una clase para ver el resumen.</div>
              ) : !notesContent[selectedNote] ? (
                <div className="emptylist">{notesError || 'Cargando apunte…'}</div>
              ) : (
                <div className="notecontent">
                  <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
                    <button
                      type="button"
                      className="linklike"
                      onClick={() => loadNoteContent(selectedNote, true)}
                    >
                      ↻ Recargar apunte
                    </button>
                  </div>
                  <ReactMarkdown
                    remarkPlugins={[remarkGfm]}
                    components={{ img: ({ src, alt }) => <NoteImage src={src} alt={alt} /> }}
                  >
                    {notesContent[selectedNote]}
                  </ReactMarkdown>
                </div>
              )}
            </div>
          )}
        </>
      )}
      {/* VISTA: USUARIO */}
      {activeView === 'user' && (
        <div className="addbar">
          <h2>Información de Usuario</h2>
          <div style={{ margin: '24px 0', textAlign: 'center' }}>
            <p style={{ fontSize: '16px' }}>
              Conectado como: <strong style={{ color: 'var(--accent)' }}>{displayName(userName)}</strong>
            </p>
            <p style={{ fontSize: '12px', color: 'var(--dim)', marginTop: '8px' }}>
              Tus tarjetas están sincronizadas con la base de datos de Supabase bajo este nombre.
            </p>
          </div>
          <button 
            onClick={handleChangeUser} 
            style={{
              background: 'linear-gradient(90deg, var(--bad), var(--mid))',
              color: 'var(--bg1)',
              fontWeight: 'bold',
              width: '100%',
              padding: '14px',
              border: 'none',
              borderRadius: '12px',
              cursor: 'pointer'
            }}
          >
            Cambiar de Usuario
          </button>
        </div>
      )}
    </div>
  );
}
