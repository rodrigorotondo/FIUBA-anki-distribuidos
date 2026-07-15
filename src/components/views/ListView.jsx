import { useState } from 'react';
import AddCardForm from '../list/AddCardForm';
import CardListFilterBar from '../list/CardListFilterBar';
import CardListItem from '../list/CardListItem';
import { useCardListFilters } from '../../hooks/useCardListFilters';

// --- Vista Tarjetas: agregar arriba, listado (filtrable/buscable, editable in-place) abajo ---
export default function ListView({ cards, setCards, existingDeckNames, uploadCardImage, syncSaveCard, syncDeleteCard, userName, canDelete }) {
  const [editingId, setEditingId] = useState(null);
  const { listDeckFilter, setListDeckFilter, listSearchQuery, setListSearchQuery, listFilteredCards } = useCardListFilters(cards);

  const handleAddCard = async (newCard) => {
    setCards((prev) => [...prev, newCard]);
    await syncSaveCard(newCard);
  };

  const handleSaveEdit = async (updatedCard) => {
    setCards((prev) => prev.map((c) => (c.id === updatedCard.id ? updatedCard : c)));
    await syncSaveCard(updatedCard);
    setEditingId(null);
  };

  // --- Borrar Tarjeta ---
  const handleDeleteCard = async (id) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    await syncDeleteCard(id);
  };

  return (
    <>
      <AddCardForm
        decks={existingDeckNames}
        uploadCardImage={uploadCardImage}
        userName={userName}
        onAddCard={handleAddCard}
      />

      <div className="addbar">
        <h2>Todas las tarjetas</h2>
        {cards.length > 0 && (
          <CardListFilterBar
            decks={existingDeckNames}
            activeDeck={listDeckFilter}
            onSelectDeck={setListDeckFilter}
            searchQuery={listSearchQuery}
            onSearchChange={setListSearchQuery}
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
            listFilteredCards.map((card) => (
              <CardListItem
                key={card.id}
                card={card}
                isEditing={editingId === card.id}
                existingDeckNames={existingDeckNames}
                uploadCardImage={uploadCardImage}
                onStartEdit={setEditingId}
                onCancelEdit={() => setEditingId(null)}
                onSaveEdit={handleSaveEdit}
                onDelete={handleDeleteCard}
                canDelete={canDelete}
              />
            ))
          )}
        </div>
      </div>
    </>
  );
}
