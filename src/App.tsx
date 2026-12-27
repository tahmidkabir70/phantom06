import {Bookmark, BookOpen, NotebookPen, Settings, Star, WifiOff} from 'lucide-react';
import {useCallback, useEffect, useRef, useState} from 'react';
import {flushSync} from 'react-dom';
import {AboutView} from './components/AboutView';
import {FormulaSheetView} from './components/FormulaSheetView';
import {GestureSettingsView} from './components/GestureSettingsView';
import {InstagramBrowserView} from './components/InstagramBrowserView';
import {PhantomLogo} from './components/PhantomLogo';
import {SettingsView} from './components/SettingsView';
import {TransitionScreen} from './components/TransitionScreen';
import {useOnlineStatus} from './hooks/usePWA';
import {usePreferences} from './hooks/useStorage';
import {CollectionFilter, ScreenId} from './types';

export default function App() {
  const {
    prefs,
    storageError,
    updatePrefs,
    updateGestures,
    resetGestures,
    updatePinnedOrder,
    addSavedLink,
    removeSavedLink,
    toggleFavourite,
    toggleBookmark,
    addNote,
    updateNote,
    togglePinNote,
    deleteNote,
    recordRecentTab,
    removeRecentTab,
    clearRecentTabs,
    setAllowScreenshots,
    setAdultFilterEnabled,
    saveScrollPosition,
    clearBrowsingHistory,
    clearCacheOnly,
    clearAllLocalData,
  } = usePreferences();

  const isOnline = useOnlineStatus();
  const [screen, setScreen] = useState<ScreenId>('formulas');
  const [collection, setCollection] = useState<CollectionFilter>('all');
  const [isUnlocked, setIsUnlocked] = useState(false);

  // Silent in-memory buffer tracking the exact 3-formula opening sequence
  const sequenceBufferRef = useRef<string[]>([]);

  const returnToFormulasAndLock = useCallback(() => {
    sequenceBufferRef.current = [];
    setIsUnlocked(false);
    setCollection('all');
    setScreen('formulas');
  }, []);

  const isPrivateScreen = screen === 'transition' || screen === 'browser' || screen === 'gestures';

  // Keep native Android FLAG_SECURE active on every private screen (not just Instagram WebView)
  useEffect(() => {
    window.PhantomAndroidBridge?.setProtectedView?.(isPrivateScreen);
  }, [isPrivateScreen]);

  // Keep native Android screenshot & 18+ filter settings synced with saved prefs
  useEffect(() => {
    window.PhantomAndroidBridge?.setAllowScreenshots?.(prefs.allowScreenshots);
  }, [prefs.allowScreenshots]);

  useEffect(() => {
    window.PhantomAndroidBridge?.setAdultFilterEnabled?.(prefs.adultFilterEnabled);
  }, [prefs.adultFilterEnabled]);

  // Register emergency reset & recent tab hooks invoked by Android
  useEffect(() => {
    window.__phantomResetView = () => {
      sequenceBufferRef.current = [];
      flushSync(() => {
        setIsUnlocked(false);
        setCollection('all');
        setScreen('formulas');
      });
    };
    window.__phantomRecordRecentTab = (title: string, url: string) => {
      recordRecentTab(title, url);
    };
    return () => {
      delete window.__phantomResetView;
      delete window.__phantomRecordRecentTab;
    };
  }, [recordRecentTab]);

  const openCollection = useCallback(
    (nextCollection: CollectionFilter) => {
      if (screen === 'formulas') {
        saveScrollPosition(window.scrollY);
      }
      setCollection(nextCollection);
      setScreen('formulas');
    },
    [screen, saveScrollPosition]
  );

  const navigatePublic = useCallback(
    (next: 'formulas' | 'settings' | 'about') => {
      if (screen === 'formulas') {
        saveScrollPosition(window.scrollY);
      }
      setScreen(next);
      if (next !== 'formulas') {
        window.scrollTo({top: 0, behavior: 'auto'});
      }
    },
    [screen, saveScrollPosition]
  );

  const handleFormulaOpened = useCallback(
    (formulaId: string) => {
      const target = prefs.pinnedOrder;
      const current = sequenceBufferRef.current;
      const expectedNext = target[current.length];

      if (formulaId === expectedNext) {
        const nextBuffer = [...current, formulaId];
        if (nextBuffer.length === target.length) {
          // Exact 3-formula sequence matched — reset buffer and open transition silently
          sequenceBufferRef.current = [];
          saveScrollPosition(window.scrollY);
          setIsUnlocked(true);
          setScreen('transition');
        } else {
          sequenceBufferRef.current = nextBuffer;
        }
      } else if (formulaId === target[0]) {
        // If user opened step 1 again, restart sequence cleanly at step 1
        sequenceBufferRef.current = [formulaId];
      } else {
        // Any other formula resets the sequence silently
        sequenceBufferRef.current = [];
      }
    },
    [prefs.pinnedOrder, saveScrollPosition]
  );

  const handleTransitionComplete = useCallback(() => {
    setScreen('browser');
  }, []);

  return (
    <div className="min-h-dvh bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Public Top Bar — strictly Physics, Mathematics & Personal Study Notes */}
      {!isPrivateScreen && (
        <header className="sticky top-0 z-30 h-14 border-b border-[var(--border-hairline)] bg-[var(--bg-canvas)]/90 backdrop-blur-md">
          <div className="mx-auto flex h-full max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
            {/* Zone 1: Brand wordmark */}
            <button
              type="button"
              onClick={() => openCollection('all')}
              className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-[var(--text-primary)]"
            >
              <PhantomLogo size={24} />
              <span className="font-display text-base font-semibold tracking-[0.14em]">
                PHANTOM
              </span>
            </button>

            {/* Zone 2: Academic navigation links (desktop) */}
            <nav
              aria-label="Primary navigation"
              className="hidden items-center gap-6 md:flex"
            >
              <button
                type="button"
                onClick={() => openCollection('all')}
                className={`min-h-[40px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
                  screen === 'formulas' && collection === 'all'
                    ? 'text-[var(--text-primary)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Formulas
              </button>
              <button
                type="button"
                onClick={() => openCollection('notes')}
                className={`min-h-[40px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
                  screen === 'formulas' && collection === 'notes'
                    ? 'text-[var(--text-primary)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Notes
              </button>
              <button
                type="button"
                onClick={() => openCollection('favourites')}
                className={`min-h-[40px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
                  screen === 'formulas' && collection === 'favourites'
                    ? 'text-[var(--text-primary)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Favourites
              </button>
              <button
                type="button"
                onClick={() => openCollection('bookmarks')}
                className={`min-h-[40px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
                  screen === 'formulas' && collection === 'bookmarks'
                    ? 'text-[var(--text-primary)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                Bookmarks
              </button>
              <button
                type="button"
                onClick={() => navigatePublic('about')}
                className={`min-h-[40px] whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
                  screen === 'about'
                    ? 'text-[var(--text-primary)] underline decoration-[var(--accent)] decoration-2 underline-offset-8'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                About
              </button>
            </nav>

            {/* Zone 3: Settings button */}
            <div className="flex shrink-0 items-center">
              <button
                type="button"
                onClick={() => navigatePublic('settings')}
                className={`inline-flex min-h-[38px] items-center justify-center rounded-lg border px-3.5 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 ${
                  screen === 'settings'
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent-text)]'
                    : 'border-[var(--border-hairline)] text-[var(--text-primary)] hover:bg-[var(--bg-surface-alt)]'
                }`}
              >
                Settings
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main>
        {screen === 'formulas' && (
          <FormulaSheetView
            selectedSubject={prefs.lastSubject}
            selectedChapter={prefs.lastChapter}
            collection={collection}
            favourites={prefs.favourites}
            bookmarks={prefs.bookmarks}
            notes={prefs.notes}
            savedScrollPosition={prefs.scrollPosition}
            onSubjectChange={(lastSubject) => updatePrefs({lastSubject})}
            onChapterChange={(lastChapter) => updatePrefs({lastChapter})}
            onCollectionChange={setCollection}
            onToggleFavourite={toggleFavourite}
            onToggleBookmark={toggleBookmark}
            onAddNote={addNote}
            onUpdateNote={updateNote}
            onTogglePinNote={togglePinNote}
            onDeleteNote={deleteNote}
            onSaveScrollPosition={saveScrollPosition}
            onFormulaOpened={handleFormulaOpened}
          />
        )}

        {screen === 'transition' && isUnlocked && (
          <TransitionScreen
            reducedMotion={prefs.reducedMotion}
            onComplete={handleTransitionComplete}
            onCancel={returnToFormulasAndLock}
          />
        )}

        {screen === 'browser' && isUnlocked && (
          <InstagramBrowserView
            gestures={prefs.gestures}
            pinnedOrder={prefs.pinnedOrder}
            savedLinks={prefs.savedLinks}
            recentTabs={prefs.recentTabs}
            allowScreenshots={prefs.allowScreenshots}
            adultFilterEnabled={prefs.adultFilterEnabled}
            onUpdatePinnedOrder={updatePinnedOrder}
            onAddSavedLink={addSavedLink}
            onRemoveSavedLink={removeSavedLink}
            onRecordRecentTab={recordRecentTab}
            onRemoveRecentTab={removeRecentTab}
            onClearRecentTabs={clearRecentTabs}
            onToggleAllowScreenshots={setAllowScreenshots}
            onToggleAdultFilter={setAdultFilterEnabled}
            onClearLocalData={clearAllLocalData}
            onReturnToFormulas={returnToFormulasAndLock}
            onExitBrowser={returnToFormulasAndLock}
            onBack={returnToFormulasAndLock}
            onOpenGestureSettings={() => setScreen('gestures')}
          />
        )}

        {screen === 'gestures' && isUnlocked && (
          <GestureSettingsView
            gestures={prefs.gestures}
            onUpdate={updateGestures}
            onReset={resetGestures}
            onBack={() => setScreen('browser')}
          />
        )}

        {screen === 'settings' && (
          <SettingsView
            prefs={prefs}
            storageError={storageError}
            onUpdatePrefs={updatePrefs}
            onClearHistory={clearBrowsingHistory}
            onClearCache={clearCacheOnly}
            onClearLocalData={clearAllLocalData}
            onOpenAbout={() => navigatePublic('about')}
          />
        )}

        {screen === 'about' && <AboutView onBack={() => navigatePublic('settings')} />}
      </main>

      {/* Public Mobile Bottom Thumb-Zone Navigation (purely academic) */}
      {!isPrivateScreen && (
        <nav
          aria-label="Mobile bottom navigation"
          className="fixed bottom-0 left-0 right-0 z-30 border-t border-[var(--border-hairline)] bg-[var(--bg-canvas)]/95 backdrop-blur-md pb-safe md:hidden"
        >
          <div className="grid h-14 grid-cols-5 items-center">
            <button
              type="button"
              onClick={() => openCollection('all')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                screen === 'formulas' && collection === 'all'
                  ? 'text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <BookOpen className="h-5 w-5" />
              <span className="leading-none">Formulas</span>
            </button>
            <button
              type="button"
              onClick={() => openCollection('notes')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                screen === 'formulas' && collection === 'notes'
                  ? 'text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <NotebookPen className="h-5 w-5" />
              <span className="leading-none">Notes</span>
            </button>
            <button
              type="button"
              onClick={() => openCollection('favourites')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                screen === 'formulas' && collection === 'favourites'
                  ? 'text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Star className="h-5 w-5" />
              <span className="leading-none">Favourites</span>
            </button>
            <button
              type="button"
              onClick={() => openCollection('bookmarks')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                screen === 'formulas' && collection === 'bookmarks'
                  ? 'text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Bookmark className="h-5 w-5" />
              <span className="leading-none">Bookmarks</span>
            </button>
            <button
              type="button"
              onClick={() => navigatePublic('settings')}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-colors ${
                screen === 'settings' || screen === 'about'
                  ? 'text-[var(--accent-text)]'
                  : 'text-[var(--text-muted)]'
              }`}
            >
              <Settings className="h-5 w-5" />
              <span className="leading-none">Settings</span>
            </button>
          </div>
        </nav>
      )}

      {/* Offline Connectivity Indicator */}
      {!isOnline && screen !== 'transition' && (
        <div
          role="status"
          className="fixed bottom-20 left-4 z-40 inline-flex items-center gap-2 rounded-lg border border-amber-500/40 bg-[#1a160c] px-3 py-2 text-xs font-medium text-amber-200 shadow-lg md:bottom-5"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-amber-400" />
          <span>Offline — Formula Sheet remains available</span>
        </div>
      )}
    </div>
  );
}
