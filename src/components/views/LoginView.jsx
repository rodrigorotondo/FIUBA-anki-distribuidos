import { useState } from 'react';
import Credits from '../Credits';
import { sanitizeUserName } from '../../lib/utils';

// --- Pantalla de registro de nombre ---
export default function LoginView({ onStart, onClearCache }) {
  const [name, setName] = useState('');

  const handleSubmit = (e) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    onStart(trimmed.toLowerCase());
  };

  return (
    <div className="namescreen">
      <h1>Distribuidos - Repaso Final</h1>
      <p>Ingresá tu nombre para comenzar:</p>
      <form onSubmit={handleSubmit} style={{ width: '100%' }}>
        <input
          type="text"
          value={name}
          onChange={(e) => setName(sanitizeUserName(e.target.value))}
          placeholder="Tu nombre"
          maxLength={30}
          autoFocus
        />
        <button type="submit" disabled={!name.trim()}>Entrar</button>
      </form>

      <Credits />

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
