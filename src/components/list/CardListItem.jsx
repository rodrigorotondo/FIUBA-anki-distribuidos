import { useState } from 'react';
import { supabase } from '../../supabaseClient';
import { displayName } from '../../lib/utils';
import ImagePicker from '../ImagePicker';

// --- Una fila de "Todas las tarjetas": modo display o edición in-place ---
// Dueño de su propio estado de edición (se reinicia desde `card` cada vez que arranca
// una edición); `isEditing` lo controla el padre (solo una fila edita a la vez).
export default function CardListItem({ card, isEditing, existingDeckNames, uploadCardImage, onStartEdit, onCancelEdit, onSaveEdit, onDelete, canDelete }) {
  const [editDeck, setEditDeck] = useState(card.deck);
  const [editFront, setEditFront] = useState(card.front);
  const [editBack, setEditBack] = useState(card.back);
  const [editFrontImageFile, setEditFrontImageFile] = useState(null);
  const [editFrontImagePreview, setEditFrontImagePreview] = useState(card.image_url || '');
  const [editFrontRemoveImage, setEditFrontRemoveImage] = useState(false);
  const [editBackImageFile, setEditBackImageFile] = useState(null);
  const [editBackImagePreview, setEditBackImagePreview] = useState(card.back_image_url || '');
  const [editBackRemoveImage, setEditBackRemoveImage] = useState(false);
  const [editExamFlag, setEditExamFlag] = useState(card.exam_flag || false);
  const [isSavingEdit, setIsSavingEdit] = useState(false);

  // --- Iniciar Edición ---
  const handleStartEdit = () => {
    setEditDeck(card.deck);
    setEditFront(card.front);
    setEditBack(card.back);
    setEditFrontImageFile(null);
    setEditFrontImagePreview(card.image_url || '');
    setEditFrontRemoveImage(false);
    setEditBackImageFile(null);
    setEditBackImagePreview(card.back_image_url || '');
    setEditBackRemoveImage(false);
    setEditExamFlag(card.exam_flag || false);
    onStartEdit(card.id);
  };

  const handleEditFrontFileChange = (file) => {
    setEditFrontImageFile(file);
    setEditFrontRemoveImage(false);
    setEditFrontImagePreview(file ? URL.createObjectURL(file) : (editFrontRemoveImage ? '' : card.image_url || ''));
  };

  const handleEditBackFileChange = (file) => {
    setEditBackImageFile(file);
    setEditBackRemoveImage(false);
    setEditBackImagePreview(file ? URL.createObjectURL(file) : (editBackRemoveImage ? '' : card.back_image_url || ''));
  };

  // --- Guardar Edición ---
  const handleSaveEdit = async () => {
    if (isSavingEdit) return; // evita doble click mientras se sube la imagen
    if (!editDeck) return;

    setIsSavingEdit(true);
    try {
      let image_url = card.image_url || null;
      if (editFrontRemoveImage) {
        image_url = null;
      } else if (editFrontImageFile) {
        const uploaded = await uploadCardImage(editFrontImageFile, card.id, 'front');
        if (uploaded) image_url = uploaded;
      }

      let back_image_url = card.back_image_url || null;
      if (editBackRemoveImage) {
        back_image_url = null;
      } else if (editBackImageFile) {
        const uploaded = await uploadCardImage(editBackImageFile, card.id, 'back');
        if (uploaded) back_image_url = uploaded;
      }

      const updatedCard = {
        ...card,
        deck: editDeck,
        front: editFront.trim(),
        back: editBack.trim(),
        image_url,
        back_image_url,
        exam_flag: editExamFlag
      };

      await onSaveEdit(updatedCard);
      setEditFrontImageFile(null);
      setEditFrontImagePreview('');
      setEditFrontRemoveImage(false);
      setEditBackImageFile(null);
      setEditBackImagePreview('');
      setEditBackRemoveImage(false);
    } finally {
      setIsSavingEdit(false);
    }
  };

  if (!isEditing) {
    return (
      <div className="listrow">
        <div className="listrow-content">
          <div className="lr-deck">
            <span className="lr-deck-badge">{card.deck}</span>
            <span className="lr-author">por {displayName(card.user_name) || 'Desconocido'}</span>
            {card.exam_flag && <span className="lr-exam-badge">🎓 Examen</span>}
          </div>
          <div className="lr-front">{card.front}</div>
        </div>
        <div className="lr-actions">
          <button onClick={handleStartEdit}>Editar</button>
          {canDelete && <button onClick={() => onDelete(card.id)}>Borrar</button>}
        </div>
      </div>
    );
  }

  return (
    <div className="listrow editing">
      <select
        value={editDeck}
        onChange={(e) => setEditDeck(e.target.value)}
        disabled={isSavingEdit}
      >
        <option value="" disabled>Elegí un mazo...</option>
        {existingDeckNames.map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      <textarea
        rows="2"
        value={editFront}
        onChange={(e) => setEditFront(e.target.value)}
        placeholder="Frente"
        disabled={isSavingEdit}
      />
      {supabase && (
        <ImagePicker
          label="Imagen de frente (opcional)..."
          fileName={editFrontImageFile?.name}
          previewUrl={editFrontImagePreview}
          previewAlt="Vista previa del frente"
          disabled={isSavingEdit}
          onFileChange={handleEditFrontFileChange}
          onRemove={() => { setEditFrontImageFile(null); setEditFrontImagePreview(''); setEditFrontRemoveImage(true); }}
        />
      )}
      <textarea
        rows="2"
        value={editBack}
        onChange={(e) => setEditBack(e.target.value)}
        placeholder="Dorso"
        disabled={isSavingEdit}
      />
      {supabase && (
        <ImagePicker
          label="Imagen de dorso (opcional)..."
          fileName={editBackImageFile?.name}
          previewUrl={editBackImagePreview}
          previewAlt="Vista previa del dorso"
          disabled={isSavingEdit}
          onFileChange={handleEditBackFileChange}
          onRemove={() => { setEditBackImageFile(null); setEditBackImagePreview(''); setEditBackRemoveImage(true); }}
        />
      )}
      <label className="examFlagLabel">
        <input
          type="checkbox"
          checked={editExamFlag}
          onChange={(e) => setEditExamFlag(e.target.checked)}
          disabled={isSavingEdit}
        />
        🎓 Tomada en examen
      </label>
      <div className="lr-actions">
        <button className="saveB" onClick={handleSaveEdit} disabled={isSavingEdit}>
          {isSavingEdit ? 'Subiendo…' : 'Guardar'}
        </button>
        <button className="cancelB" onClick={onCancelEdit} disabled={isSavingEdit}>Cancelar</button>
      </div>
    </div>
  );
}
