import {
  Bookmark,
  Check,
  Copy,
  Plus,
  RotateCw,
  Search,
  Star,
  X,
} from 'lucide-react';
import {useEffect, useMemo, useRef, useState} from 'react';
import {FORMULAS, SUBJECT_OPTIONS, SYMBOL_SHORTCUTS} from '../data/formulas';
import {CollectionFilter, FormulaEntry, NoteCategory, StudyNote, SubjectId} from '../types';
import {MathBlock} from './MathBlock';
import {NotesSection} from './NotesSection';

interface FormulaSheetViewProps {
  selectedSubject: SubjectId;
  selectedChapter: string;
  collection: CollectionFilter;
  favourites: string[];
  bookmarks: string[];
  notes: StudyNote[];
  savedScrollPosition: number;
  onSubjectChange: (subject: SubjectId) => void;
  onChapterChange: (chapter: string) => void;
  onCollectionChange: (collection: CollectionFilter) => void;
  onToggleFavourite: (id: string) => void;
  onToggleBookmark: (id: string) => void;
  onAddNote: (title: string, content: string, category: NoteCategory) => void;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<StudyNote, 'title' | 'content' | 'category' | 'pinned'>>
  ) => void;
  onTogglePinNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
  onSaveScrollPosition: (position: number) => void;
  onFormulaOpened: (id: string) => void;
}

