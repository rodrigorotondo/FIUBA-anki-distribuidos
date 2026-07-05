// --- Tarjeta con animación de flip, compartida entre Estudiar y Repaso ---
// emptyMessage: si está presente, se muestra en vez del contenido de `card` (cubre tanto
// "no hay tarjetas" como "mazo completado" en Estudiar, y el único caso de Repaso).
// ratedBadge: etiqueta ya resuelta (ej. "Fácil") a mostrar; si no se pasa, no se muestra nada.
export default function FlipCard({ card, flipped, onFlip, emptyMessage, ratedBadge }) {
  const isEmpty = !card || !!emptyMessage;

  return (
    <div className={`cardwrap ${flipped ? 'flipped' : ''}`} onClick={() => card && !flipped && onFlip()}>
      {/* Spacer en flujo normal (no absoluto): le da a .cardwrap el alto real
          del lado visible, para que la tarjeta crezca con imágenes o texto largo */}
      <div className="card card-spacer" aria-hidden="true">
        {isEmpty ? (
          <div className="empty">
            <span className="big">🎉</span>
            {emptyMessage}
          </div>
        ) : (
          <div className="card-content">
            {!flipped
              ? card.image_url && <img className="card-image" src={card.image_url} alt="" />
              : card.back_image_url && <img className="card-image" src={card.back_image_url} alt="" />}
            <span className="card-text">{!flipped ? card.front : card.back}</span>
          </div>
        )}
      </div>

      {isEmpty ? (
        <div className="card front">
          <div className="empty">
            <span className="big">🎉</span>
            {emptyMessage}
          </div>
        </div>
      ) : (
        <>
          <div className="card front">
            <span className="tag">{card.deck}</span>
            {card.exam_flag && <span className="examBadge">🎓 Examen</span>}
            {ratedBadge && <span className="ratedBadge">✓ {ratedBadge}</span>}
            <div className="card-content">
              {card.image_url && <img className="card-image" src={card.image_url} alt="" />}
              <span className="card-text">{card.front}</span>
            </div>
          </div>
          <div className="card back">
            <span className="tag">{card.deck}</span>
            {card.exam_flag && <span className="examBadge">🎓 Examen</span>}
            {ratedBadge && <span className="ratedBadge">✓ {ratedBadge}</span>}
            <div className="card-content">
              {card.back_image_url && <img className="card-image" src={card.back_image_url} alt="" />}
              <span className="card-text">{card.back}</span>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
