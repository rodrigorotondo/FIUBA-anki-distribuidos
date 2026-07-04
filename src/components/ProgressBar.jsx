// --- Barra de progreso reutilizable (total y por mazo) ---
export default function ProgressBar({ title, stats }) {
  const { total, rated, again, hard, easy } = stats;
  const pct = (n) => (total > 0 ? (n / total) * 100 : 0);

  return (
    <div className="progressblock">
      <div className="progressblock-header">
        <span className="progressblock-title">{title}</span>
        <span className="progressblock-count">{rated}/{total}</span>
      </div>
      <div className="progressbar">
        {total === 0 ? (
          <div className="progressbar-seg seg-empty" style={{ width: '100%' }} />
        ) : (
          <>
            <div className="progressbar-seg seg-again" style={{ width: `${pct(again)}%` }} />
            <div className="progressbar-seg seg-hard" style={{ width: `${pct(hard)}%` }} />
            <div className="progressbar-seg seg-easy" style={{ width: `${pct(easy)}%` }} />
          </>
        )}
      </div>
      <div className="progressblock-legend">
        <span><i className="dot dot-again" />De nuevo {again}</span>
        <span><i className="dot dot-hard" />Difícil {hard}</span>
        <span><i className="dot dot-easy" />Fácil {easy}</span>
      </div>
    </div>
  );
}
