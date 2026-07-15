import { useMemo } from 'react';

// --- Progreso de tarjetas del usuario activo (total y por mazo) ---
export function useProgressStats({ cards, userName, existingDeckNames }) {
  const progressStats = useMemo(() => {
    const computeStats = (list) => {
      let total = 0, rated = 0, again = 0, hard = 0, easy = 0;
      list.forEach((card) => {
        total += 1;
        const r = card.rating || null;
        if (r === 'again') { rated += 1; again += 1; }
        else if (r === 'hard') { rated += 1; hard += 1; }
        else if (r === 'easy') { rated += 1; easy += 1; }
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
  }, [cards, userName, existingDeckNames]);

  return { progressStats };
}
