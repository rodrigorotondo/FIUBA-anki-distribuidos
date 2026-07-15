import { useState } from 'react';

// --- Vista de Mazos: alta, edición in-place (renombrar) y borrado ---
// Dueña de su propio estado de formulario/edición; delega la sincronización real
// (Supabase + cola offline) en los callbacks recibidos.
export default function DecksView({ existingDeckNames, cards, onAddDeck, onRenameDeck, onDeleteDeck, canDelete }) {
  const [newDeckName, setNewDeckName] = useState('');
  const [editingDeckName, setEditingDeckName] = useState(null); // nombre original del mazo en edición
  const [editDeckNameInput, setEditDeckNameInput] = useState('');

  // --- Agregar Mazo ---
  const handleAddDeck = async () => {
    const name = newDeckName.trim();
    if (!name) return;
    if (existingDeckNames.some((d) => d.toLowerCase() === name.toLowerCase())) {
      setNewDeckName('');
      return;
    }
    await onAddDeck(name);
    setNewDeckName('');
  };

  // --- Iniciar edición de nombre de mazo ---
  const startEditingDeck = (name) => {
    setEditingDeckName(name);
    setEditDeckNameInput(name);
  };

  // --- Guardar renombre de mazo ---
  const handleSaveEditDeck = async () => {
    const oldName = editingDeckName;
    const newName = editDeckNameInput.trim();
    if (!oldName || !newName) return;

    if (newName === oldName) {
      setEditingDeckName(null);
      return;
    }
    if (existingDeckNames.some((d) => d !== oldName && d.toLowerCase() === newName.toLowerCase())) {
      window.alert(`Ya existe un mazo llamado "${newName}".`);
      return;
    }

    setEditingDeckName(null);
    await onRenameDeck(oldName, newName);
  };

  // --- Quitar Mazo (y todas sus tarjetas) ---
  const handleDeleteDeck = async (name) => {
    const count = cards.filter((c) => c.deck === name).length;
    const msg = count > 0
      ? `El mazo "${name}" tiene ${count} tarjeta${count !== 1 ? 's' : ''}. Se van a borrar todas. ¿Continuar?`
      : `¿Quitar el mazo "${name}"?`;
    if (!window.confirm(msg)) return;
    await onDeleteDeck(name);
  };

  return (
    <div className="addbar">
      <h2>Mazos</h2>
      <input
        placeholder="Nombre del nuevo mazo"
        value={newDeckName}
        onChange={(e) => setNewDeckName(e.target.value)}
        onKeyDown={(e) => e.key === 'Enter' && handleAddDeck()}
      />
      <button onClick={handleAddDeck} disabled={!newDeckName.trim()}>+ Agregar mazo</button>
      <div id="listContainer" style={{ marginTop: '28px' }}>
        {existingDeckNames.length === 0 ? (
          <div className="emptylist">No hay mazos todavía.</div>
        ) : (
          existingDeckNames.map((name) => {
            const count = cards.filter((c) => c.deck === name).length;
            const isEditing = editingDeckName === name;
            return (
              <div key={name} className={`listrow ${isEditing ? 'editing' : ''}`}>
                {isEditing ? (
                  <>
                    <input
                      value={editDeckNameInput}
                      onChange={(e) => setEditDeckNameInput(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && handleSaveEditDeck()}
                      autoFocus
                    />
                    <div className="lr-actions">
                      <button className="saveB" onClick={handleSaveEditDeck} disabled={!editDeckNameInput.trim()}>Guardar</button>
                      <button className="cancelB" onClick={() => setEditingDeckName(null)}>Cancelar</button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="listrow-content">
                      <div className="lr-deck">{name}</div>
                      <div className="lr-front" style={{ color: 'var(--dim)' }}>
                        {count} tarjeta{count !== 1 ? 's' : ''}
                      </div>
                    </div>
                    <div className="lr-actions">
                      <button onClick={() => startEditingDeck(name)}>Editar</button>
                      {canDelete && <button onClick={() => handleDeleteDeck(name)}>Quitar</button>}
                    </div>
                  </>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
