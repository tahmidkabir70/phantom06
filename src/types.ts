export type ScreenId =
  | 'formulas'
  | 'transition'
  | 'browser'
  | 'settings'
  | 'gestures'
  | 'about';

declare global {
  interface Window {
    PhantomAndroidBridge?: {
      openInstagram?: (url: string) => void;
      returnToFormulas?: () => void;
      exitBrowser?: () => void;
      clearHistory?: () => void;
      clearCache?: () => void;
      clearWebsiteData?: () => void;
      setProtectedView?: (isProtected: boolean) => void;
      setAllowScreenshots?: (allow: boolean) => void;
      setAdultFilterEnabled?: (enabled: boolean) => void;
      isNativeWebView?: () => boolean;
    };
    __phantomResetView?: () => void;
    __phantomRecordRecentTab?: (title: string, url: string) => void;
  }
}

export type SubjectId =
  | 'all'
  | 'physics'
  | 'general-math'
  | 'higher-math';

export type ThemeMode = 'obsidian' | 'graphite' | 'light';

export type CollectionFilter = 'all' | 'favourites' | 'bookmarks' | 'notes';

export type NoteCategory =
  | 'general'
  | 'physics'
  | 'general-math'
  | 'higher-math'
  | 'todo'
  | 'personal';

export interface StudyNote {
  id: string;
  title: string;
  content: string;
  category: NoteCategory;
  pinned: boolean;
  updatedAt: number;
}

export interface RecentTabEntry {
  id: string;
  title: string;
  url: string;
  visitedAt: number;
}

export interface SymbolDefinition {
  symbol: string;
  meaning: string;
  unit?: string;
}

export interface FormulaEntry {
  id: string;
  subject: Exclude<SubjectId, 'all'>;
  subjectLabel: string;
  chapter: string;
  topic: string;
  title: string;
  latex: string;
  plain: string;
  explanation: string;
  symbols: SymbolDefinition[];
  unit: string;
  relatedIds: string[];
}

export interface GestureConfig {
  doubleTapEnabled: boolean;
  twoFingerSwipeEnabled: boolean;
  doubleTapTimeoutMs: number;
  swipeMinDistancePx: number;
}

export interface SavedBookmarkLink {
  id: string;
  label: string;
  url: string;
}

export interface AppPreferences {
  theme: ThemeMode;
  reducedMotion: boolean;
  lastSubject: SubjectId;
  lastChapter: string;
  scrollPosition: number;
  favourites: string[];
  bookmarks: string[];
  notes: StudyNote[];
  recentTabs: RecentTabEntry[];
  allowScreenshots: boolean;
  adultFilterEnabled: boolean;
  gestures: GestureConfig;
  // Neutral field name holding the 3-formula ordered opening sequence
  pinnedOrder: [string, string, string];
  savedLinks: SavedBookmarkLink[];
}

export const DEFAULT_PINNED_ORDER: [string, string, string] = [
  'phys-thermal-linear',
  'gmath-quad-formula',
  'hmath-calc-deriv',
];

export const DEFAULT_SAVED_LINKS: SavedBookmarkLink[] = [
  {
    id: 'link-primary',
    label: 'Instagram',
    url: 'https://www.instagram.com/',
  },
];

export const DEFAULT_GESTURE_CONFIG: GestureConfig = {
  doubleTapEnabled: true,
  twoFingerSwipeEnabled: true,
  doubleTapTimeoutMs: 280,
  swipeMinDistancePx: 140,
};

export const DEFAULT_PREFERENCES: AppPreferences = {
  theme: 'obsidian',
  reducedMotion: false,
  lastSubject: 'all',
  lastChapter: 'All Chapters',
  scrollPosition: 0,
  favourites: ['phys-thermal-linear', 'gmath-quad-formula'],
  bookmarks: ['hmath-calc-deriv'],
  notes: [],
  recentTabs: [],
  allowScreenshots: true,
  adultFilterEnabled: true,
  gestures: DEFAULT_GESTURE_CONFIG,
  pinnedOrder: DEFAULT_PINNED_ORDER,
  savedLinks: DEFAULT_SAVED_LINKS,
};
