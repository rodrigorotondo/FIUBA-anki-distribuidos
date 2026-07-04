import { useMemo, useState } from 'react';
import { VALID_USERS } from '../lib/constants';

// --- Progreso de tarjetas por usuario (para poder ver a Tania, a Santiago, o a ambos) ---
export function useProgressStats({ cards, allProgress, userName, existingDeckNames }) {
  const [chartUser, setChartUser] = useState('all'); // 'all' | uno de VALID_USERS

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

  return { chartUser, setChartUser, progressStats };
}
