// --- Filtro de mazo + búsqueda de texto para "Todas las tarjetas" ---
export default function CardListFilterBar({ decks, activeDeck, onSelectDeck, searchQuery, onSearchChange }) {
  return (
    <>
      <div className="togglebar">
        <button
          className={`togglebtn ${activeDeck === 'Todos' ? 'active' : ''}`}
          onClick={() => onSelectDeck('Todos')}
        >
          Todos
        </button>
        {decks.map((d) => (
          <button
            key={d}
            className={`togglebtn ${activeDeck === d ? 'active' : ''}`}
            onClick={() => onSelectDeck(d)}
          >
            {d}
          </button>
        ))}
      </div>
      <input
        type="text"
        placeholder="Buscar en frente o dorso..."
        value={searchQuery}
        onChange={(e) => onSearchChange(e.target.value)}
      />
    </>
  );
}
