import DeckFilterBar from '../DeckFilterBar';
import FlipCard from '../FlipCard';

// --- Vista Repaso: tarjetas ya marcadas "Fácil", por si conviene bajarlas ---
export default function ReviewView({
  decksList,
  reviewDeckFilter,
  selectDeck,
  reviewQueue,
  reviewIdx,
  reviewFlipped,
  setReviewFlipped,
  handleReviewDowngrade,
  handleReviewKeepEasy,
  handleReviewPrev
}) {
  const currentCard = reviewQueue[reviewIdx];
  const emptyMessage = reviewQueue.length === 0
    ? 'Todavía no marcaste ninguna tarjeta como Fácil en este mazo'
    : undefined;

  return (
    <>
      <DeckFilterBar decks={decksList} isActive={(d) => d === reviewDeckFilter} onSelect={selectDeck} />

      <div className="stage">
        <div className="toprow">
          <button
            className="restart"
            onClick={handleReviewPrev}
            disabled={reviewIdx === 0}
            style={{ visibility: reviewIdx === 0 ? 'hidden' : 'visible' }}
          >
            ‹ Anterior
          </button>
          <div className="counter">
            {reviewQueue.length > 0 ? `${reviewIdx + 1} / ${reviewQueue.length} fáciles` : ''}
          </div>
        </div>

        <FlipCard
          card={currentCard}
          flipped={reviewFlipped}
          onFlip={() => setReviewFlipped(true)}
          emptyMessage={emptyMessage}
        />

        {reviewQueue.length > 0 && (
          <>
            {!reviewFlipped ? (
              <button className="answerbtn" onClick={() => setReviewFlipped(true)}>
                Mostrar respuesta
              </button>
            ) : (
              <div className="controls">
                <button className="b-bad" onClick={() => handleReviewDowngrade('again')}>De nuevo</button>
                <button className="b-mid" onClick={() => handleReviewDowngrade('hard')}>Difícil</button>
                <button className="b-good" onClick={handleReviewKeepEasy}>Sigue fácil →</button>
              </div>
            )}
          </>
        )}

        <div className="hint">
          Repasá las que ya diste por aprendidas · De nuevo/Difícil la sacan de esta lista y la vuelven a la cola de Estudiar
        </div>
      </div>
    </>
  );
}
