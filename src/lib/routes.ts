// Well-centric URLs: /kuyu/3/dijital-ikiz. Pure, so the switcher's behaviour can be tested.
export const WELL_TABS = [
  { slug: '', label: 'Özet' },
  { slug: 'uyarilar', label: 'Uyarılar' },
  { slug: 'dijital-ikiz', label: 'Dijital ikiz' },
  { slug: 'laboratuvar', label: 'Laboratuvar' },
  { slug: 'kayit-defteri', label: 'Kayıt defteri' },
] as const;
export type TabSlug = (typeof WELL_TABS)[number]['slug'];

export const wellPath = (id: number, tab: TabSlug = '') => `/kuyu/${id}${tab ? `/${tab}` : ''}`;

export function tabOf(pathname: string): TabSlug {
  const seg = pathname.match(/^\/kuyu\/\d+\/([^/]+)/)?.[1] ?? '';
  return WELL_TABS.find((t) => t.slug === seg)?.slug ?? '';
}
/** Where the well switcher goes: another well, same tab. */
export const switchWellPath = (pathname: string, id: number) => wellPath(id, tabOf(pathname));

const KEY = 'wellsense-last-well';
export function lastWell(): number {
  try { const n = Number(localStorage.getItem(KEY)); return n >= 1 ? n : 3; } catch { return 3; }
}
export function rememberWell(id: number) {
  try { localStorage.setItem(KEY, String(id)); } catch { /* storage unavailable */ }
}
