import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { getPreferences, updatePreferences } from '../api/preferencesApi';
import { useAuth } from './AuthContext';

const ReaderPreferencesContext = createContext(null);

// Applied as CSS `filter` on the page image. `invert` simulates dark paper but softens edges;
// contrast/brightness tweaks keep body text more legible on raster PDFs.
const THEME_FILTERS = {
  light: 'none',
  dark: 'invert(1) hue-rotate(180deg) contrast(1.1) brightness(1.04)',
  sepia: 'sepia(0.35) brightness(0.98) contrast(1.06)',
  cream: 'sepia(0.18) brightness(1.06) contrast(1.03)',
  forest: 'invert(1) hue-rotate(90deg) brightness(1.02) contrast(1.08)',
};

const THEME_BACKGROUNDS = {
  light: 'bg-gray-100',
  dark: 'bg-gray-900',
  sepia: 'bg-amber-50',
  cream: 'bg-orange-50',
  forest: 'bg-emerald-950',
};

const FONT_SIZE_ZOOM = {
  small: 0.75,
  medium: 1.0,
  large: 1.25,
  xlarge: 1.5,
};

const LOCAL_STORAGE_KEY = 'readerPreferences';

const DEFAULT_PREFS = {
  readerTheme: 'cream',
  fontSize: 'large',
  fontFamily: 'default',
  brightness: 100,
  ttsVoice: '',
  ttsSpeed: 1.0,
  ttsLanguage: 'en-IN',
  readingDirection: 'ltr',
};

export const ReaderPreferencesProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [prefs, setPrefs] = useState(() => {
    try {
      const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
      return saved ? { ...DEFAULT_PREFS, ...JSON.parse(saved) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });
  const [loaded, setLoaded] = useState(false);
  const debounceRef = useRef(null);

  // Load preferences from server on mount
  useEffect(() => {
    if (!isAuthenticated) {
      setLoaded(true);
      return;
    }

    getPreferences()
      .then((res) => {
        const serverPrefs = res.data.data;
        const merged = { ...DEFAULT_PREFS };
        for (const key of Object.keys(DEFAULT_PREFS)) {
          if (serverPrefs[key] !== undefined && serverPrefs[key] !== null) {
            merged[key] = serverPrefs[key];
          }
        }
        setPrefs(merged);
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(merged));
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [isAuthenticated]);

  // Sync to server with debounce
  const syncToServer = useCallback(
    (newPrefs) => {
      if (!isAuthenticated) return;
      clearTimeout(debounceRef.current);
      debounceRef.current = setTimeout(() => {
        updatePreferences(newPrefs).catch(() => {});
      }, 800);
    },
    [isAuthenticated]
  );

  const updatePref = useCallback(
    (key, value) => {
      setPrefs((prev) => {
        const next = { ...prev, [key]: value };
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(next));
        syncToServer({ [key]: value });
        return next;
      });
    },
    [syncToServer]
  );

  const getCanvasFilter = useCallback(() => {
    const themeFilter = THEME_FILTERS[prefs.readerTheme] || 'none';
    const brightnessFilter = prefs.brightness !== 100 ? `brightness(${prefs.brightness / 100})` : '';

    if (themeFilter === 'none' && !brightnessFilter) return 'none';
    if (themeFilter === 'none') return brightnessFilter;
    if (!brightnessFilter) return themeFilter;
    return `${themeFilter} ${brightnessFilter}`;
  }, [prefs.readerTheme, prefs.brightness]);

  const FONT_FAMILY_CLASS = {
    default: '',
    serif: 'font-reader-serif',
    dyslexic: 'font-dyslexic',
  };

  const value = {
    prefs,
    updatePref,
    loaded,
    getCanvasFilter,
    themeBackground: THEME_BACKGROUNDS[prefs.readerTheme] || THEME_BACKGROUNDS.light,
    fontSizeZoom: FONT_SIZE_ZOOM[prefs.fontSize] || 1.0,
    fontFamilyClass: FONT_FAMILY_CLASS[prefs.fontFamily] || '',
    THEME_FILTERS,
    THEME_BACKGROUNDS,
    FONT_SIZE_ZOOM,
  };

  return (
    <ReaderPreferencesContext.Provider value={value}>
      {children}
    </ReaderPreferencesContext.Provider>
  );
};

// eslint-disable-next-line react-refresh/only-export-components
export const useReaderPreferences = () => {
  const ctx = useContext(ReaderPreferencesContext);
  if (!ctx) {
    throw new Error('useReaderPreferences must be used within ReaderPreferencesProvider');
  }
  return ctx;
};
