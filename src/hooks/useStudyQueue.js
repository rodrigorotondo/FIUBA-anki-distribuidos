import { useEffect, useMemo, useState } from 'react';
import { REQUEUE_OFFSET } from '../lib/constants';

const CURRENT_DECKS_KEY = 'anki_current_deck';

// --- Estado inicial de mazos seleccionados, con migración desde el formato viejo
// (un solo nombre de mazo guardado como texto plano, sin JSON) ---
const readInitialCurrentDecks = () => {
  const raw = localStorage.getItem(CURRENT_DECKS_KEY);
  if (!raw) return ['Todos'];
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch (e) {
    // Valor antiguo: un solo nombre de mazo guardado como texto plano
    return [raw];
  }
  return ['Todos'];
};

// --- Pestaña "Estudiar": cola barajada por los mazos seleccionados (uno, varios o
// todos), calificación estilo Anki (De nuevo/Difícil reencolan más adelante en esta
// misma sesión, Fácil da la tarjeta por aprendida), y deshacer (Anterior) ---
export function useStudyQueue({ cards, setCards, syncSaveCard }) {
  const [currentDecks, setCurrentDecks] = useState(readInitialCurrentDecks);
  const [flipped, setFlipped] = useState(false);
  const [idx, setIdx] = useState(0);
  const [reviewHistory, setReviewHistory] = useState([]);

  useEffect(() => {
    localStorage.setItem(CURRENT_DECKS_KEY, JSON.stringify(currentDecks));
  }, [currentDecks]);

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

  // --- Orden aleatorio de la cola: se fija por la selección de mazos y solo se vuelve
  // a barajar si cambian las tarjetas que la componen (no en cada calificación), para
  // que "Anterior" no termine mostrando otra tarjeta distinta a la que se acaba de deshacer ---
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

  // --- Elegir/agregar un mazo en la pestaña Estudiar (selección múltiple) ---
  const toggleDeck = (deckName) => {
    toggleCurrentDeck(deckName);
    setIdx(0);
    setFlipped(false);
    setReviewHistory([]);
  };

  // --- Reiniciar mazo(s) activo(s) (borra las calificaciones) ---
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

  // --- Reset al cambiar de usuario (no toca reviewHistory, igual que el original) ---
  const resetForLogout = () => {
    setCurrentDecks(['Todos']);
    setIdx(0);
    setFlipped(false);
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

  return {
    currentDecks,
    setCurrentDecks,
    toggleDeck,
    idx,
    flipped,
    setFlipped,
    queue,
    deckCompleted,
    learnedCount,
    reviewHistory,
    handleRate,
    handleSkip,
    handleChangeRating,
    handleUndo,
    handleRestartDeck,
    handleGoToStart,
    resetForLogout
  };
}
