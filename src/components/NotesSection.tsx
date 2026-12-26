import {Check, Copy, Edit3, Pin, Plus, Trash2, X} from 'lucide-react';
import {FormEvent, useMemo, useState} from 'react';
import {NoteCategory, StudyNote} from '../types';

export const NOTE_CATEGORIES: {id: NoteCategory; label: string}[] = [
  {id: 'general', label: 'General'},
  {id: 'physics', label: 'Physics'},
  {id: 'general-math', label: 'General Math'},
  {id: 'higher-math', label: 'Higher Math'},
  {id: 'todo', label: 'To-do'},
  {id: 'personal', label: 'Personal'},
];

const CATEGORY_LABELS: Record<NoteCategory, string> = {
  general: 'General',
  physics: 'Physics',
  'general-math': 'General Math',
  'higher-math': 'Higher Math',
  todo: 'To-do',
  personal: 'Personal',
};

function formatTimestamp(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

interface NotesSectionProps {
  notes: StudyNote[];
  searchQuery: string;
  composerOpen: boolean;
  onComposerOpenChange: (open: boolean) => void;
  onAddNote: (title: string, content: string, category: NoteCategory) => void;
  onUpdateNote: (
    id: string,
    patch: Partial<Pick<StudyNote, 'title' | 'content' | 'category' | 'pinned'>>
  ) => void;
  onTogglePinNote: (id: string) => void;
  onDeleteNote: (id: string) => void;
}

export function NotesSection({
  notes,
  searchQuery,
  composerOpen,
  onComposerOpenChange,
  onAddNote,
  onUpdateNote,
  onTogglePinNote,
  onDeleteNote,
}: NotesSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<'all' | NoteCategory>('all');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftContent, setDraftContent] = useState('');
  const [draftCategory, setDraftCategory] = useState<NoteCategory>('general');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const openNewComposer = () => {
    setEditingNoteId(null);
    setDraftTitle('');
    setDraftContent('');
    setDraftCategory(selectedCategory === 'all' ? 'general' : selectedCategory);
    onComposerOpenChange(true);
  };

  const openEditComposer = (note: StudyNote) => {
    setEditingNoteId(note.id);
    setDraftTitle(note.title);
    setDraftContent(note.content);
    setDraftCategory(note.category);
    onComposerOpenChange(true);
  };

  const closeComposer = () => {
    setEditingNoteId(null);
    setDraftTitle('');
    setDraftContent('');
    onComposerOpenChange(false);
  };

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!draftTitle.trim() && !draftContent.trim()) return;

    if (editingNoteId) {
      onUpdateNote(editingNoteId, {
        title: draftTitle,
        content: draftContent,
        category: draftCategory,
      });
    } else {
      onAddNote(draftTitle, draftContent, draftCategory);
    }
    closeComposer();
  };

  const handleCopy = async (note: StudyNote) => {
    try {
      const payload = note.title ? `${note.title}\n\n${note.content}` : note.content;
      await navigator.clipboard.writeText(payload);
      setCopiedId(note.id);
      window.setTimeout(() => setCopiedId((curr) => (curr === note.id ? null : curr)), 1800);
    } catch {
      setCopiedId(null);
    }
  };

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...notes]
      .filter((note) => {
        if (selectedCategory !== 'all' && note.category !== selectedCategory) return false;
        if (!q) return true;
        return (
          note.title.toLowerCase().includes(q) ||
          note.content.toLowerCase().includes(q) ||
          CATEGORY_LABELS[note.category].toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        return b.updatedAt - a.updatedAt;
      });
  }, [notes, selectedCategory, searchQuery]);

  const draftWords = draftContent.trim() ? draftContent.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      {/* Category Filter Row + New Note Action */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Filter notes by category"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'all'}
            onClick={() => setSelectedCategory('all')}
            className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-[var(--bg-surface-alt)] text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
            }`}
          >
            All ({notes.length})
          </button>
          {NOTE_CATEGORIES.map((cat) => {
            const count = notes.filter((n) => n.category === cat.id).length;
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(cat.id)}
                className={`min-h-[38px] shrink-0 rounded-lg px-3 py-1.5 text-xs font-medium transition whitespace-nowrap ${
                  active
                    ? 'bg-[var(--bg-surface-alt)] text-[var(--text-primary)] ring-1 ring-[var(--border-strong)]'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]'
                }`}
              >
                {cat.label}
                {count > 0 ? ` (${count})` : ''}
              </button>
            );
          })}
        </div>

        {!composerOpen && (
          <button
            type="button"
            onClick={openNewComposer}
            className="inline-flex min-h-[42px] shrink-0 items-center justify-center gap-2 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] whitespace-nowrap"
          >
            <Plus className="h-4 w-4" />
            <span>New note</span>
          </button>
        )}
      </div>

      {/* Inline Note Composer / Editor */}
      {composerOpen && (
        <form
          onSubmit={handleSave}
          className="rounded-2xl border border-[var(--accent)]/60 bg-[var(--bg-surface)] p-5 shadow-sm animate-phantom-enter"
        >
          <div className="flex items-center justify-between gap-3">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              {editingNoteId ? 'Edit note' : 'Add a note'}
            </h2>
            <button
              type="button"
              onClick={closeComposer}
              aria-label="Close note editor"
              className="inline-flex min-h-[36px] min-w-[36px] items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_180px]">
            <input
              type="text"
              value={draftTitle}
              onChange={(e) => setDraftTitle(e.target.value)}
              placeholder="Title (optional)"
              aria-label="Note title"
              className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] px-3.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
            />
            <select
              value={draftCategory}
              onChange={(e) => setDraftCategory(e.target.value as NoteCategory)}
              aria-label="Note category"
              className="min-h-[44px] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              {NOTE_CATEGORIES.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            value={draftContent}
            onChange={(e) => setDraftContent(e.target.value)}
            rows={6}
            placeholder="Write anything — class notes, derivations, reminders, lists, or personal thoughts..."
            aria-label="Note content"
            className="mt-3 w-full resize-y rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] px-3.5 py-3 text-sm leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <span className="font-mono-data text-xs text-[var(--text-muted)]">
              {draftWords} {draftWords === 1 ? 'word' : 'words'} · {draftContent.length} chars · Stored offline on device
            </span>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={closeComposer}
                className="min-h-[42px] rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-alt)]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={!draftTitle.trim() && !draftContent.trim()}
                className="min-h-[42px] rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {editingNoteId ? 'Save changes' : 'Save note'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Notes Grid */}
      {filteredNotes.length === 0 ? (
        <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-6 py-12 text-center">
          <p className="font-display text-lg font-semibold text-[var(--text-primary)]">
            {notes.length === 0 ? 'No notes yet' : 'No matching notes found'}
          </p>
          <p className="mt-2 text-sm text-[var(--text-secondary)]">
            {notes.length === 0
              ? 'Save class notes, quick reminders, checklists, or any personal text offline right inside your Formula Sheet.'
              : 'Try another search keyword or switch to a different category.'}
          </p>
          {notes.length === 0 && !composerOpen && (
            <button
              type="button"
              onClick={openNewComposer}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-medium text-white transition hover:bg-[var(--accent-hover)]"
            >
              <Plus className="h-4 w-4" />
              <span>Create your first note</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredNotes.map((note) => (
            <article
              key={note.id}
              className={`flex flex-col rounded-2xl border bg-[var(--bg-surface)] p-5 transition-colors ${
                note.pinned
                  ? 'border-[var(--accent)]/60'
                  : 'border-[var(--border-hairline)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs text-[var(--text-muted)]">
                    <span>{CATEGORY_LABELS[note.category]}</span>
                    {note.updatedAt > 0 && (
                      <>
                        <span aria-hidden="true"> · </span>
                        <span className="font-mono-data">{formatTimestamp(note.updatedAt)}</span>
                      </>
                    )}
                  </p>
                  <h3 className="font-display mt-1 truncate text-base font-semibold text-[var(--text-primary)]">
                    {note.title}
                  </h3>
                </div>

                <div className="flex shrink-0 items-center">
                  <button
                    type="button"
                    onClick={() => onTogglePinNote(note.id)}
                    aria-label={note.pinned ? `Unpin ${note.title}` : `Pin ${note.title}`}
                    aria-pressed={note.pinned}
                    className={`inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg transition hover:bg-[var(--bg-surface-alt)] ${
                      note.pinned
                        ? 'text-[var(--accent-text)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    <Pin className="h-4 w-4" fill={note.pinned ? 'currentColor' : 'none'} />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditComposer(note)}
                    aria-label={`Edit ${note.title}`}
                    className="inline-flex min-h-[38px] min-w-[38px] items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
                  >
                    <Edit3 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              {note.content && (
                <p className="mt-3 flex-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-[var(--text-secondary)]">
                  {note.content}
                </p>
              )}

              <div className="mt-4 flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                <button
                  type="button"
                  onClick={() => void handleCopy(note)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
                >
                  {copiedId === note.id ? (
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

                {confirmDeleteId === note.id ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="min-h-[34px] rounded-lg px-2.5 text-xs font-medium text-[var(--text-secondary)] hover:bg-[var(--bg-surface-alt)]"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteNote(note.id);
                        setConfirmDeleteId(null);
                      }}
                      className="min-h-[34px] rounded-lg bg-red-600 px-2.5 text-xs font-medium text-white hover:bg-red-500"
                    >
                      Delete
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDeleteId(note.id)}
                    aria-label={`Delete ${note.title}`}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg px-2 text-xs font-medium text-[var(--text-muted)] transition hover:bg-red-500/10 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete</span>
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
