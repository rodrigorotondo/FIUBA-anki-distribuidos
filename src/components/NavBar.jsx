const TABS = [
  { key: 'study', label: 'Estudiar' },
  { key: 'review', label: 'Repaso' },
  { key: 'decks', label: 'Mazos' },
  { key: 'list', label: 'Tarjetas' },
  { key: 'charts', label: 'Progreso' },
  { key: 'notes', label: 'Apuntes' },
  { key: 'user', label: 'Usuario' }
];

// --- Navegación entre pestañas ---
export default function NavBar({ activeView, onSelectView }) {
  return (
    <div className="navbar">
      {TABS.map((tab) => (
        <button
          key={tab.key}
          className={`navbtn ${activeView === tab.key ? 'active' : ''}`}
          onClick={() => onSelectView(tab.key)}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
}
