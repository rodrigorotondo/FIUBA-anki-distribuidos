// --- Créditos: autor de la app y fuente de los apuntes ---
export default function Credits() {
  return (
    <div style={{ marginTop: '32px', fontSize: '12px', color: 'var(--dim)', textAlign: 'center', lineHeight: 1.7 }}>
      <p style={{ margin: 0 }}>
        Creado por{' '}
        <a
          href="https://github.com/santiagojorda"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--accent)' }}
        >
          Santiago Jorda
        </a>
      </p>
      <p style={{ margin: 0 }}>
        Apuntes de la materia por{' '}
        <a
          href="https://github.com/TaniaFrieden/Distribuidos-1C2026"
          target="_blank"
          rel="noopener noreferrer"
          style={{ color: 'var(--accent)' }}
        >
          Tania Frieden
        </a>
      </p>
    </div>
  );
}
