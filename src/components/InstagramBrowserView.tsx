import {
  ArrowLeft,
  Camera,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Hand,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Square,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import {FormEvent, useState} from 'react';
import {FORMULAS} from '../data/formulas';
import {useOnlineStatus} from '../hooks/usePWA';
import {GestureConfig, RecentTabEntry, SavedBookmarkLink} from '../types';
import {enforceSafeSearch, isAdultUrl, resolveSafeDestination} from '../utils/contentFilter';

interface InstagramBrowserViewProps {
  gestures: GestureConfig;
  pinnedOrder: [string, string, string];
  savedLinks: SavedBookmarkLink[];
  recentTabs: RecentTabEntry[];
  allowScreenshots: boolean;
  adultFilterEnabled: boolean;
  onUpdatePinnedOrder: (order: [string, string, string]) => void;
  onAddSavedLink: (label: string, url: string) => void;
  onRemoveSavedLink: (id: string) => void;
  onRecordRecentTab: (title: string, url: string) => void;
  onRemoveRecentTab: (id: string) => void;
  onClearRecentTabs: () => void;
  onToggleAllowScreenshots: (allow: boolean) => void;
  onToggleAdultFilter: (enabled: boolean) => void;
  onClearLocalData: () => Promise<boolean>;
  onReturnToFormulas: () => void;
  onExitBrowser: () => void;
  onBack: () => void;
  onOpenGestureSettings: () => void;
}

function isValidHttpsUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function formatTabTime(ts: number): string {
  try {
    return new Intl.DateTimeFormat(undefined, {
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(ts));
  } catch {
    return '';
  }
}

export function InstagramBrowserView({
  gestures,
  pinnedOrder,
  savedLinks,
  recentTabs,
  allowScreenshots,
  adultFilterEnabled,
  onUpdatePinnedOrder,
  onAddSavedLink,
  onRemoveSavedLink,
  onRecordRecentTab,
  onRemoveRecentTab,
  onClearRecentTabs,
  onToggleAllowScreenshots,
  onToggleAdultFilter,
  onClearLocalData,
  onReturnToFormulas,
  onExitBrowser,
  onBack,
  onOpenGestureSettings,
}: InstagramBrowserViewProps) {
  const isOnline = useOnlineStatus();
  const isNativeAndroid = Boolean(window.PhantomAndroidBridge?.openInstagram);

  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [isLoadingAction, setIsLoadingAction] = useState(false);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [searchOrUrl, setSearchOrUrl] = useState('');

  // Saved destination form
  const [newLabel, setNewLabel] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  // Sequence customization state
  const [step1, setStep1] = useState(pinnedOrder[0]);
  const [step2, setStep2] = useState(pinnedOrder[1]);
  const [step3, setStep3] = useState(pinnedOrder[2]);
  const [seqSaved, setSeqSaved] = useState(false);

  // Clear local data confirmation
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const handleOpenDestination = (rawUrl: string, label: string) => {
    if (!isValidHttpsUrl(rawUrl)) {
      setStatusNote('Only valid https:// links can be opened.');
      return;
    }

    if (adultFilterEnabled && isAdultUrl(rawUrl)) {
      setStatusNote('Blocked by 18+ / Adult Content Filter.');
      return;
    }

    const url = adultFilterEnabled ? enforceSafeSearch(rawUrl) : rawUrl;

    if (!isOnline) {
      setStatusNote(`You appear to be offline. Connect to the internet to open ${label}.`);
      return;
    }

    onRecordRecentTab(label, url);
    setIsLoadingAction(true);
    setStatusNote(null);

    if (isNativeAndroid && window.PhantomAndroidBridge?.openInstagram) {
      window.PhantomAndroidBridge.openInstagram(url);
      setStatusNote(`Loading ${label} inside PHANTOM’s native Android WebView.`);
      window.setTimeout(() => setIsLoadingAction(false), 600);
      return;
    }

    // Do not auto-launch Chrome or external apps from web/PWA fallback
    setIsLoadingAction(false);
    setStatusNote(
      `Inside the Android app, ${label} opens strictly inside PHANTOM’s native WebView. In a regular web browser, websites like Instagram block iframe embedding (X-Frame-Options/CSP), so PHANTOM does not automatically launch Chrome. Use the Copy button if you want to open it manually.`
    );
  };

  const handleSearchOrUrlSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchOrUrl.trim()) return;
    const target = resolveSafeDestination(searchOrUrl, adultFilterEnabled);
    if (target.blocked) {
      setStatusNote(target.reason ?? 'Blocked by 18+ / Adult Content Filter.');
      return;
    }
    handleOpenDestination(target.url, target.label);
  };

  const handleCopyLink = async (id: string, url: string, label: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLinkId(id);
      setStatusNote(`Copied ${label} link — you can paste it into a Chrome Incognito tab manually.`);
      window.setTimeout(() => setCopiedLinkId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      setStatusNote('Could not copy link automatically.');
    }
  };

  const handleAddLink = (e: FormEvent) => {
    e.preventDefault();
    const label = newLabel.trim();
    const url = newUrl.trim();
    if (!label) {
      setLinkError('Enter a label for the saved link.');
      return;
    }
    if (!isValidHttpsUrl(url)) {
      setLinkError('Enter a valid URL starting with https://');
      return;
    }
    setLinkError(null);
    onAddSavedLink(label, url);
    setNewLabel('');
    setNewUrl('');
  };

  const handleSaveSequence = (e: FormEvent) => {
    e.preventDefault();
    onUpdatePinnedOrder([step1, step2, step3]);
    setSeqSaved(true);
    window.setTimeout(() => setSeqSaved(false), 2000);
  };

  const handleReload = () => {
    setIsLoadingAction(true);
    setStatusNote('Browser environment refreshed.');
    window.setTimeout(() => setIsLoadingAction(false), 300);
  };

  const handleStop = () => {
    setIsLoadingAction(false);
    setStatusNote('Pending action stopped.');
  };

  const handleConfirmClear = async () => {
    await onClearLocalData();
    setShowClearConfirm(false);
    setStatusNote('Local data and saved caches cleared.');
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 pb-16 pt-6 sm:px-6 lg:px-8">
      {/* Control Header */}
      <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs text-[var(--text-muted)]">
              <span>{isNativeAndroid ? 'Android WebView Mode' : 'Web & PWA Browser Mode'}</span>
              <span aria-hidden="true"> · </span>
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </p>
            <h1 className="font-display mt-1 truncate text-xl font-semibold text-[var(--text-primary)] sm:text-2xl">
              Private Browser
            </h1>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Closing or locking returns directly to the Formula Sheet and clears this session view.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleReload}
              aria-label="Reload status"
              className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
            >
              <RefreshCw className={`h-4 w-4 ${isLoadingAction ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={handleStop}
              aria-label="Stop action"
              className="inline-flex min-h-[42px] min-w-[42px] items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
            >
              <Square className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--border-hairline)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-alt)] whitespace-nowrap"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back</span>
            </button>
            <button
              type="button"
              onClick={onReturnToFormulas}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Lock &amp; Return</span>
            </button>
            <button
              type="button"
              onClick={onExitBrowser}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)] whitespace-nowrap"
            >
              <span>Exit</span>
            </button>
          </div>
        </div>
      </section>

      {!isOnline && (
        <div className="mt-5 flex items-start gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-sm text-[var(--text-primary)]">
          <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-400" />
          <p>
            You are offline. External saved links require an active connection, while the Formula
            Sheet stays cached locally.
          </p>
        </div>
      )}

      {statusNote && (
        <p
          role="status"
          className="mt-5 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] px-4 py-3 text-sm text-[var(--text-primary)]"
        >
          {statusNote}
        </p>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[1.25fr_1fr]">
        {/* Left: Search / URL Bar + Saved Browser Destinations */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2">
              <Globe className="h-4 w-4 text-[var(--accent-text)]" />
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Browse Website or Search
              </h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              Enter any website address or search keywords to open directly inside PHANTOM’s
              isolated browser, separate from Chrome history.
            </p>
            <form onSubmit={handleSearchOrUrlSubmit} className="mt-3 flex flex-col gap-2 sm:flex-row">
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchOrUrl}
                  onChange={(e) => setSearchOrUrl(e.target.value)}
                  placeholder="Search the web or type wikipedia.org..."
                  aria-label="Search the web or enter website URL"
                  className="min-h-[44px] w-full rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] pl-9 pr-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!isOnline || !searchOrUrl.trim()}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
              >
                <span>Open</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </button>
            </form>
          </section>

          {/* Recent Tabs */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Clock className="h-4 w-4 text-[var(--accent-text)]" />
                <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                  Recent Tabs
                </h2>
              </div>
              {recentTabs.length > 0 && (
                <button
                  type="button"
                  onClick={onClearRecentTabs}
                  className="text-xs font-medium text-[var(--text-muted)] transition hover:text-red-400"
                >
                  Clear all
                </button>
              )}
            </div>

            {recentTabs.length === 0 ? (
              <p className="mt-2 text-xs text-[var(--text-muted)]">
                Websites you open inside PHANTOM appear here for quick re-entry. Clearing history
                also clears this list.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-[var(--border-hairline)]">
                {recentTabs.map((tab) => (
                  <div key={tab.id} className="flex items-center justify-between gap-2 py-2.5">
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={() => handleOpenDestination(tab.url, tab.title)}
                      className="min-w-0 flex-1 text-left transition hover:text-[var(--accent-text)] disabled:opacity-50"
                    >
                      <p className="truncate text-sm font-medium text-[var(--text-primary)]">
                        {tab.title}
                      </p>
                      <p className="font-mono-data truncate text-[11px] text-[var(--text-muted)]">
                        {tab.url}
                        {tab.visitedAt ? ` · ${formatTabTime(tab.visitedAt)}` : ''}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveRecentTab(tab.id)}
                      aria-label={`Remove ${tab.title} from recent tabs`}
                      className="inline-flex min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-lg text-[var(--text-muted)] transition hover:bg-[var(--bg-surface-alt)] hover:text-red-400"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
              Saved Destinations
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              {isNativeAndroid
                ? 'Links open inside PHANTOM’s isolated app-scoped Android WebView, separate from external apps.'
                : 'Instagram blocks iframe embedding through X-Frame-Options and CSP headers, so web browsers open it directly in a separate tab. For isolated app-scoped storage and native return gestures, use the Android WebView build.'}
            </p>

            <div className="mt-4 divide-y divide-[var(--border-hairline)]">
              {savedLinks.map((link) => (
                <div
                  key={link.id}
                  className="flex items-center justify-between gap-3 py-3"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-semibold text-[var(--text-primary)] truncate">
                      {link.label}
                    </p>
                    <p className="font-mono-data text-xs text-[var(--text-muted)] truncate">
                      {link.url}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleCopyLink(link.id, link.url, link.label)}
                      aria-label={`Copy ${link.label} link for Incognito`}
                      title="Copy link for Incognito tab"
                      className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-secondary)] transition hover:bg-[var(--bg-surface-alt)] hover:text-[var(--text-primary)]"
                    >
                      {copiedLinkId === link.id ? (
                        <Check className="h-4 w-4 text-emerald-400" />
                      ) : (
                        <Copy className="h-4 w-4" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={!isOnline}
                      onClick={() => handleOpenDestination(link.url, link.label)}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)] disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap"
                    >
                      <span>{isNativeAndroid ? 'Open in WebView' : 'Open'}</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </button>
                    {link.id !== 'link-primary' && (
                      <button
                        type="button"
                        onClick={() => onRemoveSavedLink(link.id)}
                        aria-label={`Remove ${link.label}`}
                        className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-lg border border-[var(--border-hairline)] text-[var(--text-muted)] transition hover:border-red-500/40 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={handleAddLink} className="mt-5 space-y-3 border-t border-[var(--border-hairline)] pt-4">
              <p className="text-xs font-medium text-[var(--text-secondary)]">Add saved link</p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  value={newLabel}
                  onChange={(e) => setNewLabel(e.target.value)}
                  placeholder="Label (e.g. Profile)"
                  className="min-h-[42px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
                <input
                  type="url"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="https://example.com"
                  className="min-h-[42px] rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] px-3 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>
              {linkError && <p className="text-xs text-red-400">{linkError}</p>}
              <button
                type="submit"
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-strong)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-alt)]"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Save link</span>
              </button>
            </form>
          </section>

          {/* 3-Formula Sequential Unlock Customizer */}
          <section className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--accent-text)]" />
              <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
                Unlock Sequence (3 Formulas)
              </h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
              On the Formula Sheet, flip these three flashcard formulas in exact order to open this
              page. Flipping any other card resets the sequence.
            </p>

            <form onSubmit={handleSaveSequence} className="mt-4 space-y-3">
              {[
                {label: 'Step 1', value: step1, setter: setStep1},
                {label: 'Step 2', value: step2, setter: setStep2},
                {label: 'Step 3', value: step3, setter: setStep3},
              ].map((row) => (
                <div key={row.label} className="space-y-1">
                  <label className="block text-xs font-medium text-[var(--text-muted)]">
                    {row.label}
                  </label>
                  <select
                    value={row.value}
                    onChange={(e) => row.setter(e.target.value)}
                    className="min-h-[42px] w-full rounded-lg border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] px-3 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  >
                    {FORMULAS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.subjectLabel} — {f.title}
                      </option>
                    ))}
                  </select>
                </div>
              ))}

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  className="inline-flex min-h-[42px] items-center justify-center rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-medium text-white transition hover:bg-[var(--accent-hover)]"
                >
                  Save sequence
                </button>
                {seqSaved && (
                  <span className="text-xs font-medium text-emerald-400">Sequence updated</span>
                )}
              </div>
            </form>
          </section>
        </div>

        {/* Right: Screen & Safety Controls, Gestures, Storage & Honest Boundaries */}
        <div className="space-y-4">
          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-[var(--text-primary)]">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-text)]" />
              <h3 className="font-display text-sm font-semibold">Screen &amp; Content Safety</h3>
            </div>

            <div className="mt-4 space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-[var(--text-primary)]">
                    <Camera className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
                    <span>Allow screenshots</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Enabled so you can take screenshots freely. Turn off to block screenshots and
                    Recents thumbnails on Android. Auto-lock on Recents stays active either way.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={allowScreenshots}
                  aria-label="Toggle allow screenshots"
                  onClick={() => onToggleAllowScreenshots(!allowScreenshots)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    allowScreenshots
                      ? 'bg-[var(--accent)]'
                      : 'bg-[var(--bg-surface-alt)] ring-1 ring-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      allowScreenshots ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="border-t border-[var(--border-hairline)] pt-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    18+ / Adult content filter
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Blocks known explicit domains/keywords and enforces SafeSearch. Cannot guarantee
                    blocking every image or video inside social platforms like Instagram.
                  </p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={adultFilterEnabled}
                  aria-label="Toggle 18+ content filter"
                  onClick={() => onToggleAdultFilter(!adultFilterEnabled)}
                  className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors ${
                    adultFilterEnabled
                      ? 'bg-[var(--accent)]'
                      : 'bg-[var(--bg-surface-alt)] ring-1 ring-[var(--border-strong)]'
                  }`}
                >
                  <span
                    className={`inline-block h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      adultFilterEnabled ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-[var(--text-primary)]">
              <Smartphone className="h-4 w-4 text-[var(--accent-text)]" />
              <h3 className="font-display text-sm font-semibold">Android Return Gestures</h3>
            </div>
            <dl className="mt-3 divide-y divide-[var(--border-hairline)] text-sm">
              <div className="flex items-center justify-between py-2">
                <dt className="text-[var(--text-secondary)]">Double Tap to Return</dt>
                <dd className="font-mono-data text-xs font-medium text-[var(--text-primary)]">
                  {gestures.doubleTapEnabled ? 'Enabled' : 'Disabled'}
                </dd>
              </div>
              <div className="flex items-center justify-between py-2">
                <dt className="text-[var(--text-secondary)]">Two-Finger Swipe Down</dt>
                <dd className="font-mono-data text-xs font-medium text-[var(--text-primary)]">
                  {gestures.twoFingerSwipeEnabled ? 'Enabled' : 'Disabled'}
                </dd>
              </div>
            </dl>
            <button
              type="button"
              onClick={onOpenGestureSettings}
              className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] px-4 py-2 text-xs font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-alt)]"
            >
              <Hand className="h-4 w-4" />
              <span>Configure Gesture Settings</span>
            </button>
          </div>

          <div className="rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
            <div className="flex items-center gap-2 text-[var(--text-primary)]">
              <ShieldAlert className="h-4 w-4 text-amber-400" />
              <h3 className="font-display text-sm font-semibold">Privacy &amp; Isolation Notes</h3>
            </div>
            <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
              <li>Inside the native Android app, Instagram and clicked links stay inside PHANTOM’s WebView and do not launch Chrome, Custom Tabs, or external Instagram apps.</li>
              <li>PHANTOM WebView storage and history remain separate from Chrome’s browsing history and storage.</li>
              <li>Switching views inside PHANTOM does not push new URLs to browser history.</li>
              <li>Browsing is never completely anonymous: Instagram, internet providers, Android, or device administrators may still retain records.</li>
            </ul>
            <button
              type="button"
              onClick={() => setShowClearConfirm(true)}
              className="mt-4 inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-red-500/40 px-4 py-2 text-xs font-medium text-red-400 transition hover:bg-red-500/10"
            >
              <Trash2 className="h-4 w-4" />
              <span>Clear local session data</span>
            </button>
          </div>
        </div>
      </div>

      {showClearConfirm && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-browser-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h3 id="clear-browser-title" className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Clear local data?
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              Removes local preferences, saved links, custom unlock order, and offline caches. Does
              not delete Instagram server-side sessions or account history.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowClearConfirm(false)}
                className="min-h-[44px] rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium text-[var(--text-primary)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmClear()}
                className="min-h-[44px] rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white"
              >
                Clear data
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
