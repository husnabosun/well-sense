// Pure recommendation logic. No React, no side effects.
// ONE set of numbers: netState / evaluate below. "Ne yapmalı", "Ne olur", the alternative, well cards and KPIs all use them.
import { BLEND_FRACTION, WARN_FRACTION, type ModeKind } from '../config/constants';
import { fmtLimit, trFmt } from './twin';

export type ActionKey = 'devam' | 'izle' | 'numune' | 'karistir' | 'durdur' | 'sensor';
export type Source = 'geothermal' | 'salinity' | 'sensor_fault' | 'natural';
export type Confidence = 'yüksek' | 'orta' | 'düşük';

/** Active mode + limit. Everything is relative to the limit: normal < 0,8×limit ≤ uyarı < limit ≤ kritik. */
export interface Ctx { limit: number; kind: ModeKind; label: string }
export const DEFAULT_CTX: Ctx = { limit: 2.4, kind: 'icme', label: 'İçme suyu · WHO' };

/** The minimal well shape the logic needs. */
export interface WellLike {
  id: number; name: string; status: string;
  boron: number | null; flow: number | null; capacity: number;
  pumpConnected?: boolean; // default true
  suspended?: boolean; // sensor check pending: the boron estimate must not be used
  ecRisePct?: number; tempRise?: number; // change caused by the running event: % of base EC, °C
}
export interface AlertInput { wellId: number; source: Source; startedHoursAgo: number; boron?: number }

/** What approving an option changes. */
export interface Plan {
  flows: Record<number, number>; // new flow per well (m³/sa)
  stop?: number; // well to stop
  monitor?: number; // well to put under watch
  sample?: number; // well to request a lab sample for
  sensorCheck?: number; // well whose sensor should be checked
}
/** What the whole network looks like: the ONE set of numbers every card, KPI and "Ne olur?" line is built from. */
export interface NetState { boron: number | null; running: number; flow: number }
export interface PumpChange { wellId: number; name: string; from: number; to: number; connected: boolean } // pump speed, %
export interface ActionOption {
  action: ActionKey;
  label: string; // "Karıştır: K1 %60 + K3 %40"
  detail?: string; // "Pompa hızları: K3 %72 → %40 · K1 %55 → %60"
  effect: string; // one-line text built from before/after
  plan: Plan;
  before: NetState; after: NetState;
  pumps: PumpChange[]; // pumps whose speed changes (empty for sample / watch / sensor actions)
  manual: boolean; // true: at least one changed well has no smart pump controller → field-team work order only
  workOrder: string; // text of the work order, e.g. "Kuyu 3 vanasını %40'a kıs"
}
export interface Recommendation {
  primary: ActionOption;
  alternative: ActionOption | null;
  reason: string; // at most two short sentences for the card
  why: string; // the longer explanation
  confidence: Confidence;
  boron: number | null;
}

export const isRunning = (w: WellLike) => w.status !== 'bakimda' && w.status !== 'durduruldu';
const flowOf = (w: WellLike) => w.flow ?? 0;

/** Flow-weighted boron of the water sent to the network (running wells only). */
export function networkBoron(wells: WellLike[]): number | null {
  let q = 0, qb = 0;
  for (const w of wells) {
    if (!isRunning(w) || w.suspended || w.boron == null || flowOf(w) <= 0) continue;
    q += flowOf(w); qb += flowOf(w) * w.boron;
  }
  return q > 0 ? qb / q : null;
}
export const totalFlow = (wells: WellLike[]) => wells.filter(isRunning).reduce((s, w) => s + flowOf(w), 0);
export const runningCount = (wells: WellLike[]) => wells.filter(isRunning).length;
export const netState = (wells: WellLike[]): NetState => ({ boron: networkBoron(wells), running: runningCount(wells), flow: totalFlow(wells) });

