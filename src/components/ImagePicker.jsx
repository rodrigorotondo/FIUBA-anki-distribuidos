// --- Selector de imagen opcional con vista previa, usado en Agregar y Editar tarjeta ---
export default function ImagePicker({ label, fileName, previewUrl, previewAlt, disabled, onFileChange, onRemove }) {
  return (
    <>
      <label className={`filePicker ${disabled ? 'disabled' : ''}`}>
        <span className="filePicker-icon">🖼️</span>
        <span>{fileName || label}</span>
        <input
          type="file"
          accept="image/*"
          disabled={disabled}
          onChange={(e) => onFileChange(e.target.files[0] || null)}
        />
      </label>
      {previewUrl && (
        <div className="imgPreviewWrap">
          <img src={previewUrl} alt={previewAlt} />
          <button type="button" className="linklike" disabled={disabled} onClick={onRemove}>
            ✕ Quitar imagen
          </button>
        </div>
      )}
    </>
  );
}
