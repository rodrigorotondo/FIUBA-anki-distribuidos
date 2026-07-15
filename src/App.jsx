import { useEffect, Suspense, lazy } from 'react';
import { supabase } from './supabaseClient';
import { NAME_KEY } from './lib/constants';
import { usePersistedState } from './hooks/usePersistedState';
import { useAuthUser } from './hooks/useAuthUser';
import { useCardsAndDecks } from './hooks/useCardsAndDecks';
import { useUserPermissions } from './hooks/useUserPermissions';
import { useStudyQueue } from './hooks/useStudyQueue';
import { useReviewQueue } from './hooks/useReviewQueue';
import { useProgressStats } from './hooks/useProgressStats';
import { useNotes } from './hooks/useNotes';
import SyncStatusBar from './components/SyncStatusBar';
import NavBar from './components/NavBar';
import LoadingView from './components/views/LoadingView';
import LoginView from './components/views/LoginView';
import StudyView from './components/views/StudyView';
import ReviewView from './components/views/ReviewView';
import DecksView from './components/views/DecksView';
import ListView from './components/views/ListView';
import ChartsView from './components/views/ChartsView';
import UserView from './components/views/UserView';

// NotesView carga react-markdown/remark-gfm, que son pesados; se separa en su propio chunk
const NotesView = lazy(() => import('./components/views/NotesView'));

