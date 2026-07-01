import React, { useState, useEffect, useMemo } from 'react';
import { getSupabaseClient, getSupabaseConfig } from './supabaseClient';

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
  const [currentDeck, setCurrentDeck] = useState('Todos');
  const [activeView, setActiveView] = useState('study'); // 'study' | 'add' | 'list' | 'settings'
  const [flipped, setFlipped] = useState(false);
  const [idx, setIdx] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

  // --- Estados de base de datos ---
  const [dbConfig, setDbConfig] = useState({ url: '', key: '', isConfigured: false });
  const [inputDbUrl, setInputDbUrl] = useState('');
  const [inputDbKey, setInputDbKey] = useState('');
  const [dbSyncing, setDbSyncing] = useState(false);

  // --- Estados de formulario (Agregar Tarjeta) ---
  const [addDeckSelect, setAddDeckSelect] = useState('');
  const [newDeckName, setNewDeckName] = useState('');
  const [frontText, setFrontText] = useState('');
  const [backText, setBackText] = useState('');

  // --- Estados de edición en la lista ---
  const [editingId, setEditingId] = useState(null);
  const [editDeck, setEditDeck] = useState('');
  const [editFront, setEditFront] = useState('');
  const [editBack, setEditBack] = useState('');

  // --- Cargar configuración de base de datos inicial ---
  useEffect(() => {
    const config = getSupabaseConfig();
    setDbConfig(config);
    setInputDbUrl(config.url);
    setInputDbKey(config.key);
  }, []);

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
  }, [dbConfig]); // Se recarga si cambia la config de DB

  // --- Cargar tarjetas desde Supabase o LocalStorage ---
  const loadCards = async (user) => {
    setIsLoaded(false);
    const supabase = getSupabaseClient();

    if (supabase) {
      try {
        setDbSyncing(true);
        const { data, error } = await supabase
          .from('cards')
          .select('*')
          .eq('user_name', user);
        
        if (error) throw error;

        if (data && data.length > 0) {
          // Normalizar formato de due (convertir de string timestamp o número)
          const normalized = data.map(c => ({ ...c, due: Number(c.due) }));
          setCards(normalized);
        } else {
          // Si es un usuario nuevo en Supabase, inicializar con semillas y subirlas
          const seedCards = seed(user);
          setCards(seedCards);
          await supabase.from('cards').insert(seedCards);
        }
      } catch (e) {
        console.error('Error cargando de Supabase, usando LocalStorage:', e);
        loadLocalCards(user);
      } finally {
        setDbSyncing(false);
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
    // Filtrar tarjetas del usuario local
    const userCards = parsed.filter(c => c.user_name === user);
    if (!userCards.length) {
      const seedCards = seed(user);
      setCards(seedCards);
      localStorage.setItem(CARDS_KEY, JSON.stringify([...parsed, ...seedCards]));
    } else {
      setCards(userCards);
    }
  };

  // --- Guardar tarjeta individual (Inserción/Actualización) ---
  const syncSaveCard = async (card) => {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase.from('cards').upsert(card);
        if (error) throw error;
      } catch (e) {
        console.error('Error sincronizando upsert en Supabase:', e);
      }
    }
    
    // Guardar también en localStorage para consistencia offline
    const saved = localStorage.getItem(CARDS_KEY);
    let parsed = saved ? JSON.parse(saved) : [];
    const index = parsed.findIndex(c => c.id === card.id);
    if (index >= 0) {
      parsed[index] = card;
    } else {
      parsed.push(card);
    }
    localStorage.setItem(CARDS_KEY, JSON.stringify(parsed));
  };

  // --- Borrar tarjeta individual ---
  const syncDeleteCard = async (id) => {
    const supabase = getSupabaseClient();
    if (supabase) {
      try {
        const { error } = await supabase.from('cards').delete().eq('id', id);
        if (error) throw error;
      } catch (e) {
        console.error('Error eliminando de Supabase:', e);
      }
    }
    
    const saved = localStorage.getItem(CARDS_KEY);
    if (saved) {
      const parsed = JSON.parse(saved).filter(c => c.id !== id);
      localStorage.setItem(CARDS_KEY, JSON.stringify(parsed));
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

  // --- Obtener mazos disponibles ---
  const decksList = useMemo(() => {
    return ['Todos', ...new Set(cards.map((c) => c.deck))];
  }, [cards]);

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
    setEditFront(card.front);
    setEditBack(card.back);
  };

  // --- Guardar Edición ---
  const handleSaveEdit = async (id) => {
    const targetCard = cards.find(c => c.id === id);
    if (!targetCard) return;

    const updatedCard = {
      ...targetCard,
      deck: editDeck.trim() || 'General',
      front: editFront.trim(),
      back: editBack.trim()
    };

    setCards(cards.map((c) => (c.id === id ? updatedCard : c)));
    await syncSaveCard(updatedCard);
    setEditingId(null);
  };

  // --- Guardar Credenciales de Supabase ---
  const handleSaveDbSettings = (e) => {
    e.preventDefault();
    const url = inputDbUrl.trim();
    const key = inputDbKey.trim();

    if (url && key) {
      localStorage.setItem('anki_supabase_url', url);
      localStorage.setItem('anki_supabase_key', key);
    } else {
      localStorage.removeItem('anki_supabase_url');
      localStorage.removeItem('anki_supabase_key');
    }

    // Forzar recreación del cliente y recarga de configuración
    const config = getSupabaseConfig();
    setDbConfig(config);
    getSupabaseClient(true);
    setActiveView('study');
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
      
      {/* Indicador de base de datos */}
      <div>
        {dbConfig.isConfigured ? (
          <span className="db-status db-connected">
            ☁️ Supabase Conectado {dbSyncing && '(Sincronizando...)'}
          </span>
        ) : (
          <span className="db-status db-local">
            💾 Modo Local (LocalStorage)
          </span>
        )}
        <button className="settings-btn" onClick={() => setActiveView('settings')}>
          ⚙️ Ajustes DB
        </button>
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

      {/* VISTA: CONFIGURACIÓN DE BASE DE DATOS */}
      {activeView === 'settings' && (
        <div className="addbar">
          <h2>Conectar con Supabase</h2>
          <p style={{ fontSize: '12px', color: 'var(--dim)', lineHeight: '1.4', marginBottom: '16px' }}>
            Ingresá tus credenciales para sincronizar tus tarjetas en la nube en tiempo real. 
            Si las dejás en blanco, la app volverá al modo local (LocalStorage).
          </p>
          <form onSubmit={handleSaveDbSettings}>
            <label style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--dim)', display: 'block', marginBottom: '6px' }}>
              Supabase Project URL
            </label>
            <input
              type="text"
              placeholder="https://xxxxxx.supabase.co"
              value={inputDbUrl}
              onChange={(e) => setInputDbUrl(e.target.value)}
            />
            <label style={{ fontSize: '11px', textTransform: 'uppercase', color: 'var(--dim)', display: 'block', marginBottom: '6px' }}>
              Supabase Anon Key
            </label>
            <input
              type="password"
              placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
              value={inputDbKey}
              onChange={(e) => setInputDbKey(e.target.value)}
            />
            <div style={{ display: 'flex', gap: '10px', marginTop: '8px' }}>
              <button type="submit" style={{ flex: 1 }}>Guardar Configuración</button>
              <button 
                type="button" 
                className="restart" 
                style={{ flex: '0 0 auto', padding: '12px 18px', borderRadius: '12px' }} 
                onClick={() => setActiveView('study')}
              >
                Volver
              </button>
            </div>
          </form>
        </div>
      )}

      {/* VISTA: ESTUDIAR */}
      {activeView === 'study' && (
        <div className="addbar stage">
          <div className="toprow">
            <div className="counter">
              {queue.length > 0 ? `${idx + 1} / ${queue.length}` : ''}
            </div>
            <button className="restart" onClick={handleRestartDeck}>
              ↺ empezar de nuevo
            </button>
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
                      <input
                        value={editDeck}
                        onChange={(e) => setEditDeck(e.target.value)}
                        placeholder="Mazo"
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
                      <div className="lr-deck">{card.deck}</div>
                      <div className="lr-front">{card.front}</div>
                      <div className="lr-back">{card.back}</div>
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
    </div>
  );
}
