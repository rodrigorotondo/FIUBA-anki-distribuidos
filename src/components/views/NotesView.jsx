import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import NoteImage from '../NoteImage';

// --- Apuntes: resúmenes por clase, traídos del repo público de la materia ---
export default function NotesView({
  notesList,
  notesContent,
  selectedNote,
  setSelectedNote,
  notesLoading,
  notesError,
  loadNotesList,
  loadNoteContent
}) {
  return (
    <>
      <div className="addbar">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: notesList.length > 0 ? '16px' : 0 }}>
          <h2 style={{ margin: 0 }}>Apuntes</h2>
          <button
            type="button"
            className="linklike"
            onClick={loadNotesList}
            disabled={notesLoading}
          >
            {notesLoading ? 'Actualizando…' : '↻ Actualizar'}
          </button>
        </div>

        {notesError && notesList.length === 0 ? (
          <div className="emptylist">{notesError}</div>
        ) : notesList.length === 0 ? (
          <div className="emptylist">{notesLoading ? 'Cargando lista de clases…' : 'No hay apuntes cargados todavía.'}</div>
        ) : (
          <div className="togglebar togglebar-stacked">
            {notesList.map((note) => (
              <button
                key={note.name}
                className={`togglebtn notebtn ${selectedNote === note.name ? 'active' : ''}`}
                onClick={() => { setSelectedNote(note.name); loadNoteContent(note.name); }}
              >
                {note.title}
              </button>
            ))}
          </div>
        )}
      </div>

      {notesList.length > 0 && (
        <div className="addbar">
          {!selectedNote ? (
            <div className="emptylist">Elegí una clase para ver el resumen.</div>
          ) : !notesContent[selectedNote] ? (
            <div className="emptylist">{notesError || 'Cargando apunte…'}</div>
          ) : (
            <div className="notecontent">
              <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: '8px' }}>
                <button
                  type="button"
                  className="linklike"
                  onClick={() => loadNoteContent(selectedNote, true)}
                >
                  ↻ Recargar apunte
                </button>
              </div>
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                components={{ img: ({ src, alt }) => <NoteImage src={src} alt={alt} /> }}
              >
                {notesContent[selectedNote]}
              </ReactMarkdown>
            </div>
          )}
        </div>
      )}
    </>
  );
}
