import { SOURCE_LABEL } from '../config/constants';
// Plain-Turkish wording for alerts and decisions, used on every page.
import type { Severity } from './mockData';
import { agoText } from './recommend';
import type { DecisionRec } from './store';

export const SUSPENDED_TEXT = 'Tahmin askıda — sensör kontrolü bekleniyor';

const TITLES: Record<string, string> = {
  'iletkenlik sıçraması': 'İletkenlikte ani sıçrama',
  'iletkenlik sensörü şüpheli': 'İletkenlik sensörü hatalı olabilir',
  'bor sınırı aşıldı': 'Bor sınırı aşıldı',
  'tahmini bor sınıra yaklaşıyor': 'Bor sınıra yaklaşıyor',
  'tuzlanma şüphesi (bor alarmı değil)': 'Tuzlanma olabilir (bor alarmı değil)',
  'jeotermal karışım belirtisi': 'Jeotermal karışım belirtisi',
};
export const alertTitle = (title: string) => TITLES[title] ?? title.charAt(0).toLocaleUpperCase('tr-TR') + title.slice(1);

export const PRIORITY: Record<Severity, string> = { 'YÜKSEK': 'Yüksek', ORTA: 'Orta', 'BİLGİ': 'Bilgi' };
export const startedText = (hoursAgo: number) => `${agoText(hoursAgo).toLocaleLowerCase('tr-TR')} başladı`;
export const cap = (s: string) => s.charAt(0).toLocaleUpperCase('tr-TR') + s.slice(1);

const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });

/** "dün 16:40" / "bugün 14:05" / "27 Kas 11:05". */
function when(d: DecisionRec, now: number): string {
  if (/^Dün|^Bugün|\s/.test(d.at)) return d.at.replace(/^Dün/, 'dün').replace(/^Bugün/, 'bugün');
  const day = (ms: number) => new Date(ms).toDateString();
  if (day(d.atMs) === day(now)) return `bugün ${d.at}`;
  if (day(d.atMs) === day(now - 86_400_000)) return `dün ${d.at}`;
  return `${new Date(d.atMs).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' })} ${d.at}`;
}

export function decisionStatus(d: DecisionRec, now: number): { status: string; text: string } {
  const t = when(d, now);
  switch (d.kind) {
    case 'red': return {
      status: 'Reddedildi',
      text: `${d.by} ${d.reason === 'Yanlış alarm' ? 'yanlış alarm olarak işaretledi' : `reddetti (${d.reason})`} · ${t}`,
    };
    case 'ertele': return { status: 'Ertelendi', text: `${d.by} ${d.snoozeUntil ? `${hhmm(d.snoozeUntil)}’e kadar ` : ''}erteledi · ${t}` };
    case 'manuel': return { status: 'İş emri açıldı', text: `${d.by} saha ekibine iş verdi · ${t}` };
    case 'alternatif': return { status: 'Onaylandı', text: `${d.by} alternatif eylemi onayladı · ${t}` };
    default: return { status: 'Onaylandı', text: `${d.by} onayladı · ${t}` };
  }
}

/** "Kaynak" text. 'natural' only means no new change; a well can still be persistently high or salty. */
export function sourceText(w: { source: keyof typeof SOURCE_LABEL; band: string; conductivity: number | null; temperature: number | null }): string {
  if (w.source !== 'natural') return SOURCE_LABEL[w.source];
  if ((w.conductivity ?? 0) > 3000 && (w.temperature ?? 0) < 30) return 'Tuzlanma (süregelen)';
  return w.band === 'normal' ? SOURCE_LABEL.natural : 'Süregelen yüksek bor';
}
