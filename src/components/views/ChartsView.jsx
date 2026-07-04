import ProgressBar from '../ProgressBar';
import { VALID_USERS } from '../../lib/constants';
import { displayName } from '../../lib/utils';

// --- Vista de progreso: total y por mazo, filtrable por usuario ---
export default function ChartsView({ chartUser, setChartUser, progressStats }) {
  return (
    <div className="addbar">
      <div className="togglebar">
        <button
          className={`togglebtn ${chartUser === 'all' ? 'active' : ''}`}
          onClick={() => setChartUser('all')}
        >
          Todos
        </button>
        {VALID_USERS.map((u) => (
          <button
            key={u}
            className={`togglebtn ${chartUser === u ? 'active' : ''}`}
            onClick={() => setChartUser(u)}
          >
            {displayName(u)}
          </button>
        ))}
      </div>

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