export default function App() {
  const { userName, setUserName } = useAuthUser();
  const [activeView, setActiveView] = usePersistedState(
    'anki_active_view',
    'study',
    (saved) => (saved === 'add' ? 'list' : saved) // 'add' se fusionó con 'list'
  );

  const permissionsApi = useUserPermissions(userName);
  const cardsApi = useCardsAndDecks({ userName, canDelete: permissionsApi.canDelete });
  const studyApi = useStudyQueue({ cards: cardsApi.cards, setCards: cardsApi.setCards, syncSaveCard: cardsApi.syncSaveCard });
  const reviewApi = useReviewQueue({ cards: cardsApi.cards, setCards: cardsApi.setCards, syncSaveCard: cardsApi.syncSaveCard });
  const progressApi = useProgressStats({
    cards: cardsApi.cards,
    allProgress: cardsApi.allProgress,
    userName,
    existingDeckNames: cardsApi.existingDeckNames
  });
  const notesApi = useNotes();

  // --- Carga de datos inicial: restaura la sesión guardada, o habilita la pantalla de inicio ---
  useEffect(() => {
    if (userName) {
      Promise.all([cardsApi.loadCards(userName), cardsApi.loadDecks()]);
    } else {
      cardsApi.setIsLoaded(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // --- Registro de nombre ---
  const handleStart = async (selectedUser) => {
    if (!selectedUser) return;

    // Los usuarios (Tania, Santiago) son fijos y ya existen en la base; no hace falta recrearlos
    setUserName(selectedUser);
    localStorage.setItem(NAME_KEY, selectedUser);
    await Promise.all([cardsApi.loadCards(selectedUser), cardsApi.loadDecks()]);
  };

  // --- Cambiar de Usuario ---
  const handleChangeUser = () => {
    localStorage.removeItem(NAME_KEY);
    localStorage.removeItem('anki_active_view');
    localStorage.removeItem('anki_current_deck');
    setUserName('');
    cardsApi.setCards([]);
    cardsApi.setDecks([]);
    studyApi.resetForLogout();
    setActiveView('study');
  };

  const handleClearCache = async () => {
    let pending = cardsApi.readPending();
    if (pending.length > 0 && navigator.onLine && supabase) {
      await cardsApi.syncPendingOperations();
      pending = cardsApi.readPending();
    }
    if (pending.length > 0) {
      const confirmed = window.confirm(
        `Hay ${pending.length} cambio(s) sin sincronizar con el servidor. Si borrás la caché ahora se van a perder. ¿Borrar de todos modos?`
      );
      if (!confirmed) return;
    }
    localStorage.clear();
    window.location.reload();
  };

  const handleSelectView = (view) => {
    setActiveView(view);
    if (view === 'study') studyApi.setFlipped(false);
    if (view === 'review') reviewApi.setReviewFlipped(false);
    if (view === 'notes' && notesApi.notesList.length === 0) notesApi.loadNotesList();
  };

  // --- Deck rename/delete también puede afectar la selección de mazos de Estudiar ---
  const handleRenameDeck = async (oldName, newName) => {
    studyApi.setCurrentDecks((prev) => (prev.includes(oldName) ? prev.map((d) => (d === oldName ? newName : d)) : prev));
    await cardsApi.syncRenameDeck(oldName, newName);
  };

  const handleDeleteDeck = async (name) => {
    await cardsApi.syncDeleteDeck(name);
    studyApi.setCurrentDecks((prev) => {
      const next = prev.filter((d) => d !== name);
      return next.length === 0 ? ['Todos'] : next;
    });
  };

  if (!cardsApi.isLoaded) {
    return <LoadingView />;
  }

  if (!userName) {
    return <LoginView onStart={handleStart} onClearCache={handleClearCache} />;
  }

  return (
    <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
      <SyncStatusBar isOnline={cardsApi.isOnline} pendingCount={cardsApi.pendingCount} />
      <NavBar activeView={activeView} onSelectView={handleSelectView} />

      {activeView === 'study' && (
        <StudyView
          userName={userName}
          decksList={cardsApi.decksList}
          currentDecks={studyApi.currentDecks}
          toggleDeck={studyApi.toggleDeck}
          queue={studyApi.queue}
          idx={studyApi.idx}
          flipped={studyApi.flipped}
          setFlipped={studyApi.setFlipped}
          deckCompleted={studyApi.deckCompleted}
          learnedCount={studyApi.learnedCount}
          reviewHistory={studyApi.reviewHistory}
          handleRate={studyApi.handleRate}
          handleSkip={studyApi.handleSkip}
          handleChangeRating={studyApi.handleChangeRating}
          handleUndo={studyApi.handleUndo}
          handleRestartDeck={studyApi.handleRestartDeck}
          handleGoToStart={studyApi.handleGoToStart}
        />
      )}

      {activeView === 'review' && (
        <ReviewView
          decksList={cardsApi.decksList}
          reviewDeckFilter={reviewApi.reviewDeckFilter}
          selectDeck={reviewApi.selectDeck}
          reviewQueue={reviewApi.reviewQueue}
          reviewIdx={reviewApi.reviewIdx}
          reviewFlipped={reviewApi.reviewFlipped}
          setReviewFlipped={reviewApi.setReviewFlipped}
          handleReviewDowngrade={reviewApi.handleReviewDowngrade}
          handleReviewKeepEasy={reviewApi.handleReviewKeepEasy}
          handleReviewPrev={reviewApi.handleReviewPrev}
        />
      )}

      {activeView === 'decks' && (
        <DecksView
          existingDeckNames={cardsApi.existingDeckNames}
          cards={cardsApi.cards}
          onAddDeck={cardsApi.syncSaveDeck}
          onRenameDeck={handleRenameDeck}
          onDeleteDeck={handleDeleteDeck}
          canDelete={permissionsApi.canDelete}
        />
      )}

      {activeView === 'list' && (
        <ListView
          cards={cardsApi.cards}
          setCards={cardsApi.setCards}
          existingDeckNames={cardsApi.existingDeckNames}
          uploadCardImage={cardsApi.uploadCardImage}
          syncSaveCard={cardsApi.syncSaveCard}
          syncDeleteCard={cardsApi.syncDeleteCard}
          userName={userName}
          canDelete={permissionsApi.canDelete}
        />
      )}

      {activeView === 'charts' && (
        <ChartsView
          chartUser={progressApi.chartUser}
          setChartUser={progressApi.setChartUser}
          progressStats={progressApi.progressStats}
          knownUsers={progressApi.knownUsers}
        />
      )}

      {activeView === 'notes' && (
        <Suspense fallback={<LoadingView />}>
          <NotesView
            notesList={notesApi.notesList}
            notesContent={notesApi.notesContent}
            selectedNote={notesApi.selectedNote}
            setSelectedNote={notesApi.setSelectedNote}
            notesLoading={notesApi.notesLoading}
            notesError={notesApi.notesError}
            loadNotesList={notesApi.loadNotesList}
            loadNoteContent={notesApi.loadNoteContent}
          />
        </Suspense>
      )}

      {activeView === 'user' && (
        <UserView userName={userName} onChangeUser={handleChangeUser} />
      )}
    </div>
  );
}
