// Tema: 'auto' (după telefon) | 'light' | 'dark'. Se aplică pe <html data-theme>.
const KEY = 'mh-theme';
export const getTheme = () => { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } };
export function applyTheme(t = getTheme()) {
  const dark = t === 'dark' || (t === 'auto' && window.matchMedia?.('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0F1220' : '#3B5BDB');
}
export function setTheme(t) { try { localStorage.setItem(KEY, t); } catch { /* nimic */ } applyTheme(t); }
export function watchSystemTheme() {
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
  mq?.addEventListener?.('change', () => { if (getTheme() === 'auto') applyTheme('auto'); });
}
