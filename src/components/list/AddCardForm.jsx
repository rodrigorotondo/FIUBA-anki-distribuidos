import { useState } from 'react';
import { supabase } from '../../supabaseClient';
import { uid } from '../../lib/utils';
import ImagePicker from '../ImagePicker';

// --- Agregar tarjeta: dueño de su propio estado de formulario; delega en onAddCard
// la actualización del estado global (setCards + syncSaveCard) ---
export default function AddCardForm({ decks, uploadCardImage, userName, onAddCard }) {
  const [deckInput, setDeckInput] = useState('');
  const [frontText, setFrontText] = useState('');
  const [backText, setBackText] = useState('');
  const [frontImageFile, setFrontImageFile] = useState(null);
  const [frontImagePreview, setFrontImagePreview] = useState('');
  const [backImageFile, setBackImageFile] = useState(null);
  const [backImagePreview, setBackImagePreview] = useState('');
  const [examFlagInput, setExamFlagInput] = useState(false);
  const [isAddingCard, setIsAddingCard] = useState(false);

  const handleFrontFileChange = (file) => {
    setFrontImageFile(file);
    setFrontImagePreview(file ? URL.createObjectURL(file) : '');
  };

  const handleBackFileChange = (file) => {
    setBackImageFile(file);
    setBackImagePreview(file ? URL.createObjectURL(file) : '');
  };

  // --- Agregar Tarjeta ---
  const handleAddCard = async () => {
    if (isAddingCard) return; // evita doble click mientras se sube la imagen

    const front = frontText.trim();
    const back = backText.trim();
    const deck = deckInput;

    if (!front || !back || !deck) return;

    setIsAddingCard(true);
    try {
      const id = uid();
      const image_url = frontImageFile ? await uploadCardImage(frontImageFile, id, 'front') : null;
      const back_image_url = backImageFile ? await uploadCardImage(backImageFile, id, 'back') : null;

      const newCard = {
        id,
        user_name: userName,
        deck,
        front,
        back,
        image_url,
        back_image_url,
        exam_flag: examFlagInput,
        rating: null
      };

      await onAddCard(newCard);

      // Resetear formulario
      setFrontText('');
      setBackText('');
      setDeckInput('');
      setFrontImageFile(null);
      setFrontImagePreview('');
      setBackImageFile(null);
      setBackImagePreview('');
      setExamFlagInput(false);
    } finally {
      setIsAddingCard(false);
    }
  };

  return (
    <div className="addbar">
      <h2>Agregar tarjeta</h2>
      {decks.length === 0 ? (
        <div className="emptylist">
          Todavía no hay mazos. Creá uno primero en la pestaña "Mazos".
        </div>
      ) : (
        <>
          <select
            value={deckInput}
            onChange={(e) => setDeckInput(e.target.value)}
            disabled={isAddingCard}
          >
            <option value="" disabled>Elegí un mazo...</option>
            {decks.map((d) => (
              <option key={d} value={d}>{d}</option>
            ))}
          </select>
          <textarea
            placeholder="Frente"
            rows="2"
            value={frontText}
            onChange={(e) => setFrontText(e.target.value)}
            disabled={isAddingCard}
          />
          {supabase && (
            <ImagePicker
              label="Imagen de frente (opcional)..."
              fileName={frontImageFile?.name}
              previewUrl={frontImagePreview}
              previewAlt="Vista previa del frente"
              disabled={isAddingCard}
              onFileChange={handleFrontFileChange}
              onRemove={() => { setFrontImageFile(null); setFrontImagePreview(''); }}
            />
          )}
          <textarea
            placeholder="Dorso"
            rows="2"
            value={backText}
            onChange={(e) => setBackText(e.target.value)}
            disabled={isAddingCard}
          />
          {supabase ? (
            <ImagePicker
              label="Imagen de dorso (opcional)..."
              fileName={backImageFile?.name}
              previewUrl={backImagePreview}
              previewAlt="Vista previa del dorso"
              disabled={isAddingCard}
              onFileChange={handleBackFileChange}
              onRemove={() => { setBackImageFile(null); setBackImagePreview(''); }}
            />
          ) : (
            <div className="emptylist" style={{ padding: '8px 0 16px' }}>
              Subir imágenes requiere conexión a Supabase.
            </div>
          )}
          <label className="examFlagLabel">
            <input
              type="checkbox"
              checked={examFlagInput}
              onChange={(e) => setExamFlagInput(e.target.checked)}
              disabled={isAddingCard}
            />
            🎓 Tomada en examen
          </label>
          <button onClick={handleAddCard} disabled={isAddingCard}>
            {isAddingCard ? 'Subiendo…' : 'Agregar tarjeta'}
          </button>
        </>
      )}
    </div>
  );
}
