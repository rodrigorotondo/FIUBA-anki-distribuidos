// --- Estado de conexión / sincronización ---
export default function SyncStatusBar({ isOnline, pendingCount }) {
  return (
    <div className="syncbar">
      <span>{isOnline ? '🟢 En línea' : '🔴 Sin conexión'}</span>
      {pendingCount > 0 && (
        <span>· {pendingCount} cambio{pendingCount > 1 ? 's' : ''} pendiente{pendingCount > 1 ? 's' : ''} de sincronizar</span>
      )}
    </div>
  );
}
