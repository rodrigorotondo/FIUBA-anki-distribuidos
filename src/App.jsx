import React, { useState, useEffect, useMemo } from 'react';

const CARDS_KEY = 'anki_cards_v1';
const NAME_KEY = 'anki_username_v1';

const uid = () => Math.random().toString(36).slice(2, 9);

const seed = () => [
  { id: uid(), deck: 'General', front: '¿Capital de Francia?', back: 'París', due: 0, interval: 0 },
  { id: uid(), deck: 'General', front: '2 + 2', back: '4', due: 0, interval: 0 },
];

export default function App() {
  // --- Estados principales ---
  const [userName, setUserName] = useState('');
  const [nameInput, setNameInput] = useState('');
  const [cards, setCards] = useState([]);
  const [currentDeck, setCurrentDeck] = useState('Todos');
  const [activeView, setActiveView] = useState('study'); // 'study' | 'add' | 'list'
  const [flipped, setFlipped] = useState(false);
  const [idx, setIdx] = useState(0);
  const [isLoaded, setIsLoaded] = useState(false);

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

  // --- Abstracción de Storage compatible ---
  const getStorage = async (key) => {
    if (window.storage) {
      try {
        const res = await window.storage.get(key);
        return res ? res.value : null;
      } catch (e) {
        return localStorage.getItem(key);
      }
    }
    return localStorage.getItem(key);
  };

  const setStorage = async (key, val) => {
    if (window.storage) {
      try {
        await window.storage.set(key, val);
        return;
      } catch (e) {}
    }
    localStorage.setItem(key, val);
  };

  // --- Carga inicial ---
  useEffect(() => {
    const init = async () => {
      const savedName = await getStorage(NAME_KEY);
      if (savedName) {
        setUserName(savedName);
      }
      const savedCards = await getStorage(CARDS_KEY);
      let parsedCards = [];
      try {
        parsedCards = savedCards ? JSON.parse(savedCards) : seed();
      } catch (e) {
        parsedCards = seed();
      }
      if (!parsedCards.length) parsedCards = seed();
      setCards(parsedCards);
      setIsLoaded(true);
    };
    init();
  }, []);

  // --- Guardar tarjetas cuando cambian ---
  const saveCards = async (updatedCards) => {
    setCards(updatedCards);
    await setStorage(CARDS_KEY, JSON.stringify(updatedCards));
  };

  // --- Registro de nombre ---
  const handleStart = async () => {
    const trimmed = nameInput.trim();
    if (!trimmed) return;
    setUserName(trimmed);
    await setStorage(NAME_KEY, trimmed);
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
        return { ...c, due: 0, interval: 0 };
      }
      return c;
    });
    await saveCards(updated);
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
      newDue = now + 5 * 60000; // 5 minutos
    } else if (rating === 1) {
      newInterval = 1;
      newDue = now + day; // 1 día
    } else {
      newInterval = Math.max(1, (currentCard.interval * 2) || 3);
      newDue = now + newInterval * day;
    }

    const updated = cards.map((c) => {
      if (c.id === currentCard.id) {
        return { ...c, interval: newInterval, due: newDue };
      }
      return c;
    });

    await saveCards(updated);
    setFlipped(false);
    
    // Avanzar o reiniciar índice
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
      deck,
      front,
      back,
      due: 0,
      interval: 0
    };

    const updated = [...cards, newCard];
    await saveCards(updated);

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
    const updated = cards.filter((c) => c.id !== id);
    await saveCards(updated);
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
    const updated = cards.map((c) => {
      if (c.id === id) {
        return {
          ...c,
          deck: editDeck.trim() || 'General',
          front: editFront.trim(),
          back: editBack.trim(),
        };
      }
      return c;
    });
    await saveCards(updated);
    setEditingId(null);
  };

  // --- Pantalla de carga ---
  if (!isLoaded) {
    return <div className="empty">Cargando...</div>;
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
