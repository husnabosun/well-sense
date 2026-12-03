// "Etki özeti": every number is computed from the store (alerts, decisions, lab samples, compliance log).
import { effStatus, type State } from './store';

export type Period = '7' | '30' | 'all';
export const PERIODS: { key: Period; label: string; sentence: string }[] = [
  { key: '7', label: 'Son 7 gün', sentence: 'Son 7 günde' },
  { key: '30', label: 'Son 30 gün', sentence: 'Son 30 günde' },
  { key: 'all', label: 'Tümü', sentence: 'Kayıtlı dönemde' },
];
const DAY = 86_400_000;

export interface Impact {
  prevented: number; // alerts where an approved action kept network boron under the limit
  leadH: number | null; // mean simulated hours between the first alert and the moment the limit would have been crossed
  leadN: number;
  compliance: number | null; // % of time the network boron was under the limit
  labError: number | null; // mean |tahmin − lab| / lab, in %
  labWorst: number | null; // largest of the same errors
  labN: number;
  pending: number; applied: number; rejected: number;
  decided: number;
}


export function impactOf(s: State, period: Period, now: number): Impact {
  const cutoff = period === 'all' ? -Infinity : now - Number(period) * DAY;
  const inP = (ms: number) => ms >= cutoff;
  const decided = s.alerts.filter((a) => a.decision?.atMs && inP(a.decision.atMs));
  const prevented = decided.filter((a) => a.decision!.kind !== 'red' && a.decision!.kind !== 'ertele' && a.severity === 'YÜKSEK' && a.decision!.verification?.ok).length;
  const leads = s.alerts.filter((a) => a.leadH != null && (!a.decision?.atMs || inP(a.decision.atMs))).map((a) => a.leadH as number);

  // compliance: piecewise-constant log of "network under the limit", closed by the current state
  let compliance: number | null = null;
  const log = s.netLog ?? [];
  if (log.length) {
    let ok = 0, total = 0;
    log.forEach((e, i) => {
      const from = Math.max(e.t, cutoff), to = i + 1 < log.length ? log[i + 1].t : now;
      if (to > from) { total += to - from; if (e.ok) ok += to - from; }
    });
    if (total > 0) compliance = (100 * ok) / total;
  }
  const errs = s.labResults.filter((l) => l.model != null && inP(l.atMs)).map((l) => (Math.abs((l.model as number) - l.lab) / Math.max(l.lab, 0.01)) * 100);
  return {
    prevented, leadH: leads.length ? leads.reduce((a, b) => a + b, 0) / leads.length : null, leadN: leads.length,
    compliance, labError: errs.length ? errs.reduce((a, b) => a + b, 0) / errs.length : null, labWorst: errs.length ? Math.max(...errs) : null, labN: errs.length,
    pending: s.alerts.filter((a) => effStatus(a, now) === 'acik').length,
    applied: decided.filter((a) => a.status === 'uygulandi').length,
    rejected: decided.filter((a) => a.status === 'reddedildi').length,
    decided: decided.length,
  };
}

/** Simulated hours → "42 dk" / "2,5 saat". */
export function fmtLead(h: number): string {
  return h < 1 ? `${Math.round(h * 60)} dk` : `${h.toLocaleString('tr-TR', { maximumFractionDigits: 1 })} saat`;
}

export function summarySentence(i: Impact, period: Period): string {
  const p = PERIODS.find((x) => x.key === period)!.sentence;
  const parts: string[] = [];
  parts.push(i.prevented > 0
    ? `${p} ${i.prevented} aşım önlendi${i.leadH != null ? `; uyarılar sınır aşılmadan ortalama ${fmtLead(i.leadH)} önce geldi` : ''}.`
    : `${p} önlenen aşım yok${i.leadH != null ? `; uyarılar sınır aşılmadan ortalama ${fmtLead(i.leadH)} önce geldi` : ''}.`);
  if (i.labError != null) parts.push(`Tahminler laboratuvar sonuçlarından ortalama %${Math.round(i.labError)} sapıyor (${i.labN} numune; en büyük sapma %${Math.round(i.labWorst!)}).`);
  return parts.join(' ');
}

export const enoughData = (i: Impact) => i.decided > 0 || i.labN > 0 || i.leadN > 0 || i.pending > 0;

/** Mock compliance for the demo period (the live log only starts when the demo is opened). */
export const PAST_COMPLIANCE: Record<Period, number> = { '7': 98.6, '30': 99.1, all: 99.4 };
