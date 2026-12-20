const THEME_KEY = 'formulariumTheme';
const LEGACY_PAPER_KEY = 'formulariumBookPaper';

export function loadTheme(): 'dark' | 'light' {
  try {
    const saved = window.localStorage.getItem(THEME_KEY);
    if (saved === 'light' || saved === 'dark') return saved;
    return window.localStorage.getItem(LEGACY_PAPER_KEY) === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function saveTheme(theme: 'dark' | 'light') {
  try {
    window.localStorage.setItem(THEME_KEY, theme);
  } catch {
    // The selected theme still applies if private storage is unavailable.
  }
}