/** Applies a plan to a list of wells without mutating it. */
export function applyPlan<T extends WellLike>(wells: T[], plan: Plan): T[] {
  return wells.map((w) => {
    let n = w;
    if (plan.flows[w.id] !== undefined) n = { ...n, flow: plan.flows[w.id] };
    if (plan.stop === w.id) n = { ...n, status: 'durduruldu', flow: 0 } as T;
    if (plan.monitor === w.id && n.status === 'guvenli') n = { ...n, status: 'izlenmeli' } as T;
    return n;
  });
}
/** Network before and after a plan. Every number shown for a plan comes from here. */
export const evaluate = (wells: WellLike[], plan: Plan): { before: NetState; after: NetState } =>
  ({ before: netState(wells), after: netState(applyPlan(wells, plan)) });

/** Pump speed in % of capacity. */
export const pumpPct = (w: WellLike) => (isRunning(w) && w.capacity > 0 ? Math.round((flowOf(w) / w.capacity) * 100) : 0);

const inLast = (h: number) => (h < 1 ? 'kısa sürede' : h < 24 ? `son ${Math.round(h)} saatte` : `son ${Math.round(h / 24)} günde`);
/** "Az önce" / "6 saat önce" / "2 gün önce". */
export const agoText = (h: number) => (h < 1 ? 'Az önce' : h < 24 ? `${Math.round(h)} saat önce` : `${Math.round(h / 24)} gün önce`);

/** Running, pump-connected wells below `cleanBelow` with spare capacity, cleanest first, excluding `excludeId`. */
function cleanCandidates(wells: WellLike[], excludeId: number, cleanBelow: number): WellLike[] {
  return wells
    .filter((w) => w.id !== excludeId && isRunning(w) && w.pumpConnected !== false && !w.suspended && w.boron != null && w.boron < cleanBelow && w.capacity - flowOf(w) > 0)
    .sort((a, b) => (a.boron as number) - (b.boron as number));
}

const f2 = (v: number | null) => (v == null ? '—' : trFmt(v));
const k = (n: string) => n.replace('Kuyu ', 'K');

function option(action: ActionKey, label: string, plan: Plan, wells: WellLike[], tail = ''): ActionOption {
  const { before, after } = evaluate(wells, plan);
  const afterWells = applyPlan(wells, plan);
  const pumps: PumpChange[] = [];
  const orders: string[] = [];
  wells.forEach((w, i) => {
    const to = pumpPct(afterWells[i]), from = pumpPct(w);
    if (to === from) return;
    pumps.push({ wellId: w.id, name: w.name, from, to, connected: w.pumpConnected !== false });
    orders.push(to === 0 ? `${w.name} vanasını kapat (pompayı durdur)` : `${w.name} vanasını %${to}'e ${to < from ? 'kıs' : 'aç'}`);
  });
  const effect = `Şebekeye giden bor: ${f2(before.boron)} → ${f2(after.boron)} mg/l · Çalışan kuyu ${before.running} → ${after.running} · Toplam debi ${Math.round(before.flow)} → ${Math.round(after.flow)} m³/sa${tail ? ` · ${tail}` : ''}`;
  const detail = pumps.length ? `Pompa hızları: ${pumps.map((p) => `${k(p.name)} %${p.from} → %${p.to}`).join(' · ')}` : undefined;
  return { action, label, detail, plan, effect, before, after, pumps, manual: pumps.some((p) => !p.connected), workOrder: orders.join('; ') };
}

/** Sizes the share of the polluted well (10 % steps) so the NETWORK boron ends at or below `target`; falls back to just under `limit`. */
function blendOption(wells: WellLike[], bad: WellLike, target: number, limit: number): ActionOption | null {
  for (const goal of [target, limit * 0.999]) {
    for (const clean of cleanCandidates(wells, bad.id, target)) {
      const pair = flowOf(bad) + flowOf(clean);
      for (let share = 90; share >= 10; share -= 10) {
        const badFlow = Math.round((pair * share) / 100);
        const cleanFlow = pair - badFlow;
        if (cleanFlow > clean.capacity || badFlow >= flowOf(bad)) continue;
        const plan: Plan = { flows: { [bad.id]: badFlow, [clean.id]: cleanFlow } };
        if ((evaluate(wells, plan).after.boron ?? 0) > goal) continue;
        return option('karistir', `Karıştır: ${k(clean.name)} %${100 - share} + ${k(bad.name)} %${share}`, plan, wells, 'Toplam debi korunur');
      }
    }
  }
  return null;
}

