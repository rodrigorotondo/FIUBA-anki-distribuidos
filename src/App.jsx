import React, { useState, useEffect, useMemo } from 'react';
import { supabase } from './supabaseClient';

const CARDS_KEY = 'anki_cards_v1';
const NAME_KEY = 'anki_username_v1';

const uid = () => Math.random().toString(36).slice(2, 9);

export default function App() {
  // --- Estados principales ---
  const [userName, setUserName] = useState('');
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

  // --- Estados de formulario (Agregar Tarjeta) ---
  const [deckInput, setDeckInput] = useState('');
  const [frontText, setFrontText] = useState('');
  const [backText, setBackText] = useState('');

  // --- Estados de edición en la lista ---
  const [editingId, setEditingId] = useState(null);
  const [editDeck, setEditDeck] = useState('');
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
  const syncPendingOperations = async (currentUser = userName) => {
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
          const { due, interval, again_count, hard_count, easy_count, ...cardData } = op.card;
          const progressData = {
            card_id: op.card.id,
            user_name: currentUser,
            due: op.card.due || 0,
            interval: op.card.interval || 0,
            again_count: op.card.again_count || 0,
            hard_count: op.card.hard_count || 0,
            easy_count: op.card.easy_count || 0
          };
          
          const { error: e1 } = await supabase.from('cards').upsert(cardData);
          if (e1) throw e1;
          
          const { error: e2 } = await supabase.from('user_progress').upsert(progressData, { onConflict: 'card_id,user_name' });
          if (e2) throw e2;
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
        // Asegurar que el usuario existe en la base de datos si viene de localStorage
        if (supabase && navigator.onLine) {
          try {
            await supabase.from('users').upsert({ username: savedName });
          } catch (e) {
            console.error('Error al registrar usuario desde localStorage en Supabase:', e);
          }
        }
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
        await syncPendingOperations(user);
      }

      try {
        // Obtenemos TODAS las tarjetas y el progreso del usuario
        const { data: cardsData, error: cardsError } = await supabase.from('cards').select('*');
        if (cardsError) throw cardsError;

        const { data: progressData, error: progressError } = await supabase
          .from('user_progress')
          .select('*')
          .eq('user_name', user);
        if (progressError) throw progressError;

        if (cardsData && cardsData.length > 0) {
          const progressMap = {};
          if (progressData) {
            progressData.forEach(p => {
              progressMap[p.card_id] = p;
            });
          }

           const normalized = cardsData.map(c => ({
            ...c,
            due: progressMap[c.id] ? Number(progressMap[c.id].due) : 0,
            interval: progressMap[c.id] ? Number(progressMap[c.id].interval) : 0,
            again_count: progressMap[c.id] ? Number(progressMap[c.id].again_count || 0) : 0,
            hard_count: progressMap[c.id] ? Number(progressMap[c.id].hard_count || 0) : 0,
            easy_count: progressMap[c.id] ? Number(progressMap[c.id].easy_count || 0) : 0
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
        const { due, interval, again_count, hard_count, easy_count, ...cardData } = card;
        const progressData = {
          card_id: card.id,
          user_name: userName,
          due: card.due || 0,
          interval: card.interval || 0,
          again_count: card.again_count || 0,
          hard_count: card.hard_count || 0,
          easy_count: card.easy_count || 0
        };

        const { error: e1 } = await supabase.from('cards').upsert(cardData);
        if (e1) throw e1;

        const { error: e2 } = await supabase.from('user_progress').upsert(progressData, { onConflict: 'card_id,user_name' });
        if (e2) throw e2;
        
        syncSuccess = true;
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
  const handleStart = async (selectedUser) => {
    if (!selectedUser) return;

    // Asegurar que el usuario existe en la tabla de Supabase si está disponible
    if (supabase && navigator.onLine) {
      try {
        await supabase.from('users').upsert({ username: selectedUser });
      } catch (e) {
        console.error('Error al registrar usuario en Supabase:', e);
      }
    }

    setUserName(selectedUser);
    localStorage.setItem(NAME_KEY, selectedUser);
    await loadCards(selectedUser);
  };


  // --- Cambiar de Usuario ---
  const handleChangeUser = () => {
    localStorage.removeItem(NAME_KEY);
    localStorage.removeItem('anki_active_view');
    localStorage.removeItem('anki_current_deck');
    setUserName('');
    setCards([]);
    setCurrentDeck('Todos');
    setIdx(0);
    setFlipped(false);
    setActiveView('study');
  };

  // --- Obtener mazos disponibles (ahora que todas las tarjetas son globales) ---
  const decksList = useMemo(() => {
    return ['Todos', ...new Set(cards.map((c) => c.deck))];
  }, [cards]);

  // --- Cola de repaso (Todas las tarjetas del mazo) ---
  const queue = useMemo(() => {
    return cards
      .filter((c) => currentDeck === 'Todos' || c.deck === currentDeck)
      .sort(() => Math.random() - 0.5); // Orden aleatorio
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
        const updatedCard = { ...c, due: 0, interval: 0, again_count: 0, hard_count: 0, easy_count: 0 };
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

    let again_count = currentCard.again_count || 0;
    let hard_count = currentCard.hard_count || 0;
    let easy_count = currentCard.easy_count || 0;

    if (rating === 0) {
      again_count += 1;
    } else if (rating === 1) {
      hard_count += 1;
    } else {
      easy_count += 1;
    }

    const updatedCard = { 
      ...currentCard, 
      again_count, 
      hard_count, 
      easy_count 
    };
    
    // Actualizar estado en memoria
    const updatedCards = cards.map((c) => (c.id === currentCard.id ? updatedCard : c));
    setCards(updatedCards);
    
    // Guardar en Supabase / LocalStorage
    await syncSaveCard(updatedCard);
    
    setFlipped(false);
    
    // Avanzar circularmente en la cola
    if (queue.length > 1) {
      setIdx((prevIdx) => (prevIdx + 1) % queue.length);
    } else {
      setIdx(0);
    }
  };

  // --- Agregar Tarjeta ---
  const handleAddCard = async () => {
    const front = frontText.trim();
    const back = backText.trim();
    const deck = deckInput.trim() || 'General';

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
    setDeckInput('');
    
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
    setEditFront(card.front);
    setEditBack(card.back);
  };

  // --- Guardar Edición ---
  const handleSaveEdit = async (id) => {
    const targetCard = cards.find(c => c.id === id);
    if (!targetCard) return;

    const deck = editDeck.trim() || 'General';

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
        <p>Seleccioná tu usuario para comenzar:</p>
        <div style={{ display: 'flex', gap: '16px', width: '100%', marginTop: '12px' }}>
          <button style={{ flex: 1 }} onClick={() => handleStart('tania')}>Tania</button>
          <button style={{ flex: 1 }} onClick={() => handleStart('santiago')}>Santiago</button>
        </div>
        
        <div style={{ display: 'flex', justifyContent: 'center', marginTop: '60px' }}>
          <button 
            onClick={() => { localStorage.clear(); window.location.reload(); }} 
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
                  <button className="b-bad" onClick={() => handleRate(0)}>De nuevo ({queue[idx]?.again_count || 0})</button>
                  <button className="b-mid" onClick={() => handleRate(1)}>Difícil ({queue[idx]?.hard_count || 0})</button>
                  <button className="b-good" onClick={() => handleRate(2)}>Fácil ({queue[idx]?.easy_count || 0})</button>
                </div>
              )}
            </>
          )}

          <div className="hint">
            conteo de repasos por tarjeta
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
          <input
            list="add-decks"
            placeholder="Elegí o escribí un mazo..."
            value={deckInput}
            onChange={(e) => setDeckInput(e.target.value)}
          />
          <datalist id="add-decks">
            {[...new Set(cards.map((c) => c.deck))].map((d) => (
              <option key={d} value={d} />
            ))}
          </datalist>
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
                      <input
                        list="edit-decks"
                        value={editDeck}
                        onChange={(e) => setEditDeck(e.target.value)}
                        placeholder="Elegí o escribí un mazo..."
                      />
                      <datalist id="edit-decks">
                        {[...new Set(cards.map((c) => c.deck))].map((d) => (
                          <option key={d} value={d} />
                        ))}
                      </datalist>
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
                        <div className="lr-deck">
                          {card.deck} <span style={{fontSize: '0.8rem', color: '#888', fontWeight: 'normal'}}>por {card.user_name || 'Desconocido'}</span>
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
