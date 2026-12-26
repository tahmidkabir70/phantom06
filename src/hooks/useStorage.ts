import {useCallback, useEffect, useState} from 'react';
import {
  AppPreferences,
  DEFAULT_GESTURE_CONFIG,
  DEFAULT_PINNED_ORDER,
  DEFAULT_PREFERENCES,
  DEFAULT_SAVED_LINKS,
  GestureConfig,
  SavedBookmarkLink,
} from '../types';

const STORAGE_KEY = 'phantom_study_prefs_v1';

function readStoredPreferences(): AppPreferences {
  if (typeof window === 'undefined') return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PREFERENCES;
    const parsed = JSON.parse(raw) as Partial<AppPreferences>;
    const order =
      Array.isArray(parsed.pinnedOrder) && parsed.pinnedOrder.length === 3
        ? ([parsed.pinnedOrder[0], parsed.pinnedOrder[1], parsed.pinnedOrder[2]] as [
            string,
            string,
            string,
          ])
        : DEFAULT_PINNED_ORDER;

    return {
      ...DEFAULT_PREFERENCES,
      ...parsed,
      favourites: Array.isArray(parsed.favourites)
        ? parsed.favourites
        : DEFAULT_PREFERENCES.favourites,
      bookmarks: Array.isArray(parsed.bookmarks)
        ? parsed.bookmarks
        : DEFAULT_PREFERENCES.bookmarks,
      pinnedOrder: order,
      savedLinks: Array.isArray(parsed.savedLinks) && parsed.savedLinks.length > 0
        ? parsed.savedLinks
        : DEFAULT_SAVED_LINKS,
      gestures: {
        ...DEFAULT_GESTURE_CONFIG,
        ...(parsed.gestures ?? {}),
      },
    };
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function usePreferences() {
  const [prefs, setPrefs] = useState<AppPreferences>(readStoredPreferences);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
      setStorageError(null);
    } catch {
      setStorageError('Local storage is unavailable or full. Changes apply for this session only.');
    }
  }, [prefs]);

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.theme === 'light') {
      root.classList.remove('dark');
      root.removeAttribute('data-theme');
    } else if (prefs.theme === 'graphite') {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'graphite');
    } else {
      root.classList.add('dark');
      root.setAttribute('data-theme', 'obsidian');
    }

    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute(
        'content',
        prefs.theme === 'light' ? '#f5f7fa' : prefs.theme === 'graphite' ? '#0e1116' : '#07080a'
      );
    }
  }, [prefs.theme]);

  useEffect(() => {
    const root = document.documentElement;
    if (prefs.reducedMotion) {
      root.classList.add('reduced-motion');
    } else {
      root.classList.remove('reduced-motion');
    }
  }, [prefs.reducedMotion]);

  const updatePrefs = useCallback((patch: Partial<AppPreferences>) => {
    setPrefs((prev) => ({...prev, ...patch}));
  }, []);

  const updateGestures = useCallback((patch: Partial<GestureConfig>) => {
    setPrefs((prev) => ({
      ...prev,
      gestures: {...prev.gestures, ...patch},
    }));
  }, []);

  const resetGestures = useCallback(() => {
    setPrefs((prev) => ({
      ...prev,
      gestures: {...DEFAULT_GESTURE_CONFIG},
    }));
  }, []);

  const updatePinnedOrder = useCallback((order: [string, string, string]) => {
    setPrefs((prev) => ({
      ...prev,
      pinnedOrder: order,
    }));
  }, []);

  const addSavedLink = useCallback((label: string, url: string) => {
    const newItem: SavedBookmarkLink = {
      id: `link-${Date.now()}`,
      label: label.trim(),
      url: url.trim(),
    };
    setPrefs((prev) => ({
      ...prev,
      savedLinks: [...prev.savedLinks, newItem],
    }));
  }, []);

  const removeSavedLink = useCallback((id: string) => {
    setPrefs((prev) => ({
      ...prev,
      savedLinks: prev.savedLinks.filter((item) => item.id !== id),
    }));
  }, []);

  const toggleFavourite = useCallback((id: string) => {
    setPrefs((prev) => {
      const exists = prev.favourites.includes(id);
      return {
        ...prev,
        favourites: exists
          ? prev.favourites.filter((item) => item !== id)
          : [...prev.favourites, id],
      };
    });
  }, []);

  const toggleBookmark = useCallback((id: string) => {
    setPrefs((prev) => {
      const exists = prev.bookmarks.includes(id);
      return {
        ...prev,
        bookmarks: exists
          ? prev.bookmarks.filter((item) => item !== id)
          : [...prev.bookmarks, id],
      };
    });
  }, []);

  const saveScrollPosition = useCallback((pos: number) => {
    const safePos = Math.max(0, Math.round(pos));
    setPrefs((prev) => (prev.scrollPosition === safePos ? prev : {...prev, scrollPosition: safePos}));
  }, []);

  const clearBrowsingHistory = useCallback(() => {
    try {
      window.sessionStorage.clear();
      if (window.PhantomAndroidBridge?.clearHistory) {
        window.PhantomAndroidBridge.clearHistory();
      }
      setStorageError(null);
      return true;
    } catch {
      setStorageError('Unable to clear browsing history entries.');
      return false;
    }
  }, []);

  const clearCacheOnly = useCallback(async () => {
    try {
      if ('caches' in window) {
        const names = await window.caches.keys();
        await Promise.all(names.map((name) => window.caches.delete(name)));
      }
      if (window.PhantomAndroidBridge?.clearCache) {
        window.PhantomAndroidBridge.clearCache();
      }
      setStorageError(null);
      return true;
    } catch {
      setStorageError('Unable to clear cached resources.');
      return false;
    }
  }, []);

  const clearAllLocalData = useCallback(async () => {
    try {
      window.localStorage.clear();
      window.sessionStorage.clear();
      if ('caches' in window) {
        const names = await window.caches.keys();
        await Promise.all(names.map((name) => window.caches.delete(name)));
      }
      if (window.PhantomAndroidBridge?.clearWebsiteData) {
        window.PhantomAndroidBridge.clearWebsiteData();
      }
      setPrefs(DEFAULT_PREFERENCES);
      setStorageError(null);
      return true;
    } catch {
      setStorageError('Unable to clear all browser storage entries.');
      return false;
    }
  }, []);

  return {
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
    saveScrollPosition,
    clearBrowsingHistory,
    clearCacheOnly,
    clearAllLocalData,
  };
}