function stopOption(wells: WellLike[], bad: WellLike, cleanBelow: number): ActionOption {
  // Move the stopped well's flow to clean wells, as far as their spare capacity allows.
  const flows: Record<number, number> = {};
  let left = flowOf(bad);
  for (const c of cleanCandidates(wells, bad.id, cleanBelow)) {
    if (left <= 0) break;
    const add = Math.min(left, c.capacity - flowOf(c));
    flows[c.id] = flowOf(c) + add;
    left -= add;
  }
  const to = Object.keys(flows).map((id) => wells.find((w) => w.id === +id)!.name);
  const label = to.length ? `Durdur ve başka kuyuya geç: ${bad.name} → ${to.join(', ')}` : `Durdur: ${bad.name}`;
  return option('durdur', label, { flows, stop: bad.id }, wells);
}

const sampleOption = (wells: WellLike[], w: WellLike) =>
  option('numune', `Numune al: ${w.name}`, { flows: {}, sample: w.id }, wells, 'lab sonucu yaklaşık 24 saatte gelir');
const watchOption = (wells: WellLike[], w: WellLike) =>
  option('izle', `İzle: ${w.name}`, { flows: {}, monitor: w.id }, wells, 'kuyu izlemeye alınır');

export interface Metric { label: string; before: string; after: string; delta: string }
/** "Ne olur?": only the network numbers that visibly change, as before → after with the difference. */
export function changedMetrics(before: NetState, after: NetState): Metric[] {
  const out: Metric[] = [];
  const add = (label: string, a: number | null, b: number | null, digits: number, unit: string, asPct: boolean) => {
    if (a == null || b == null) return;
    const fa = trFmt(a, digits), fb = trFmt(b, digits);
    if (fa === fb) return;
    const sign = b > a ? '+' : '−';
    const delta = asPct && a !== 0 ? `${sign}%${Math.round((Math.abs(b - a) / a) * 100)}` : `${sign}${trFmt(Math.abs(b - a), digits)}`;
    out.push({ label, before: fa, after: `${fb}${unit}`, delta });
  };
  add('Şebekeye giden bor', before.boron, after.boron, 2, ' mg/l', true);
  add('Çalışan kuyu', before.running, after.running, 0, '', false);
  add('Toplam debi', before.flow, after.flow, 0, ' m³/sa', true);
  return out;
}
/** One sentence for actions that leave the water as it is. */
export function noChangeText(action: ActionKey, wellName: string): string {
  if (action === 'sensor') return `Bu eylem suyu değiştirmez; sensör kontrol edilene kadar ${wellName} bor tahmini kullanılmaz.`;
  if (action === 'numune') return 'Bu eylem suyu değiştirmez; laboratuvar sonucu yaklaşık 24 saatte gelir.';
  if (action === 'izle') return `Bu eylem suyu değiştirmez; ${wellName} izlemeye alınır.`;
  return 'Bu eylem suyu değiştirmez.';
}

