import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';

const CARDS_KEY = 'anki_cards_v1';
const NAME_KEY = 'anki_username_v1';

const uid = () => Math.random().toString(36).slice(2, 9);

const seed = (user) => [
  { id: uid(), user_name: user, deck: 'General', front: '¿Capital de Francia?', back: 'París', due: 0, interval: 0 },
  { id: uid(), user_name: user, deck: 'General', front: '2 + 2', back: '4', due: 0, interval: 0 },
];

export default function App() {
  // --- Estados principales ---
  const [userName, setUserName] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [cards, setCards] = useState([]);
  const [currentDeck, setCurrentDeck] = useState(() => localStorage.getItem('anki_current_deck') || 'Todos');
  const [activeView, setActiveView] = useState(() => localStorage.getItem('anki_active_view') || 'study'); // 'study' | 'add' | 'list'

  useEffect(() => {
    localStorage.setItem('anki_current_deck', currentDeck);
  }, [currentDeck]);

  useEffect(() => {
    localStorage.setItem('anki_active_view', activeView);
  }, [activeView]);
  const [flipped, setFlipped] = useState(false);
  const [idx, setIdx] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [globalDecks, setGlobalDecks] = useState([]);

  // --- Estados de formulario (Agregar Tarjeta) ---
  const [addDeckSelect, setAddDeckSelect] = useState('');
  const [newDeckName, setNewDeckName] = useState('');
  const [frontText, setFrontText] = useState('');
  const [backText, setBackText] = useState('');

  // --- Estados de edición en la lista ---
  const [editingId, setEditingId] = useState(null);
  const [editDeck, setEditDeck] = useState('');
  const [editNewDeck, setEditNewDeck] = useState('');
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');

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

  // --- Sincronizar operaciones encoladas cuando falló la conexión ---
  const syncPendingOperations = async () => {
    if (!supabase || !navigator.onLine) return;

    const pendingRaw = localStorage.getItem('anki_pending_syncs_v1');
    if (!pendingRaw) return;

    let pending = [];
    try {
      pending = JSON.parse(pendingRaw);
    } catch (e) {
      return;
    }

    if (pending.length === 0) return;

    console.log('Sincronizando operaciones pendientes con Supabase:', pending);
    const remaining = [];

    for (const op of pending) {
      try {
        if (op.type === 'upsert') {
          const { error } = await supabase.from('cards').upsert(op.card);
          if (error) throw error;
        } else if (op.type === 'delete') {
          const { error } = await supabase.from('cards').delete().eq('id', op.id);
          if (error) throw error;
        }
      } catch (e) {
        console.error('Fallo al sincronizar operación pendiente, re-encolando:', e);
        remaining.push(op);
      }
    }

    localStorage.setItem('anki_pending_syncs_v1', JSON.stringify(remaining));
  };

  // --- Carga de datos inicial (Usuario y Tarjetas) ---
  useEffect(() => {
    const initData = async () => {
      const savedName = localStorage.getItem(NAME_KEY);
      let activeUser = '';
      if (savedName) {
        setUserName(savedName);
        activeUser = savedName;
      }
      
      if (activeUser) {
        await loadCards(activeUser);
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
        await syncPendingOperations();
      }

      try {
        // Cargar mazos globales (para que aparezcan en los dropdowns)
        const { data: globalData } = await supabase.from('cards').select('deck');
        if (globalData) {
          setGlobalDecks([...new Set(globalData.map(c => c.deck))]);
        }

        const { data, error } = await supabase
          .from('cards')
          .select('*')
          .eq('user_name', user);
        
        if (error) throw error;

        if (data && data.length > 0) {
          const normalized = data.map(c => ({ ...c, due: Number(c.due) }));
          setCards(normalized);
          
          // Actualizar caché local
          const localSaved = localStorage.getItem(CARDS_KEY);
          let localParsed = localSaved ? JSON.parse(localSaved) : [];
          // Filtrar otras tarjetas de otros usuarios y agregar estas
          const otherUsersCards = localParsed.filter(c => c.user_name !== user);
          localStorage.setItem(CARDS_KEY, JSON.stringify([...otherUsersCards, ...normalized]));
        } else {
          // Inicializar con semillas si el usuario no tiene nada en la nube
          const seedCards = seed(user);
          setCards(seedCards);
          await supabase.from('cards').insert(seedCards);
          
          const localSaved = localStorage.getItem(CARDS_KEY);
          let localParsed = localSaved ? JSON.parse(localSaved) : [];
          const otherUsersCards = localParsed.filter(c => c.user_name !== user);
          localStorage.setItem(CARDS_KEY, JSON.stringify([...otherUsersCards, ...seedCards]));
        }
      } catch (e) {
        console.error('Error cargando de Supabase, usando LocalStorage de respaldo:', e);
        loadLocalCards(user);
      } finally {
        setIsLoaded(true);
      }
    } else {
      loadLocalCards(user);
      setIsLoaded(true);
    }
  };

  const loadLocalCards = (user) => {
    const saved = localStorage.getItem(CARDS_KEY);
    let parsed = [];
    try {
      parsed = saved ? JSON.parse(saved) : seed(user);
    } catch (e) {
      parsed = seed(user);
    }
    const userCards = parsed.filter(c => c.user_name === user);
    if (!userCards.length) {
      const seedCards = seed(user);
      setCards(seedCards);
      localStorage.setItem(CARDS_KEY, JSON.stringify([...parsed, ...seedCards]));
    } else {
      setCards(userCards);
    }
  };

  // --- Guardar tarjeta individual (Inserción/Actualización tolerante a fallos) ---
  const syncSaveCard = async (card) => {
    // 1. Guardar de inmediato en LocalStorage
    const saved = localStorage.getItem(CARDS_KEY);
    let parsed = saved ? JSON.parse(saved) : [];
    const index = parsed.findIndex(c => c.id === card.id);
    if (index >= 0) {
      parsed[index] = card;
    } else {
      parsed.push(card);
    }
    localStorage.setItem(CARDS_KEY, JSON.stringify(parsed));

    // 2. Intentar escribir en Supabase
    let syncSuccess = false;
    if (supabase && navigator.onLine) {
      try {
        const { error } = await supabase.from('cards').upsert(card);
        if (!error) {
          syncSuccess = true;
        }
      } catch (e) {
        console.error('Error al guardar en Supabase:', e);
      }
    }

    // 3. Si falló o estamos offline, agregar a la cola de pendientes
    if (!syncSuccess) {
      const pendingRaw = localStorage.getItem('anki_pending_syncs_v1');
      let pending = pendingRaw ? JSON.parse(pendingRaw) : [];
      // Actualizar si ya estaba encolado
      const pIdx = pending.findIndex(p => p.card && p.card.id === card.id);
      if (pIdx >= 0) {
        pending[pIdx] = { type: 'upsert', card };
      } else {
        pending.push({ type: 'upsert', card });
      }
      localStorage.setItem('anki_pending_syncs_v1', JSON.stringify(pending));
    }
  };

  // --- Borrar tarjeta individual (Borrado tolerante a fallos) ---
  const syncDeleteCard = async (id) => {
    // 1. Borrar de inmediato en LocalStorage
    const saved = localStorage.getItem(CARDS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved).filter(c => c.id !== id);
      localStorage.setItem(CARDS_KEY, JSON.stringify(parsed));
    }

    // 2. Intentar borrar en Supabase
    let syncSuccess = false;
    if (supabase && navigator.onLine) {
      try {
        const { error } = await supabase.from('cards').delete().eq('id', id);
        if (!error) {
          syncSuccess = true;
        }
      } catch (e) {
        console.error('Error al borrar en Supabase:', e);
      }
    }

    // 3. Si falló o estamos offline, encolar eliminación pendiente
    if (!syncSuccess) {
      const pendingRaw = localStorage.getItem('anki_pending_syncs_v1');
      let pending = pendingRaw ? JSON.parse(pendingRaw) : [];
      // Limpiar upserts pendientes de este id para evitar colisiones e inyectar el borrado
      const cleanPending = pending.filter(p => !(p.card && p.card.id === id));
      cleanPending.push({ type: 'delete', id });
      localStorage.setItem('anki_pending_syncs_v1', JSON.stringify(cleanPending));
    }
  };

  // --- Registro de nombre ---
  const handleStart = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    setUserName(trimmed);
    localStorage.setItem(NAME_KEY, trimmed);
    await loadCards(trimmed);
  };

  // --- Cambiar de Usuario ---
  const handleChangeUser = () => {
    localStorage.removeItem(NAME_KEY);
    localStorage.removeItem('anki_active_view');
    localStorage.removeItem('anki_current_deck');
    setUserName('');
    setNameInput('');
    setCards([]);
    setCurrentDeck('Todos');
    setIdx(0);
    setFlipped(false);
    setActiveView('study');
  };

  // --- Obtener mazos disponibles (globales + locales) ---
  const decksList = useMemo(() => {
    const localDecks = cards.map((c) => c.deck);
    return ['Todos', ...new Set([...globalDecks, ...localDecks])];
  }, [cards, globalDecks]);

  // --- Cola de repaso (Cards vencidas o due <= now) ---
  const queue = useMemo(() => {
    const now = Date.now();
    return cards
      .filter((c) => currentDeck === 'Todos' || c.deck === currentDeck)
      .filter((c) => c.due <= now)
      .sort((a, b) => a.due - b.due);
  }, [cards, currentDeck]);

  // Asegurar que el índice no quede fuera de rango
  useEffect(() => {
    if (idx >= queue.length && queue.length > 0) {
      setIdx(0);
    }
  }, [queue, idx]);

  // --- Reiniciar mazo activo ---
  const handleRestartDeck = async () => {
    const updated = cards.map((c) => {
      if (currentDeck === 'Todos' || c.deck === currentDeck) {
        const updatedCard = { ...c, due: 0, interval: 0 };
        syncSaveCard(updatedCard);
        return updatedCard;
      }
      return c;
    });
    setCards(updated);
    setIdx(0);
    setFlipped(false);
  };

  // --- Calificar tarjeta (De nuevo / Difícil / Fácil) ---
  const handleRate = async (rating) => {
    const currentCard = queue[idx];
    if (!currentCard) return;

    const now = Date.now();
    const day = 86400000;
    let newInterval = 0;
    let newDue = 0;

    if (rating === 0) {
      newInterval = 0;
      newDue = now + 5 * 60000; // Repetir en 5 minutos
    } else if (rating === 1) {
      newInterval = 1;
      newDue = now + day; // 1 día
    } else {
      newInterval = Math.max(1, (currentCard.interval * 2) || 3);
      newDue = now + newInterval * day;
    }

    const updatedCard = { ...currentCard, interval: newInterval, due: newDue };
    
    // Actualizar estado en memoria
    const updatedCards = cards.map((c) => (c.id === currentCard.id ? updatedCard : c));
    setCards(updatedCards);
    
    // Guardar en Supabase / LocalStorage
    await syncSaveCard(updatedCard);
    
    setFlipped(false);
    
    // Si la cola va a achicarse, el índice se ajustará solo.
    if (idx + 1 >= queue.length - 1) {
      setIdx(0);
    }
  };

  // --- Agregar Tarjeta ---
  const handleAddCard = async () => {
    const front = frontText.trim();
    const back = backText.trim();
    const deck = (newDeckName.trim() || addDeckSelect || 'General');

    if (!front || !back) return;

    const newCard = {
      id: uid(),
      user_name: userName,
      deck,
      front,
      back,
      due: 0,
      interval: 0
    };

    setCards([...cards, newCard]);
    await syncSaveCard(newCard);

    // Resetear formulario
    setFrontText('');
    setBackText('');
    setNewDeckName('');
    setAddDeckSelect('');
    
    // Ir a la pestaña de estudio
    setActiveView('study');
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
    setEditNewDeck('');
    setEditFront(card.front);
    setEditBack(card.back);
  };

  // --- Guardar Edición ---
  const handleSaveEdit = async (id) => {
    const targetCard = cards.find(c => c.id === id);
    if (!targetCard) return;

    const deck = editNewDeck.trim() || editDeck || 'General';

    const updatedCard = {
      ...targetCard,
      deck: deck,
      front: editFront.trim(),
      back: editBack.trim()
    };

    setCards(cards.map((c) => (c.id === id ? updatedCard : c)));
    await syncSaveCard(updatedCard);
    setEditingId(null);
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
        <h1>Repasos</h1>
        <p>¿Cómo te llamás?</p>
        <input
          id="nameInput"
          placeholder="Tu nombre"
          maxLength={30}
          value={nameInput}
          onChange={(e) => setNameInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleStart()}
        />
        <button id="nameBtn" onClick={handleStart}>Empezar</button>
      </div>
    );
  }

  // --- Componente principal ---
  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      
      {/* Navegación */}
      <div className="navbar">
        <button
          className={`navbtn ${activeView === 'study' ? 'active' : ''}`}
          onClick={() => { setActiveView('study'); setFlipped(false); }}
        >
          Estudiar
        </button>
        <button
          className={`navbtn ${activeView === 'add' ? 'active' : ''}`}
          onClick={() => setActiveView('add')}
        >
          Agregar
        </button>
        <button
          className={`navbtn ${activeView === 'list' ? 'active' : ''}`}
          onClick={() => setActiveView('list')}
        >
          Ver todas
        </button>
        <button
          className={`navbtn ${activeView === 'user' ? 'active' : ''}`}
          onClick={() => setActiveView('user')}
        >
          Usuario
        </button>
      </div>

      <div className="greet">Hola, {userName}</div>
      <h1>Repasos</h1>
      <div className="sub">tarjetas con repaso espaciado</div>

      {/* Selector de Mazos (solo se muestra en Estudiar) */}
      {activeView === 'study' && (
        <div className="deckbar">
          {decksList.map((d) => (
            <button
              key={d}
              className={`deckbtn ${d === currentDeck ? 'active' : ''}`}
              onClick={() => { setCurrentDeck(d); setIdx(0); setFlipped(false); }}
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
            <div className="counter">
              {queue.length > 0 ? `${idx + 1} / ${queue.length}` : ''}
            </div>
          </div>

          <div className={`cardwrap ${flipped ? 'flipped' : ''}`} onClick={() => !flipped && setFlipped(true)}>
            {queue.length === 0 ? (
              <div className="card front">
                <div className="empty">
                  <span className="big">🎉</span>
                  No hay tarjetas pendientes en este mazo
                </div>
              </div>
            ) : (
              <>
                <div className="card front">
                  <span className="tag">{queue[idx]?.deck}</span>
                  <span>{queue[idx]?.front}</span>
                </div>
                <div className="card back">
                  <span className="tag">{queue[idx]?.deck}</span>
                  <span>{queue[idx]?.back}</span>
                </div>
              </>
            )}
          </div>

          {queue.length > 0 && (
            <>
              {!flipped ? (
                <button className="answerbtn" onClick={() => setFlipped(true)}>
                  Mostrar respuesta
                </button>
              ) : (
                <div className="controls">
                  <button className="b-bad" onClick={() => handleRate(0)}>De nuevo</button>
                  <button className="b-mid" onClick={() => handleRate(1)}>Difícil</button>
                  <button className="b-good" onClick={() => handleRate(2)}>Fácil</button>
                </div>
              )}
            </>
          )}

          <div className="hint">
            de nuevo: repite pronto · difícil: en 1 día · fácil: espacia más
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', marginTop: '24px' }}>
            <button className="restart" onClick={handleRestartDeck}>
              ↺ reiniciar mazo
            </button>
          </div>
        </div>
      )}

      {/* VISTA: AGREGAR TARJETA */}
      {activeView === 'add' && (
        <div className="addbar">
          <h2>Agregar tarjeta</h2>
          <select
            value={addDeckSelect}
            onChange={(e) => setAddDeckSelect(e.target.value)}
          >
            <option value="">— elegí mazo —</option>
            {[...new Set(cards.map((c) => c.deck))].map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <input
            placeholder="…o mazo nuevo"
            value={newDeckName}
            onChange={(e) => setNewDeckName(e.target.value)}
          />
          <textarea
            placeholder="Frente"
            rows="2"
            value={frontText}
            onChange={(e) => setFrontText(e.target.value)}
          />
          <textarea
            placeholder="Dorso"
            rows="2"
            value={backText}
            onChange={(e) => setBackText(e.target.value)}
          />
          <button onClick={handleAddCard}>Agregar tarjeta</button>
        </div>
      )}

      {/* VISTA: LISTA DE TARJETAS */}
      {activeView === 'list' && (
        <div className="addbar">
          <h2>Todas las tarjetas</h2>
          <div id="listContainer">
            {cards.length === 0 ? (
              <div className="emptylist">No hay tarjetas todavía.</div>
            ) : (
              cards.map((card) => (
                <div key={card.id} className={`listrow ${editingId === card.id ? 'editing' : ''}`}>
                  {editingId === card.id ? (
                    <>
                      <select
                        value={editDeck}
                        onChange={(e) => setEditDeck(e.target.value)}
                      >
                        <option value="">— seleccioná mazo —</option>
                        {[...new Set(cards.map((c) => c.deck))].map((d) => (
                          <option key={d} value={d}>{d}</option>
                        ))}
                      </select>
                      <input
                        value={editNewDeck}
                        onChange={(e) => setEditNewDeck(e.target.value)}
                        placeholder="…o mazo nuevo"
                      />
                      <textarea
                        rows="2"
                        value={editFront}
                        onChange={(e) => setEditFront(e.target.value)}
                        placeholder="Frente"
                      />
                      <textarea
                        rows="2"
                        value={editBack}
                        onChange={(e) => setEditBack(e.target.value)}
                        placeholder="Dorso"
                      />
                      <div className="lr-actions">
                        <button className="saveB" onClick={() => handleSaveEdit(card.id)}>Guardar</button>
                        <button className="cancelB" onClick={() => setEditingId(null)}>Cancelar</button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="listrow-content">
                        <div className="lr-deck">{card.deck}</div>
                        {card.due <= Date.now() ? (
                          <span className="badge due">Pendiente</span>
                        ) : (
                          <span className="badge scheduled">Repasada</span>
                        )}
                        <div className="lr-front">{card.front}</div>
                        <div className="lr-back">{card.back}</div>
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
      )}
      {/* VISTA: USUARIO */}
      {activeView === 'user' && (
        <div className="addbar">
          <h2>Información de Usuario</h2>
          <div style={{ margin: '24px 0', textAlign: 'center' }}>
            <p style={{ fontSize: '16px' }}>
              Conectado como: <strong style={{ color: 'var(--accent)' }}>{userName}</strong>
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
