import ProgressBar from '../ProgressBar';

// --- Vista de progreso: total y por mazo, del usuario activo ---
export default function ChartsView({ progressStats }) {
  return (
    <div className="addbar">
      <h2>Progreso total</h2>
      <ProgressBar title="Todos los mazos" stats={progressStats.overall} />

      <h2 style={{ marginTop: '32px' }}>Progreso por mazo</h2>
      {progressStats.byDeck.length === 0 ? (
        <div className="emptylist">No hay mazos todavía.</div>
      ) : (
        progressStats.byDeck.map((d) => (
          <ProgressBar key={d.deck} title={d.deck} stats={d} />
        ))
      )}
    </div>
  );
}