/** The core: turn an alert plus the current (live) wells and the active mode into a recommendation. */
export function recommend(alert: AlertInput, wells: WellLike[], ctx: Ctx = DEFAULT_CTX): Recommendation {
  const w = wells.find((x) => x.id === alert.wellId)!;
  const b = alert.source === 'sensor_fault' || w.suspended ? null : alert.boron ?? w.boron;
  const warnAt = WARN_FRACTION * ctx.limit;
  const target = BLEND_FRACTION * ctx.limit;
  const bTxt = b == null ? '—' : trFmt(b);
  const lim = `sınır ${fmtLimit(ctx.limit)} mg/l`;
  const hrs = Math.max(1, Math.ceil(alert.startedHoursAgo));
  const rise = w.ecRisePct != null && w.ecRisePct > 0
    ? `Son ${hrs} saatte iletkenlik %${Math.round(w.ecRisePct)}${(w.tempRise ?? 0) > 0.05 ? `, sıcaklık ${trFmt(w.tempRise ?? 0, 0)} °C` : ''} arttı.`
    : `İletkenlik ve sıcaklık ${inLast(alert.startedHoursAgo)} birlikte yükseldi.`;

  // 1) Sensor fault: never stop a well because of it.
  if (alert.source === 'sensor_fault') {
    return {
      primary: option('sensor', `Sensörü kontrol et: ${w.name}`, { flows: {}, sensorCheck: w.id }, wells, 'bakım ekibine kontrol işi açılır'),
      alternative: watchOption(wells, w), confidence: 'orta', boron: b,
      reason: 'Yalnızca iletkenlik sensörü sıçradı; diğer sensörler yerinde.',
      why: 'Yalnızca iletkenlik sensörü bir anda sıçradı, sıcaklık ve debi yerinde. Bu bir sensör arızasına benziyor; bu veriyle bor tahmini güvenilir değil, kuyuyu durdurmak için neden yok.',
    };
  }
  // 2) Salinity: EC up, temperature flat. Not a boron alarm.
  if (alert.source === 'salinity') {
    return {
      primary: sampleOption(wells, w), alternative: watchOption(wells, w), confidence: 'yüksek', boron: b,
      reason: 'İletkenlik arttı, sıcaklık değişmedi: tuzlanmaya benziyor.',
      why: 'İletkenlik arttı ama sıcaklık değişmedi; bu tuzlanmaya işaret ediyor, bor artışı beklenmiyor. Numune alınması önerilir.',
    };
  }
  const geoText = alert.source === 'geothermal'
    ? `${rise} İkisinin birlikte artması jeotermal karışıma işaret ediyor.`
    : 'Tahmini bor kalıcı olarak yüksek seyrediyor.';
  const why = (corr: string) => `${corr} Tahmini bor ${bTxt} mg/l, ${lim}.`;
  // 3) normal; a geothermal precursor (EC and temperature rising together) is still worth watching
  if (b == null || b < warnAt) {
    if (alert.source === 'geothermal') {
      return {
        primary: watchOption(wells, w), alternative: sampleOption(wells, w), confidence: 'orta', boron: b,
        reason: `İletkenlik ve sıcaklık birlikte yükseliyor. Bor henüz düşük (${bTxt} mg/l).`,
        why: `${geoText} Tahmini bor henüz düşük (${bTxt} mg/l, ${lim}) ama karışım sürerse sınır aşılabilir; kuyu izlenmeli.`,
      };
    }
    return {
      primary: option('devam', `Çalışmaya devam: ${w.name}`, { flows: {} }, wells, 'hiçbir ayar değişmez'),
      alternative: watchOption(wells, w), confidence: 'yüksek', boron: b,
      reason: `Tahmini bor ${bTxt} mg/l, ${lim}.`,
      why: why('İletkenlik ve sıcaklık beklenen aralıkta dalgalanıyor.'),
    };
  }
  // 4) uyarı
  if (b < ctx.limit) {
    return {
      primary: watchOption(wells, w), alternative: sampleOption(wells, w), confidence: 'orta', boron: b,
      reason: `Tahmini bor ${bTxt} mg/l: sınıra yaklaşıyor (${lim}).`,
      why: why(`${geoText} Henüz sınırın altında; bugün bir numune almak tahmini doğrular.`),
    };
  }
  // 5) kritik: drinking water -> stop; irrigation -> blend (stop if no clean well can bring the network under the limit)
  const blend = blendOption(wells, w, target, ctx.limit);
  const stop = stopOption(wells, w, target);
  const sample = sampleOption(wells, w);
  const reason = `Tahmini bor ${bTxt} mg/l, ${lim}. ${alert.source === 'geothermal' ? 'Jeotermal karışıma benziyor.' : 'Değer kalıcı olarak yüksek.'}`;
  if (ctx.kind === 'icme') {
    return { reason, primary: stop, alternative: blend ?? sample, confidence: 'yüksek', boron: b, why: why(`${geoText} İçme suyunda sınır aşılamaz; kuyu devreden çıkarılmalı.`) };
  }
  if (blend) return { reason, primary: blend, alternative: stop, confidence: 'yüksek', boron: b, why: why(`${geoText} Sulamada sınırın altında karışım yeterli.`) };
  return { reason, primary: stop, alternative: sample, confidence: 'yüksek', boron: b, why: why(`${geoText} Karıştırmaya uygun, boş kapasiteli temiz kuyu yok.`) };
}
