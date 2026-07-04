import { displayName } from '../../lib/utils';
import { RATING_LABELS } from '../../lib/constants';
import DeckFilterBar from '../DeckFilterBar';
import FlipCard from '../FlipCard';

// --- Vista Estudiar: cola barajada de los mazos seleccionados (uno, varios o todos),
// calificación estilo Anki ---
export default function StudyView({
  userName,
  decksList,
  currentDecks,
  toggleDeck,
  queue,
  idx,
  flipped,
  setFlipped,
  deckCompleted,
  learnedCount,
  reviewHistory,
  handleRate,
  handleSkip,
  handleChangeRating,
  handleUndo,
  handleRestartDeck,
  handleGoToStart
}) {
  const currentCard = queue[idx];

  // --- Texto para referirse a la selección activa de mazos (uno, varios, o todos) ---
  const isAllDecksSelected = currentDecks.includes('Todos');
  const activeDeckLabel = isAllDecksSelected
    ? 'de todos los mazos'
    : currentDecks.length > 1
      ? 'de los mazos seleccionados'
      : 'del mazo';
  const emptyDeckText = !isAllDecksSelected && currentDecks.length === 1
    ? 'este mazo'
    : 'estos mazos';

  const emptyMessage = queue.length === 0
    ? `No hay tarjetas pendientes en ${emptyDeckText}`
    : deckCompleted
      ? `¡Completaste todas las tarjetas de ${emptyDeckText}!`
      : undefined;

  return (
    <>
      <div className="greet">Hola, {displayName(userName)}</div>
      <h1 style={{ marginBottom: '32px' }}>Distribuidos - Repaso Final</h1>

      <DeckFilterBar decks={decksList} isActive={(d) => currentDecks.includes(d)} onSelect={toggleDeck} />

      <div className="stage">
        <div className="toprow">
          <button
            className="restart"
            onClick={handleUndo}
            disabled={reviewHistory.length === 0}
            style={{ visibility: reviewHistory.length === 0 ? 'hidden' : 'visible' }}
          >
            ‹ Anterior
          </button>
          <div className="counter">
            {queue.length > 0 ? `${learnedCount} / ${queue.length} aprendidas` : ''}
          </div>
        </div>

        <FlipCard
          card={currentCard}
          flipped={flipped}
          onFlip={() => setFlipped(true)}
          emptyMessage={emptyMessage}
          ratedBadge={currentCard?.rating ? RATING_LABELS[currentCard.rating] : undefined}
        />

        {queue.length > 0 && idx < queue.length && (
          <>
            {!flipped ? (
              <div className="controls">
                <button className="answerbtn" style={{ margin: 0, flex: 2 }} onClick={() => setFlipped(true)}>
                  Mostrar respuesta
                </button>
                <button className="answerbtn" style={{ margin: 0, flex: 1, background: 'var(--mid)' }} onClick={handleSkip}>
                  Pasapalabra ⏭
                </button>
              </div>
            ) : currentCard?.rating === 'easy' ? (
              <div className="ratedBlock">
                <div className="ratedBlock-label">
                  Ya calificada: <strong>{RATING_LABELS[currentCard.rating]}</strong>
                </div>
                <div className="controls" style={{ marginTop: 0 }}>
                  <button className="answerbtn" style={{ margin: 0 }} onClick={handleChangeRating}>
                    ✎ Corregir
                  </button>
                  <button className="answerbtn" style={{ margin: 0 }} onClick={handleSkip}>
                    Siguiente →
                  </button>
                </div>
              </div>
            ) : (
              <div className="controls">
                <button className="b-bad" onClick={() => handleRate('again')}>De nuevo</button>
                <button className="b-mid" onClick={() => handleRate('hard')}>Difícil</button>
                <button className="b-good" onClick={() => handleRate('easy')}>Fácil</button>
              </div>
            )}
          </>
        )}

        <div className="hint">
          De nuevo/Difícil vuelven a aparecer en esta sesión · Fácil la da por aprendida
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'center', marginTop: '24px' }}>
          <button className="restart" onClick={handleGoToStart}>
            ⇤ volver al inicio {isAllDecksSelected || currentDecks.length > 1 ? 'de la selección' : 'del mazo'}
          </button>
          <button className="restart" onClick={handleRestartDeck}>
            ↺ reiniciar estadísticas {activeDeckLabel}
          </button>
        </div>
      </div>
    </>
  );
}
