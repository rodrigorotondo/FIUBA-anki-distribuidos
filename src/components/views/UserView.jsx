import { displayName } from '../../lib/utils';
import Credits from '../Credits';

// --- Vista de usuario: sesión activa y cambio de usuario ---
export default function UserView({ userName, onChangeUser }) {
  return (
    <div className="addbar">
      <h2>Información de Usuario</h2>
      <div style={{ margin: '24px 0', textAlign: 'center' }}>
        <p style={{ fontSize: '16px' }}>
          Conectado como: <strong style={{ color: 'var(--accent)' }}>{displayName(userName)}</strong>
        </p>
        <p style={{ fontSize: '12px', color: 'var(--dim)', marginTop: '8px' }}>
          Tus tarjetas están sincronizadas con la base de datos de Supabase bajo este nombre.
        </p>
      </div>
      <button
        onClick={onChangeUser}
        style={{
          background: 'linear-gradient(90deg, var(--bad), var(--mid))',
          color: 'var(--bg1)',
          fontWeight: 'bold',
          width: '100%',
          padding: '14px',
          border: 'none',
          borderRadius: '12px',
          cursor: 'pointer'
        }}
      >
        Cambiar de Usuario
      </button>

      <Credits />
    </div>
  );
}
