// --- Selector de mazos (compartido entre Estudiar, que permite selección múltiple,
// y Repaso, que selecciona uno solo) ---
export default function DeckFilterBar({ decks, isActive, onSelect }) {
  return (
    <div className="deckbar">
      {decks.map((d) => (
        <button
          key={d}
          className={`deckbtn ${isActive(d) ? 'active' : ''}`}
          onClick={() => onSelect(d)}
        >
          {d}
        </button>
      ))}
    </div>
  );
}
