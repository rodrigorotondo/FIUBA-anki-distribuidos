// --- Pantalla de registro de nombre ---
export default function LoginView({ onStart, onClearCache }) {
  return (
    <div className="namescreen">
      <h1>Distribuidos - Repaso Final</h1>
      <p>Seleccioná tu usuario para comenzar:</p>
      <div style={{ display: 'flex', gap: '16px', width: '100%', marginTop: '12px' }}>
        <button style={{ flex: 1 }} onClick={() => onStart('tania')}>Tania</button>
        <button style={{ flex: 1 }} onClick={() => onStart('santiago')}>Santiago</button>
      </div>

      <div style={{ display: 'flex', justifyContent: 'center', marginTop: '60px' }}>
        <button
          onClick={onClearCache}
          style={{
            background: 'none',
            border: 'none',
            color: 'var(--dim)',
            fontSize: '10px',
            opacity: 0.15,
            cursor: 'pointer',
            transition: 'opacity 0.2s'
          }}
          onMouseEnter={(e) => e.target.style.opacity = 0.8}
          onMouseLeave={(e) => e.target.style.opacity = 0.15}
        >
          Borrar caché
        </button>
      </div>
    </div>
  );
}
