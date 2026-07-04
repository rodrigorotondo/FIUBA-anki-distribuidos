import { useEffect, useMemo, useState } from 'react';

// --- Pestaña "Repaso": tarjetas ya marcadas como Fácil, por si conviene bajarlas ---
// No se reordena en cada acción como en Estudiar: al bajar una tarjeta simplemente sale
// del filtro y las siguientes se corren un lugar.
export function useReviewQueue({ cards, setCards, syncSaveCard }) {
  const [reviewDeckFilter, setReviewDeckFilter] = useState('Todos');
  const [reviewIdx, setReviewIdx] = useState(0);
  const [reviewFlipped, setReviewFlipped] = useState(false);

  const reviewQueue = useMemo(() => {
    return cards.filter(
      (c) => c.rating === 'easy' && (reviewDeckFilter === 'Todos' || c.deck === reviewDeckFilter)
    );
  }, [cards, reviewDeckFilter]);

  useEffect(() => {
    if (reviewIdx >= reviewQueue.length && reviewIdx !== 0) setReviewIdx(0);
  }, [reviewQueue, reviewIdx]);

  // --- Cambiar de mazo en la pestaña Repaso ---
  const selectDeck = (deckName) => {
    setReviewDeckFilter(deckName);
    setReviewIdx(0);
    setReviewFlipped(false);
  };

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

  return {
    reviewDeckFilter,
    setReviewDeckFilter,
    selectDeck,
    reviewIdx,
    reviewFlipped,
    setReviewFlipped,
    reviewQueue,
    handleReviewDowngrade,
    handleReviewKeepEasy,
    handleReviewPrev
  };
}
