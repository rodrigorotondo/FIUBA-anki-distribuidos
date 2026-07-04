import { useMemo, useState } from 'react';

// --- Filtro de mazo y búsqueda de texto en "Todas las tarjetas" ---
export function useCardListFilters(cards) {
  const [listDeckFilter, setListDeckFilter] = useState('Todos');
  const [listSearchQuery, setListSearchQuery] = useState('');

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

  return { listDeckFilter, setListDeckFilter, listSearchQuery, setListSearchQuery, listFilteredCards };
}