export function FormulaSheetView({
  selectedSubject,
  selectedChapter,
  collection,
  favourites,
  bookmarks,
  notes,
  savedScrollPosition,
  onSubjectChange,
  onChapterChange,
  onCollectionChange,
  onToggleFavourite,
  onToggleBookmark,
  onAddNote,
  onUpdateNote,
  onTogglePinNote,
  onDeleteNote,
  onSaveScrollPosition,
  onFormulaOpened,
}: FormulaSheetViewProps) {
  const [searchQuery, setSearchQuery] = useState('');
  // Start with all cards collapsed so the sequential opening gesture works cleanly from step 1
  const [expandedIds, setExpandedIds] = useState<string[]>([]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const restoredScrollRef = useRef(false);

  useEffect(() => {
    if (!restoredScrollRef.current && savedScrollPosition > 0) {
      restoredScrollRef.current = true;
      window.requestAnimationFrame(() => {
        window.scrollTo({top: savedScrollPosition, behavior: 'auto'});
      });
    } else {
      restoredScrollRef.current = true;
    }
  }, [savedScrollPosition]);

  useEffect(() => {
    let frame = 0;
    const handleScroll = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(() => {
        onSaveScrollPosition(window.scrollY);
        frame = 0;
      });
    };
    window.addEventListener('scroll', handleScroll, {passive: true});
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, [onSaveScrollPosition]);

  const chaptersForSubject = useMemo(() => {
    const scoped =
      selectedSubject === 'all'
        ? FORMULAS
        : FORMULAS.filter((item) => item.subject === selectedSubject);
    const unique = Array.from(new Set(scoped.map((item) => item.chapter)));
    return ['All Chapters', ...unique];
  }, [selectedSubject]);

  useEffect(() => {
    if (!chaptersForSubject.includes(selectedChapter)) {
      onChapterChange('All Chapters');
    }
  }, [chaptersForSubject, selectedChapter, onChapterChange]);

  const filteredFormulas = useMemo(() => {
    const normalized = searchQuery.trim().toLowerCase();
    return FORMULAS.filter((item) => {
      if (selectedSubject !== 'all' && item.subject !== selectedSubject) return false;
      if (selectedChapter !== 'All Chapters' && item.chapter !== selectedChapter) return false;
      if (collection === 'favourites' && !favourites.includes(item.id)) return false;
      if (collection === 'bookmarks' && !bookmarks.includes(item.id)) return false;
      if (!normalized) return true;

      const haystack = [
        item.title,
        item.subjectLabel,
        item.chapter,
        item.topic,
        item.plain,
        item.latex,
        item.explanation,
        item.unit,
        ...item.symbols.flatMap((s) => [s.symbol, s.meaning, s.unit ?? '']),
      ]
        .join(' ')
        .toLowerCase();

      return haystack.includes(normalized);
    });
  }, [selectedSubject, selectedChapter, collection, favourites, bookmarks, searchQuery]);

  const groupedFormulas = useMemo(() => {
    const map = new Map<string, FormulaEntry[]>();
    for (const entry of filteredFormulas) {
      const key = `${entry.subjectLabel} · ${entry.chapter}`;
      const list = map.get(key) ?? [];
      list.push(entry);
      map.set(key, list);
    }
    return Array.from(map.entries());
  }, [filteredFormulas]);

  const toggleExpand = (id: string) => {
    const willExpand = !expandedIds.includes(id);
    setExpandedIds((prev) =>
      willExpand ? [...prev, id] : prev.filter((item) => item !== id)
    );
    if (willExpand) {
      onFormulaOpened(id);
    }
  };

  const handleCopy = async (entry: FormulaEntry) => {
    try {
      await navigator.clipboard.writeText(`${entry.title}: ${entry.plain}`);
      setCopiedId(entry.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === entry.id ? null : curr)), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const jumpToFormula = (id: string) => {
    const target = FORMULAS.find((item) => item.id === id);
    if (!target) return;
    onSubjectChange('all');
    onChapterChange('All Chapters');
    onCollectionChange('all');
    setSearchQuery('');
    const willExpand = !expandedIds.includes(id);
    if (willExpand) {
      setExpandedIds((prev) => [...prev, id]);
      onFormulaOpened(id);
    }
    setHighlightedId(id);

    window.setTimeout(() => {
      const el = document.getElementById(`formula-${id}`);
      if (el) {
        el.scrollIntoView({behavior: 'smooth', block: 'center'});
      }
    }, 60);

    window.setTimeout(() => {
      setHighlightedId((curr) => (curr === id ? null : curr));
    }, 2200);
  };

  const insertSymbol = (symbol: string) => {
    setSearchQuery((prev) => prev + symbol);
    searchInputRef.current?.focus();
  };

  return (
    <div className="mx-auto w-full max-w-7xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-16">
      {/* Pure Academic Hero */}
      <section className="flex flex-col gap-5 border-b border-[var(--border-hairline)] pb-7 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-[var(--accent-text)]">
            Physics, Mathematics &amp; Personal Notes · Offline Reference
          </p>
          <h1
            className="font-display mt-2 text-3xl font-semibold tracking-tight text-[var(--text-primary)] sm:text-4xl"
            style={{textWrap: 'balance'}}
          >
            {collection === 'notes' ? 'Study & Personal Notes' : 'Formula Sheet'}
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
            {collection === 'notes'
              ? 'Add any note you need — class notes, quick reminders, checklists, or personal drafts — stored privately offline on your device.'
              : 'Curated equations for Physics, General Mathematics, and Higher Mathematics. Search by topic or symbol, inspect SI units and derivations, bookmark key formulas, and keep personal notes offline.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)] font-mono-data">
            <span>{FORMULAS.length} formulas</span>
            <span aria-hidden="true">·</span>
            <span>{notes.length} notes</span>
            <span aria-hidden="true">·</span>
            <span>{favourites.length} favourites</span>
            <span aria-hidden="true">·</span>
            <span>{bookmarks.length} bookmarks</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onCollectionChange('notes');
              setComposerOpen(true);
            }}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>Add note</span>
          </button>
        </div>
      </section>

      {/* Search & Controls */}
      <section className="mt-6 space-y-4">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                collection === 'notes'
                  ? 'Search your notes by title, text, or category...'
                  : 'Search formula, chapter, unit, or symbol (e.g. ΔL, α, sin, integral)...'
              }
              aria-label={
                collection === 'notes'
                  ? 'Search personal notes'
                  : 'Search formulas and mathematical symbols'
              }
              className="min-h-[46px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] pl-10 pr-10 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus:border-[var(--accent)] focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="absolute right-1.5 top-1/2 inline-flex min-h-[36px] min-w-[36px] -translate-y-1/2 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          <div
            className="flex items-center gap-1 overflow-x-auto rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-1"
            role="tablist"
            aria-label="Filter saved items"
          >
            {([
              {id: 'all', label: 'All'},
              {id: 'notes', label: 'Notes'},
              {id: 'favourites', label: 'Favourites'},
              {id: 'bookmarks', label: 'Bookmarks'},
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={collection === tab.id}
                onClick={() => onCollectionChange(tab.id)}
                className={`min-h-[38px] flex-1 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap shrink-0 md:flex-none ${
                  collection === tab.id
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {collection !== 'notes' && (
          <>
            {/* Symbol Search Quick Insert */}
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
              <span className="mr-1 shrink-0 text-xs text-[var(--text-muted)]">Symbols:</span>
              {SYMBOL_SHORTCUTS.map((sym) => (
                <button
                  key={sym}
                  type="button"
                  onClick={() => insertSymbol(sym)}
                  aria-label={`Search symbol ${sym}`}
                  className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 font-mono-data text-sm text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                >
                  {sym}
                </button>
              ))}
            </div>

            {/* Subject Segmented Tabs */}
            <div
              className="flex items-center gap-1.5 overflow-x-auto border-b border-[var(--border-hairline)] pb-3"
              role="tablist"
              aria-label="Select subject"
            >
              {SUBJECT_OPTIONS.map((subj) => {
                const active = selectedSubject === subj.id;
                return (
                  <button
                    key={subj.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSubjectChange(subj.id)}
                    className={`min-h-[42px] shrink-0 rounded-lg px-4 py-2 text-sm font-medium transition whitespace-nowrap ${
                      active
                        ? 'bg-[var(--bg-surface-alt)] text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]'
                        : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {subj.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </section>

      {collection === 'notes' ? (
        <section className="mt-6">
          <NotesSection
            notes={notes}
            searchQuery={searchQuery}
            composerOpen={composerOpen}
            onComposerOpenChange={setComposerOpen}
            onAddNote={onAddNote}
            onUpdateNote={onUpdateNote}
            onTogglePinNote={onTogglePinNote}
            onDeleteNote={onDeleteNote}
          />
          <footer className="mt-10 border-t border-[var(--border-hairline)] pt-6 text-xs leading-relaxed text-[var(--text-muted)]">
            All personal notes are saved locally on this device and remain available offline.
          </footer>
        </section>
      ) : (
        /* Main Two-Column Content */
        <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[240px_1fr]">
          <aside aria-label="Chapter navigation">
            <div className="lg:sticky lg:top-20">
              <h2 className="hidden text-xs font-medium tracking-wide text-[var(--text-muted)] lg:block">
                Chapters
              </h2>
              <div className="flex gap-1.5 overflow-x-auto pb-2 lg:mt-3 lg:flex-col lg:overflow-visible lg:pb-0">
                {chaptersForSubject.map((chapter) => {
                  const active = selectedChapter === chapter;
                  return (
                    <button
                      key={chapter}
                      type="button"
                      onClick={() => onChapterChange(chapter)}
                      className={`min-h-[40px] shrink-0 rounded-lg px-3 py-2 text-left text-sm transition whitespace-nowrap lg:w-full lg:whitespace-normal ${
                        active
                          ? 'bg-[var(--accent-soft)] font-medium text-[var(--accent-text)]'
                          : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {chapter}
                    </button>
                  );
                })}
              </div>
            </div>
          </aside>

          <div className="min-w-0 space-y-10">
            {groupedFormulas.length === 0 ? (
              <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center">
                <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  No matching formulas found
                </p>
                <p className="mt-2 text-sm text-[var(--text-secondary)]">
                  Try another keyword, remove a mathematical symbol, or reset your active filters.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    onCollectionChange('all');
                    onSubjectChange('all');
                    onChapterChange('All Chapters');
                  }}
                  className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-lg border border-[var(--border-strong)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-alt)]"
                >
                  Reset filters
                </button>
              </div>
            ) : (
            groupedFormulas.map(([groupTitle, entries]) => (
              <section key={groupTitle} className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-[var(--border-hairline)] pb-2">
                  <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                    {groupTitle}
                  </h2>
                  <span className="font-mono-data text-xs text-[var(--text-muted)]">
                    {entries.length} {entries.length === 1 ? 'item' : 'items'}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
                  {entries.map((entry) => {
                    const isFlipped = expandedIds.includes(entry.id);
                    const isFav = favourites.includes(entry.id);
                    const isBookmarked = bookmarks.includes(entry.id);
                    const isHighlighted = highlightedId === entry.id;
                    const shortExplanation =
                      entry.explanation.split(/(?<=\.)\s+/)[0] || entry.explanation;

                    return (
                      <div
                        key={entry.id}
                        id={`formula-${entry.id}`}
                        className="flashcard-scene"
                      >
                        <div
                          role="button"
                          tabIndex={0}
                          aria-pressed={isFlipped}
                          aria-label={`${entry.title} flashcard. Tap to ${isFlipped ? 'show formula' : 'show short explanation'}.`}
                          onClick={() => toggleExpand(entry.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              toggleExpand(entry.id);
                            }
                          }}
                          className={`flashcard-inner min-h-[210px] cursor-pointer rounded-2xl focus-visible:outline-none ${
                            isFlipped ? 'is-flipped' : ''
                          }`}
                        >
                          {/* FRONT: Formula */}
                          <article
                            className={`flashcard-face flashcard-front flex flex-col justify-between rounded-2xl border bg-[var(--bg-surface)] p-5 transition-colors ${
                              isHighlighted
                                ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                                : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div className="min-w-0">
                                <p className="text-xs text-[var(--text-muted)]">
                                  <span>{entry.topic}</span>
                                  <span aria-hidden="true"> · </span>
                                  <span className="font-mono-data">{entry.unit}</span>
                                </p>
                                <h3 className="font-display mt-1 text-base font-semibold text-[var(--text-primary)] sm:text-lg">
                                  {entry.title}
                                </h3>
                              </div>

                              <div className="flex shrink-0 items-center">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleFavourite(entry.id);
                                  }}
                                  aria-label={
                                    isFav
                                      ? `Remove ${entry.title} from favourites`
                                      : `Favourite ${entry.title}`
                                  }
                                  aria-pressed={isFav}
                                  className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg transition hover:bg-[var(--bg-surface-alt)] ${
                                    isFav
                                      ? 'text-amber-400'
                                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  <Star className="h-4 w-4" fill={isFav ? 'currentColor' : 'none'} />
                                </button>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onToggleBookmark(entry.id);
                                  }}
                                  aria-label={
                                    isBookmarked
                                      ? `Remove bookmark for ${entry.title}`
                                      : `Bookmark ${entry.title}`
                                  }
                                  aria-pressed={isBookmarked}
                                  className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg transition hover:bg-[var(--bg-surface-alt)] ${
                                    isBookmarked
                                      ? 'text-[var(--accent-text)]'
                                      : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                                  }`}
                                >
                                  <Bookmark
                                    className="h-4 w-4"
                                    fill={isBookmarked ? 'currentColor' : 'none'}
                                  />
                                </button>
                              </div>
                            </div>

                            <div className="my-3 overflow-x-auto rounded-xl bg-[var(--bg-surface-alt)] px-4 py-4">
                              <MathBlock latex={entry.latex} fallback={entry.plain} />
                            </div>

                            <div className="flex items-center justify-between gap-2 text-xs">
                              <span className="inline-flex items-center gap-1.5 font-medium text-[var(--accent-text)]">
                                <RotateCw className="h-3.5 w-3.5" />
                                <span>Tap card to flip</span>
                              </span>

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  void handleCopy(entry);
                                }}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2 font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)] whitespace-nowrap"
                              >
                                {copiedId === entry.id ? (
                                  <>
                                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                                    <span>Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="h-3.5 w-3.5" />
                                    <span>Copy</span>
                                  </>
                                )}
                              </button>
                            </div>
                          </article>

                          {/* BACK: Short Explanation & Key Symbols */}
                          <article
                            className={`flashcard-face flashcard-back flex flex-col justify-between rounded-2xl border bg-[var(--bg-surface-alt)] p-5 transition-colors ${
                              isHighlighted
                                ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]'
                                : 'border-[var(--accent)]/45'
                            }`}
                          >
                            <div className="space-y-3">
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <h3 className="font-display truncate text-sm font-semibold text-[var(--text-primary)]">
                                    {entry.title}
                                  </h3>
                                  <p className="font-mono-data mt-0.5 text-[11px] text-[var(--text-muted)]">
                                    Unit: {entry.unit}
                                  </p>
                                </div>
                                <span className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-[var(--accent-text)]">
                                  <RotateCw className="h-3 w-3" />
                                  <span>Back</span>
                                </span>
                              </div>

                              <p className="text-sm leading-snug text-[var(--text-primary)]">
                                {shortExplanation}
                              </p>

                              <div className="flex flex-wrap gap-x-3 gap-y-1.5 border-t border-[var(--border-hairline)] pt-2.5 text-xs">
                                {entry.symbols.map((sym) => (
                                  <span key={sym.symbol} className="text-[var(--text-secondary)]">
                                    <strong className="font-mono-data font-medium text-[var(--text-primary)]">
                                      {sym.symbol}
                                    </strong>{' '}
                                    = {sym.meaning}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-hairline)] pt-2.5">
                              <div className="flex flex-wrap gap-1.5">
                                {entry.relatedIds.slice(0, 2).map((relId) => {
                                  const rel = FORMULAS.find((f) => f.id === relId);
                                  if (!rel) return null;
                                  return (
                                    <button
                                      key={relId}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        jumpToFormula(relId);
                                      }}
                                      className="rounded-md border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                                    >
                                      {rel.title}
                                    </button>
                                  );
                                })}
                              </div>
                              <span className="text-[11px] text-[var(--text-muted)]">
                                Tap to return
                              </span>
                            </div>
                          </article>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            ))
          )}

          <footer className="border-t border-[var(--border-hairline)] pt-6 text-xs leading-relaxed text-[var(--text-muted)]">
            Study reference only. Standard classical and mathematical identities are curated for
            quick offline revision and are not represented as an officially endorsed examination
            syllabus.
          </footer>
        </div>
      </div>
      )}
    </div>
  );
}
