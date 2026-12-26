import {ChevronRight, History, HardDrive, Info, Shield, Trash2} from 'lucide-react';
import {useEffect, useState} from 'react';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWA';
import {AppPreferences, ThemeMode} from '../types';
import {InstallButton} from './InstallButton';

interface SettingsViewProps {
  prefs: AppPreferences;
  storageError: string | null;
  onUpdatePrefs: (patch: Partial<AppPreferences>) => void;
  onClearHistory: () => boolean;
  onClearCache: () => Promise<boolean>;
  onClearLocalData: () => Promise<boolean>;
  onOpenAbout: () => void;
}

type ClearAction = 'history' | 'cache' | 'website-data' | null;

function measureLocalStorageBytes(): {keys: number; bytes: number} {
  try {
    let bytes = 0;
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i) ?? '';
      const val = window.localStorage.getItem(key) ?? '';
      bytes += (key.length + val.length) * 2;
    }
    return {keys: window.localStorage.length, bytes};
  } catch {
    return {keys: 0, bytes: 0};
  }
}

export function SettingsView({
  prefs,
  storageError,
  onUpdatePrefs,
  onClearHistory,
  onClearCache,
  onClearLocalData,
  onOpenAbout,
}: SettingsViewProps) {
  const isOnline = useOnlineStatus();
  const {swReady} = usePWAInstall();
  const isNativeAndroid = Boolean(window.PhantomAndroidBridge?.isNativeWebView?.());

  const [cacheCount, setCacheCount] = useState<number>(0);
  const [storageInfo, setStorageInfo] = useState<{keys: number; bytes: number}>({
    keys: 0,
    bytes: 0,
  });
  const [pendingAction, setPendingAction] = useState<ClearAction>(null);
  const [clearFeedback, setClearFeedback] = useState<string | null>(null);

  const refreshStorageMetrics = async () => {
    setStorageInfo(measureLocalStorageBytes());
    try {
      if ('caches' in window) {
        const names = await window.caches.keys();
        setCacheCount(names.length);
      }
    } catch {
      setCacheCount(0);
    }
  };

  useEffect(() => {
    void refreshStorageMetrics();
  }, [prefs]);

  const handleConfirmAction = async () => {
    const action = pendingAction;
    setPendingAction(null);

    if (action === 'history') {
      const ok = onClearHistory();
      setClearFeedback(
        ok
          ? isNativeAndroid
            ? 'PHANTOM WebView browsing history, form data, and session state cleared. Your login cookies remain intact.'
            : 'Session history cleared for this tab. Chrome’s own browser history is not accessible or altered by this web app.'
          : 'Unable to clear browsing history.'
      );
      return;
    }

    if (action === 'cache') {
      const ok = await onClearCache();
      await refreshStorageMetrics();
      setClearFeedback(
        ok
          ? isNativeAndroid
            ? 'PHANTOM WebView cache and offline app caches cleared. Login cookies remain intact.'
            : 'Offline app caches cleared. Login cookies in external browsers are unaffected.'
          : 'Unable to clear cached resources.'
      );
      return;
    }

    if (action === 'website-data') {
      const ok = await onClearLocalData();
      await refreshStorageMetrics();
      setClearFeedback(
        ok
          ? isNativeAndroid
            ? 'PHANTOM WebView cookies, website data, cache, history, and local preferences cleared.'
            : 'Local preferences, session storage, and offline caches cleared.'
          : 'Some storage entries could not be cleared in this environment.'
      );
    }
  };

  const themes: {id: ThemeMode; label: string; description: string}[] = [
    {id: 'obsidian', label: 'Obsidian Black', description: 'Deep pure black canvas with metallic silver type'},
    {id: 'graphite', label: 'Dark Graphite', description: 'Lower-contrast charcoal surface for extended reading'},
    {id: 'light', label: 'Daylight Light', description: 'Bright neutral surface for outdoor legibility'},
  ];

  const modalCopy: Record<Exclude<ClearAction, null>, {title: string; body: string; cta: string}> = {
    history: {
      title: 'Clear WebView browsing history?',
      body: 'Removes PHANTOM’s internal WebView back/forward browsing history, form autofill entries, and temporary session storage. Your login cookies remain intact. Cannot remove Chrome’s history or records retained by websites, ISPs, Android, or device administrators.',
      cta: 'Clear history',
    },
    cache: {
      title: 'Clear cache?',
      body: 'Removes temporarily cached pages, images, scripts, and offline caches stored by PHANTOM. Your login cookies and saved preferences remain intact. Cannot erase server-side or network records.',
      cta: 'Clear cache',
    },
    'website-data': {
      title: 'Clear website data & cookies?',
      body: 'Removes PHANTOM’s app-scoped WebView cookies, localStorage, WebStorage, cache, browsing history, saved notes, and preferences. This signs you out of websites inside PHANTOM only and cannot revoke server-side sessions or erase records held by external websites, ISPs, Android, or device administrators.',
      cta: 'Clear website data',
    },
  };

  return (
    <div className="mx-auto w-full max-w-4xl px-4 pb-28 pt-6 sm:px-6 lg:px-8 lg:pb-16">
      <header className="border-b border-[var(--border-hairline)] pb-6">
        <h1 className="font-display text-2xl font-semibold text-[var(--text-primary)] sm:text-3xl">
          Settings
        </h1>
        <p className="mt-2 text-sm text-[var(--text-secondary)]">
          Customize reading appearance, motion preferences, offline installation, and privacy &amp;
          session storage.
        </p>
      </header>

      {storageError && (
        <div className="mt-6 rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 text-sm text-[var(--text-primary)]">
          {storageError}
        </div>
      )}

      {/* Theme Selection */}
      <section className="mt-6 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">Theme</h2>
        <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {themes.map((t) => {
            const active = prefs.theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onUpdatePrefs({theme: t.id})}
                aria-pressed={active}
                className={`rounded-xl border p-4 text-left transition ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] hover:border-[var(--border-strong)]'
                }`}
              >
                <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  {t.label}
                </p>
                <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {t.description}
                </p>
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex items-start justify-between gap-4 border-t border-[var(--border-hairline)] pt-5">
          <div>
            <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
              Reduced motion
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
              Minimizes interface animations for reading comfort and battery efficiency.
            </p>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={prefs.reducedMotion}
            aria-label="Toggle reduced motion"
            onClick={() => onUpdatePrefs({reducedMotion: !prefs.reducedMotion})}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors ${
              prefs.reducedMotion
                ? 'bg-[var(--accent)]'
                : 'bg-[var(--bg-surface-alt)] ring-1 ring-[var(--border-strong)]'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 rounded-full bg-white shadow transition-transform ${
                prefs.reducedMotion ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>
      </section>

      {/* Privacy & Session Section */}
      <section
        id="privacy-session"
        className="mt-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5"
      >
        <div className="flex items-center gap-2">
          <Shield className="h-4 w-4 text-[var(--accent-text)]" />
          <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
            Privacy &amp; Session
          </h2>
        </div>

        <p className="mt-2 text-xs leading-relaxed text-[var(--text-secondary)]">
          {isNativeAndroid
            ? 'PHANTOM runs inside its own app-scoped Android WebView storage, kept separate from Chrome’s browsing history, cookies, and cache.'
            : 'Inside the Android app, PHANTOM stores WebView data separately from Chrome. In a standard web browser, Chrome manages its own history and storage independently.'}
        </p>

        <dl className="mt-4 divide-y divide-[var(--border-hairline)] text-sm">
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-[var(--text-secondary)]">Stored local preferences</dt>
            <dd className="font-mono-data text-xs text-[var(--text-primary)]">
              {storageInfo.keys} keys · {(storageInfo.bytes / 1024).toFixed(2)} KB
            </dd>
          </div>
          <div className="flex items-center justify-between py-2.5">
            <dt className="text-[var(--text-secondary)]">Offline caches</dt>
            <dd className="font-mono-data text-xs text-[var(--text-primary)]">
              {cacheCount} active
            </dd>
          </div>
        </dl>

        {/* Individual Clear Controls with Clear Explanations */}
        <div className="mt-5 divide-y divide-[var(--border-hairline)] rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)]">
          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <History className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Browsing history
                </h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Removes PHANTOM WebView’s internal back/forward history and form autofill entries.
                Keeps login cookies intact. Does not remove Chrome history.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingAction('history')}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] whitespace-nowrap"
            >
              Clear history
            </button>
          </div>

          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <HardDrive className="h-4 w-4 shrink-0 text-[var(--text-secondary)]" />
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Cache
                </h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Removes temporary WebView cached files, images, and offline resource caches. Keeps
                login cookies and saved preferences intact.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingAction('cache')}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition hover:border-[var(--accent)] whitespace-nowrap"
            >
              Clear cache
            </button>
          </div>

          <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <Trash2 className="h-4 w-4 shrink-0 text-red-400" />
                <h3 className="font-display text-sm font-semibold text-[var(--text-primary)]">
                  Website data &amp; cookies
                </h3>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                Removes app-scoped cookies, localStorage, WebStorage, cache, browsing history, and
                local preferences. Signs you out of websites inside PHANTOM only.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setPendingAction('website-data')}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg border border-red-500/40 bg-[var(--bg-surface)] px-3.5 py-1.5 text-xs font-medium text-red-400 transition hover:bg-red-500/10 whitespace-nowrap"
            >
              Clear website data
            </button>
          </div>
        </div>

        {/* Honest Non-Anonymity & External Records Notice */}
        <p className="mt-4 text-xs leading-relaxed text-[var(--text-muted)]">
          What clearing cannot remove: clearing local PHANTOM data does not make browsing
          completely anonymous. External websites and services, internet service providers, the
          Android operating system, or device/network administrators may still retain connection,
          account, or activity records.
        </p>

        {clearFeedback && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-[var(--border-hairline)] bg-[var(--bg-surface-alt)] px-4 py-3 text-xs text-[var(--text-primary)]"
          >
            {clearFeedback}
          </p>
        )}
      </section>

      {/* About Link */}
      <section className="mt-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)]">
        <button
          type="button"
          onClick={onOpenAbout}
          className="flex min-h-[68px] w-full items-center justify-between gap-4 p-5 text-left transition hover:bg-[var(--bg-surface-alt)] rounded-2xl"
        >
          <div className="flex items-center gap-3.5">
            <Info className="h-5 w-5 shrink-0 text-[var(--text-secondary)]" />
            <div>
              <p className="font-display text-sm font-semibold text-[var(--text-primary)]">
                About PHANTOM
              </p>
              <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                Version, math rendering engine, and offline architecture
              </p>
            </div>
          </div>
          <ChevronRight className="h-5 w-5 shrink-0 text-[var(--text-muted)]" />
        </button>
      </section>

      {/* Offline & PWA */}
      <section className="mt-5 rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5">
        <h2 className="font-display text-base font-semibold text-[var(--text-primary)]">
          Offline &amp; Installation
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-[var(--text-secondary)]">
          Connectivity: {isOnline ? 'Online' : 'Offline'} · Offline cache:{' '}
          {swReady ? 'Ready' : 'Initializing'}
        </p>
        <div className="mt-4">
          <InstallButton variant="card" />
        </div>
      </section>

      {pendingAction && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="clear-data-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-6">
            <h3 id="clear-data-title" className="font-display text-lg font-semibold text-[var(--text-primary)]">
              {modalCopy[pendingAction].title}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--text-secondary)]">
              {modalCopy[pendingAction].body}
            </p>
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPendingAction(null)}
                className="min-h-[44px] rounded-lg border border-[var(--border-hairline)] px-4 py-2 text-sm font-medium text-[var(--text-primary)] transition hover:bg-[var(--bg-surface-alt)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmAction()}
                className={`min-h-[44px] rounded-lg px-4 py-2 text-sm font-medium text-white transition ${
                  pendingAction === 'website-data'
                    ? 'bg-red-600 hover:bg-red-500'
                    : 'bg-[var(--accent)] hover:bg-[var(--accent-hover)]'
                }`}
              >
                {modalCopy[pendingAction].cta}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
