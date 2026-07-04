import { useState } from 'react';
import { NOTES_BRANCH, NOTES_CONTENT_KEY, NOTES_LIST_KEY, NOTES_PATH, NOTES_RAW_BASE, NOTES_REPO } from '../lib/constants';
import { readJson, writeJson } from '../lib/localStorageJson';
import { noteTitle } from '../lib/utils';

// --- Apuntes: mensaje legible ante un fetch fallido a GitHub (distingue rate limit) ---
const githubFetchError = (res) => {
  if (res.status === 403 && res.headers.get('x-ratelimit-remaining') === '0') {
    const resetAt = Number(res.headers.get('x-ratelimit-reset')) * 1000;
    const waitMin = resetAt ? Math.max(1, Math.ceil((resetAt - Date.now()) / 60000)) : null;
    return new Error(
      waitMin
        ? `GitHub limitó las requests sin autenticar. Probá de nuevo en ~${waitMin} min.`
        : 'GitHub limitó las requests sin autenticar por ahora. Probá de nuevo más tarde.'
    );
  }
  return new Error(`GitHub respondió ${res.status}`);
};

// --- Apuntes: lista y contenido de las clases del repo público de la materia (GitHub) ---
export function useNotes() {
  const [notesList, setNotesList] = useState(() => readJson(NOTES_LIST_KEY, []));
  const [notesContent, setNotesContent] = useState(() => readJson(NOTES_CONTENT_KEY, {}));
  const [selectedNote, setSelectedNote] = useState(null);
  const [notesLoading, setNotesLoading] = useState(false);
  const [notesError, setNotesError] = useState('');

  const loadNotesList = async () => {
    setNotesError('');
    setNotesLoading(true);
    try {
      const res = await fetch(
        `https://api.github.com/repos/${NOTES_REPO}/contents/${NOTES_PATH}?ref=${NOTES_BRANCH}`
      );
      if (!res.ok) throw githubFetchError(res);
      const data = await res.json();
      const files = data
        .filter((entry) => entry.type === 'file' && entry.name.toLowerCase().endsWith('.md'))
        .map((entry) => ({ name: entry.name, title: noteTitle(entry.name) }))
        .sort((a, b) => a.name.localeCompare(b.name, 'es', { numeric: true }));
      setNotesList(files);
      writeJson(NOTES_LIST_KEY, files);
    } catch (e) {
      console.error('Error trayendo la lista de apuntes de GitHub, usando caché local:', e);
      if (notesList.length === 0) {
        setNotesError(e.message || 'No se pudo traer la lista de apuntes (sin conexión o sin caché previa).');
      }
    } finally {
      setNotesLoading(false);
    }
  };

  const loadNoteContent = async (name, force = false) => {
    if (notesContent[name] && !force) return; // ya está en caché

    setNotesError('');
    try {
      const res = await fetch(NOTES_RAW_BASE + encodeURIComponent(name));
      if (!res.ok) throw githubFetchError(res);
      const text = await res.text();
      setNotesContent((prev) => {
        const next = { ...prev, [name]: text };
        writeJson(NOTES_CONTENT_KEY, next);
        return next;
      });
    } catch (e) {
      console.error('Error trayendo el contenido del apunte de GitHub:', e);
      setNotesError(e.message || 'No se pudo traer este apunte (sin conexión y todavía no está en caché).');
    }
  };

  return {
    notesList,
    notesContent,
    selectedNote,
    setSelectedNote,
    notesLoading,
    notesError,
    loadNotesList,
    loadNoteContent
  };
}
