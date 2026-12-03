// Single global store: wells, alerts, decisions, work orders, lab, scenarios, mode and the ledger (Kayıt defteri).
// Persisted in localStorage. The reducer is pure and exported for tests.
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, type ReactNode } from 'react';
import { CAL_EXPONENT, EVENT_PROFILES, FIELD_TEAM, MODES, OPERATOR, PUMP_REPLY_MS, SNOOZE_MS, STORAGE_KEY, SYSTEM_ACTOR, TICK_MS, VERIFY_SIM_MS, WELL_SEEDS, type EventType } from '../config/constants';
import { estimateBoron, mixingOf, syncSeriesBase, WELLS, type Severity, type Well } from './mockData';
import {
  applyPlan, netState, networkBoron, recommend, runningCount, totalFlow,
  type ActionKey, type ActionOption, type Ctx, type Recommendation, type Source,
} from './recommend';
import { ctxOf, defaultMode, elapsedH, hoursToLimit, limitOf, liveSeries, liveWells, modeLabel, type ActiveEvent, type LiveWell, type Mode } from './sim';
import { fmtLimit, trFmt } from './twin';

export { OPERATOR };

export type AlertStatus = 'acik' | 'uygulandi' | 'reddedildi' | 'ertelendi';
export type DecisionKind = 'onay' | 'alternatif' | 'manuel' | 'red' | 'ertele';
export const REJECT_REASONS = ['Yanlış alarm', 'Saha durumu farklı', 'Sonra değerlendireceğim'] as const;
export const LAB_REASONS = ['Öneri doğrulama', 'Rutin kontrol', 'Sensör şüphesi'] as const;

export interface Verification { atMs: number; boron: number | null; ok: boolean; limit: number }
export interface DecisionRec {
  id: string; kind: DecisionKind; action?: ActionKey; label: string;
  at: string; atMs: number; by: string; reason?: string; snoozeUntil?: number;
  snapshot: Recommendation; // what the operator saw when deciding
  chosen?: ActionOption; // the option that was approved
  modbus?: string[]; // virtual Modbus commands sent on approval
  replyAtMs?: number; // virtual pump controller answered
  verifyAtMs?: number; // when the result is checked (demo: ~10 s stands for 30 min)
  verification?: Verification;
  workOrderId?: string;
  undo?: { wells: Well[]; labIds: string[] }; // absent on seeded history: nothing to revert
}
export interface AlertItem {
  id: string; severity: Severity; wellId: number; title: string; source: Source;
  startedHoursAgo: number; owner: string; boron?: number;
  status: AlertStatus; decision?: DecisionRec;
  ep?: string; // episode this alert belongs to
  leadH?: number; // simulated hours between the episode's first alert and the moment the limit would have been crossed without action
  key?: string; auto?: boolean; // alerts raised by the live conditions
}
export interface WorkOrder { id: string; alertId: string; decisionId: string; wellId: number; text: string; createdMs: number; doneMs?: number }
export interface LabRequest { id: string; wellId: number; requestedAt: string; status: 'bekliyor' | 'tamamlandı'; origin: string; reason: string; decisionId?: string; modelEst?: number; ec?: number }
/** model = the system's estimate at sampling time (null: first sample, nothing to compare with). */
export interface LabResult { id: string; wellId: number; atMs: number; lab: number; model: number | null; ec?: number; cl?: number; summary?: string; summarySrc?: 'ai' | 'offline' }
export type ActivityIcon = 'alert' | 'check' | 'drop' | 'flask' | 'pause' | 'merge' | 'wrench' | 'eye' | 'x' | 'clock' | 'zap';
export type ActivityTone = 'red' | 'green' | 'orange' | 'blue' | 'gray';
export interface ActivityEntry { id: string; decisionId?: string; icon: ActivityIcon; tone: ActivityTone; title: string; when: string }
export interface Toast { id: number; text: string }

// ---------- ledger ----------
export type LedgerType = 'Uyarı' | 'Senaryo' | 'Mod' | 'Doğrulama' | 'Karar' | 'İş emri' | 'Pompa komutu' | 'Numune' | 'Lab sonucu';
export type LedgerCat = 'olay' | 'karar' | 'numune' | 'komut';
export const LEDGER_CAT: Record<LedgerType, LedgerCat> = {
  'Uyarı': 'olay', Senaryo: 'olay', Mod: 'olay', 'Doğrulama': 'olay', Karar: 'karar', 'İş emri': 'komut', 'Pompa komutu': 'komut', Numune: 'numune', 'Lab sonucu': 'numune',
};
export interface LedgerSnap { ec: number | null; temp: number | null; flow: number | null; level: number | null; boron: number | null; lo: number | null; hi: number | null; mode: string; limit: number; spark: number[] }
export interface LedgerEntry { id: string; atMs: number; type: LedgerType; wellId?: number; text: string; who: string; alertId?: string; snap: LedgerSnap | null; detail?: string; detailSrc?: 'ai' | 'offline' }

export interface State {
  wells: Well[]; // base wells (flows/status set by decisions); live values are derived
  alerts: AlertItem[]; labRequests: LabRequest[]; labResults: LabResult[]; activity: ActivityEntry[];
  events: ActiveEvent[]; mode: Mode; ledger: LedgerEntry[]; workOrders: WorkOrder[];
  firstAlert: Record<string, number>; // first alert time per episode
  netLog: { t: number; ok: boolean }[]; // when the network boron crossed the limit (ok = under it)
  clock: number; seq: number; toast: Toast | null;
}
/** What components read: base state with live wells and the active limit. */
export interface ViewState extends Omit<State, 'wells'> {
  wells: LiveWell[]; baseWells: Well[]; now: number; limit: number; ctx: Ctx; modeText: string;
}

const labText = (lab: number, model: number | null) =>
  model == null ? `Lab sonucu: ${trFmt(lab)} mg/l · ilk numune, karşılaştırılacak tahmin yok`
    : `Lab sonucu: ${trFmt(lab)} mg/l · tahmin ${trFmt(model)} mg/l · fark %${Math.round((Math.abs(model - lab) / Math.max(lab, 0.01)) * 100)}`;

// ---------- seed ----------
const HOUR = 3600_000;
function seedHistory(now: number): { alerts: AlertItem[]; ledger: LedgerEntry[]; labResults: LabResult[] } {
  const mode = defaultMode();
  const ctx = ctxOf(mode);
  const seedWells = liveWells(WELLS, [], mode, 0).map((w) => (w.id === 2 ? { ...w, boron: 2.6 } : w));
  const stopSnap = recommend({ wellId: 2, source: 'geothermal', startedHoursAgo: 80 }, seedWells, ctx);
  const rejSnap = recommend({ wellId: 1, source: 'sensor_fault', startedHoursAgo: 30 }, liveWells(WELLS, [], mode, 0), ctx);
  const alerts: AlertItem[] = [
    {
      id: 'UYR-0139', severity: 'YÜKSEK', wellId: 2, title: 'bor sınırı aşıldı', source: 'geothermal', startedHoursAgo: 80, owner: OPERATOR, status: 'uygulandi',
      decision: { id: 'K-H1', kind: 'onay', action: 'durdur', label: stopSnap.primary.label, at: 'Dün 09:15', atMs: now - 22 * HOUR, by: OPERATOR, snapshot: stopSnap },
    },
    {
      id: 'UYR-0138', severity: 'ORTA', wellId: 1, title: 'iletkenlik sıçraması', source: 'sensor_fault', startedHoursAgo: 30, owner: OPERATOR, status: 'reddedildi',
      decision: { id: 'K-H2', kind: 'red', label: 'Reddedildi', at: 'Dün 16:40', atMs: now - 6 * HOUR, by: OPERATOR, reason: 'Yanlış alarm', snapshot: rejSnap },
    },
  ];
  const past = (id: string, k: string, wellId: number, source: Source, title: string, kind: DecisionKind, action: ActionKey, label: string, hoursAgo: number, reason?: string): AlertItem => ({
    id, severity: 'ORTA', wellId, title, source, startedHoursAgo: hoursAgo + 2, owner: OPERATOR, status: kind === 'red' ? 'reddedildi' : 'uygulandi',
    decision: { id: k, kind, action, label, reason, at: `${Math.max(1, Math.round(hoursAgo / 24))} gün önce`, atMs: now - hoursAgo * HOUR, by: OPERATOR, snapshot: recommend({ wellId, source, startedHoursAgo: hoursAgo + 2 }, seedWells, ctx) },
  });
  alerts.push(
    past('UYR-0137', 'K-H3', 3, 'geothermal', 'jeotermal karışım belirtisi', 'onay', 'numune', 'Numune al: Kuyu 3', 5 * 24),
    past('UYR-0136', 'K-H4', 2, 'geothermal', 'tahmini bor sınıra yaklaşıyor', 'onay', 'izle', 'İzle: Kuyu 2', 5),
    past('UYR-0135', 'K-H5', 4, 'salinity', 'tuzlanma şüphesi (bor alarmı değil)', 'onay', 'numune', 'Numune al: Kuyu 4', 3 * 24),
    past('UYR-0134', 'K-H6', 4, 'sensor_fault', 'iletkenlik sensörü şüpheli', 'red', 'sensor', 'Sensörü kontrol et: Kuyu 4', 8 * 24, 'Saha durumu farklı'),
  );
  // older prevented exceedances: real records, so "Etki özeti" and the alert tabs always count the same things
  const prevented = (id: string, wellId: number, daysAgo: number, leadH: number): AlertItem => {
    const a = past(id, `K-${id}`, wellId, 'geothermal', 'bor sınırı aşıldı', 'onay', 'durdur', `Durdur: Kuyu ${wellId}`, daysAgo * 24);
    return { ...a, severity: 'YÜKSEK', leadH, decision: { ...a.decision!, verification: { atMs: now - daysAgo * 24 * HOUR, boron: 0.6, ok: true, limit: 2.4 } } };
  };
  const older = [prevented('UYR-0128', 3, 11, 2.1), prevented('UYR-0121', 2, 23, 1.7), prevented('UYR-0112', 3, 41, 0.9), prevented('UYR-0104', 2, 68, 2.6)];
  alerts.push(...older);
  const first = alerts.find((a) => a.id === 'UYR-0139')!;
  first.leadH = 1.4;
  first.decision!.verification = { atMs: first.decision!.atMs, boron: 0.9, ok: true, limit: 2.4 };
  const R = (id: string, hoursAgo: number, type: LedgerType, wellId: number | undefined, text: string, who: string, alertId?: string): LedgerEntry =>
    ({ id, atMs: now - hoursAgo * HOUR, type, wellId, text, who, alertId, snap: null });
  const ledger: LedgerEntry[] = [
    R('S-01', 0.5, 'Numune', 3, 'Numune istendi: Kuyu 3 · Öneri doğrulama', OPERATOR),
    R('S-02', 6, 'Karar', 1, 'Reddedildi (Yanlış alarm): Sensörü kontrol et: Kuyu 1', OPERATOR, 'UYR-0138'),
    R('S-03', 7, 'Uyarı', 1, 'Uyarı açıldı: Kuyu 1 · iletkenlik sıçraması', SYSTEM_ACTOR, 'UYR-0138'),
    R('S-04', 22, 'Pompa komutu', 2, 'Modbus komutu gönderildi: K2 → %0 (sanal)', OPERATOR, 'UYR-0139'),
    R('S-05', 22, 'Karar', 2, `Operatör onayladı: ${stopSnap.primary.label}`, OPERATOR, 'UYR-0139'),
    R('S-06', 80, 'Uyarı', 2, 'Jeotermal karışım şüphesi — tahmini bor 2,60 mg/l (sınır 2,4)', SYSTEM_ACTOR, 'UYR-0139'),
    R('S-07', 5 * 24, 'Karar', 3, 'Operatör onayladı: Numune al: Kuyu 3', OPERATOR, 'UYR-0137'),
    R('S-08', 5, 'Karar', 2, 'Operatör onayladı: İzle: Kuyu 2', OPERATOR, 'UYR-0136'),
    R('S-11', 3 * 24, 'Karar', 4, 'Operatör onayladı: Numune al: Kuyu 4', OPERATOR, 'UYR-0135'),
    R('S-09', 8 * 24, 'Karar', 4, 'Reddedildi (Saha durumu farklı): Sensörü kontrol et: Kuyu 4', OPERATOR, 'UYR-0134'),
    R('S-10', 12 * 24, 'Karar', 2, 'Operatör onayladı: Numune al: Kuyu 2', OPERATOR, 'UYR-0131'),
  ];
  // Each well's real samples (yağışlı May 2017, kurak Sep 2017). "model" for the later sample = what the earlier calibration would have predicted.
  const labs: LabResult[] = [];
  WELL_SEEDS.forEach((w) => w.samples.forEach((sm, i) => {
    const prev = w.samples[i - 1];
    const model = prev ? prev.boron * Math.pow(sm.ec / prev.ec, CAL_EXPONENT) : null;
    labs.unshift({ id: `LS-${w.id}${i + 1}`, wellId: w.id, atMs: sm.dateMs, lab: sm.boron, model, ec: sm.ec, cl: sm.cl });
  }));
  labs.forEach((l) => ledger.push({
    id: `S-${l.id}`, atMs: l.atMs, type: 'Lab sonucu', wellId: l.wellId, who: OPERATOR, snap: null,
    text: labText(l.lab, l.model),
  }));
  older.forEach((a) => ledger.push(R(`S-${a.id}`, (now - a.decision!.atMs) / HOUR, 'Karar', a.wellId, `Operatör onayladı: ${a.decision!.label}`, OPERATOR, a.id)));
  ledger.sort((a, b) => b.atMs - a.atMs);
  labs.sort((a, b) => b.atMs - a.atMs);
  return { alerts, ledger, labResults: labs };
}

export function initialState(now = Date.now()): State {
  const h = seedHistory(now);
  const s: State = {
    wells: WELLS.map((w) => ({ ...w })),
    alerts: h.alerts,
    ledger: h.ledger,
    workOrders: [],
    labRequests: [
      { id: 'LAB-0007', wellId: 3, requestedAt: 'Bugün 08:45', status: 'bekliyor', origin: 'Operatör', reason: 'Öneri doğrulama' },
      { id: 'LAB-0006', wellId: 2, requestedAt: 'Dün 10:20', status: 'bekliyor', origin: 'Operatör', reason: 'Rutin kontrol' },
    ],
    labResults: h.labResults,
    activity: [
      { id: 'a1', icon: 'check', tone: 'green', title: 'Model yeniden ayarlandı', when: 'Dün 18:20' },
      { id: 'a2', icon: 'drop', tone: 'orange', title: 'Kuyu 2 izlemeye alındı', when: 'Dün 09:10' },
      { id: 'a3', icon: 'flask', tone: 'blue', title: 'Numune istendi · Kuyu 3', when: 'Bugün 08:45' },
      { id: 'a4', icon: 'wrench', tone: 'gray', title: 'Kuyu 4 vanası elle çalıştırılıyor', when: '2 gün önce' },
    ],
    events: [], mode: defaultMode(), firstAlert: {}, netLog: [],
    clock: now, seq: 0, toast: null,
  };
  // the demo opens with the open recommendation for the real baseline (Kuyu 3 / SK8 is above the limit)
  return recordNet(syncAlerts(s, now), now);
}

// ---------- helpers ----------
const hhmm = (ms: number) => new Date(ms).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' });
const calDate = (ms: number) => new Date(ms).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric' });
const SEV_ORDER: Record<Severity, number> = { 'YÜKSEK': 0, ORTA: 1, 'BİLGİ': 2 };

/** Status as of `now`: an expired snooze counts as open again. */
export function effStatus(a: AlertItem, now: number): AlertStatus {
  if (a.status === 'ertelendi' && (a.decision?.snoozeUntil ?? 0) <= now) return 'acik';
  return a.status;
}
export const sortAlerts = (a: AlertItem, b: AlertItem) => SEV_ORDER[a.severity] - SEV_ORDER[b.severity] || a.startedHoursAgo - b.startedHoursAgo;

const activityFor: Record<ActionKey, { icon: ActivityIcon; tone: ActivityTone; title: (w: string) => string }> = {
  devam: { icon: 'check', tone: 'green', title: (w) => `${w} çalışmaya devam ediyor` },
  izle: { icon: 'eye', tone: 'orange', title: (w) => `${w} izlemeye alındı` },
  numune: { icon: 'flask', tone: 'blue', title: (w) => `Numune istendi · ${w}` },
  karistir: { icon: 'merge', tone: 'blue', title: (w) => `Karışım uygulandı · ${w}` },
  durdur: { icon: 'pause', tone: 'red', title: (w) => `${w} durduruldu` },
  sensor: { icon: 'wrench', tone: 'gray', title: (w) => `Sensör kontrolü istendi · ${w}` },
};

const liveAt = (s: State, now: number) => liveWells(s.wells, s.events, s.mode, now);
const wellName = (s: State, id: number) => s.wells.find((w) => w.id === id)?.name ?? `Kuyu ${id}`;

/** Ledger rows stamped with the sensor values, estimate band, mode, limit and a 6 h trend at that moment (newest first). */
interface RowIn { type: LedgerType; wellId?: number; text: string; who: string; alertId?: string; detail?: string; detailSrc?: 'ai' | 'offline' }
function rowsOf(s: State, now: number, seq: number, items: RowIn[]): LedgerEntry[] {
  const live = liveAt(s, now);
  return items.map((it, i) => {
    const w = live.find((x) => x.id === it.wellId);
    const snap: LedgerSnap = {
      ec: w?.conductivity != null ? Math.round(w.conductivity) : null, temp: w?.temperature ?? null, flow: w?.flow ?? null, level: w?.level ?? null,
      boron: w?.suspended ? null : w?.boron ?? null, lo: w?.suspended ? null : w?.boronLo ?? null, hi: w?.suspended ? null : w?.boronHi ?? null,
      mode: modeLabel(s.mode), limit: limitOf(s.mode),
      spark: it.wellId ? liveSeries(it.wellId, 6, s.events, now).map((p) => p.boron) : [],
    };
    return { id: `L${seq}-${i}`, atMs: now, ...it, snap };
  }).reverse();
}
const addRows = (s: State, rows: LedgerEntry[]) => [...rows, ...s.ledger].slice(0, 800);

/** Virtual Modbus commands for the pump-connected wells whose flow changed between two base-well lists. */
function modbusLines(before: Well[], after: Well[]): string[] {
  const out: string[] = [];
  after.forEach((w, i) => {
    if ((before[i].flow ?? 0) === (w.flow ?? 0) || !w.pumpConnected) return;
    out.push(`Modbus komutu gönderildi: K${w.id} → %${Math.round(((w.flow ?? 0) / w.capacity) * 100)} (sanal)`);
  });
  return out;
}

// ---------- alerts raised by live conditions ----------
interface Desired { key: string; wellId: number; source: Source; severity: Severity; title: string; boron: number }

function desiredAlerts(s: State, live: LiveWell[]): Desired[] {
  const out: Desired[] = [];
  for (const w of live) {
    if (w.status === 'bakimda' || w.status === 'durduruldu' || w.boron == null) continue;
    const mine = s.events.filter((e) => e.wellId === w.id).sort((a, b) => b.startMs - a.startMs);
    const episode = mine[0] ? mine[0].id : `base-${s.mode.kind}-${s.mode.option}`;
    const fault = mine.find((e) => EVENT_PROFILES[e.type].sensorFault);
    const d = { wellId: w.id, boron: w.boron };
    if (w.sensorFault && fault) {
      out.push({ ...d, key: `${w.id}:sensor:${fault.id}`, source: 'sensor_fault', severity: 'ORTA', title: 'iletkenlik sensörü şüpheli' });
    } else if (w.source === 'salinity') {
      out.push({ ...d, key: `${w.id}:salinity:${episode}`, source: 'salinity', severity: 'ORTA', title: 'tuzlanma şüphesi (bor alarmı değil)' });
    } else if (w.band === 'normal' && w.source === 'geothermal') {
      // precursor: EC and temperature move together while boron is still low
      out.push({ ...d, key: `${w.id}:geo:${episode}`, source: 'geothermal', severity: 'ORTA', title: 'jeotermal karışım belirtisi' });
    } else if (w.band !== 'normal') {
      const crit = w.band === 'crit';
      out.push({ ...d, key: `${w.id}:bor:${episode}:${w.band}`, source: w.source, severity: crit ? 'YÜKSEK' : 'ORTA', title: crit ? 'bor sınırı aşıldı' : 'tahmini bor sınıra yaklaşıyor' });
    }
  }
  return out;
}

/** Opens alerts for new conditions and drops open alerts whose condition is gone. Returns `s` itself if nothing changed. */
function syncAlerts(s: State, now: number): State {
  const want = desiredAlerts(s, liveAt(s, now));
  const wantKeys = new Set(want.map((d) => d.key));
  const dropped = s.alerts.filter((a) => a.auto && a.status === 'acik' && !wantKeys.has(a.key ?? ''));
  let alerts = s.alerts.filter((a) => !dropped.includes(a));
  let seq = s.seq;
  let firstAlert = s.firstAlert ?? {};
  const created: { row: RowIn }[] = [];
  for (const d of want) {
    const existing = alerts.find((a) => a.key === d.key);
    if (existing) {
      if (existing.status === 'acik' && existing.severity !== d.severity) alerts = alerts.map((a) => (a === existing ? { ...a, severity: d.severity } : a));
      continue;
    }
    const same = dropped.find((a) => a.wellId === d.wellId && a.title === d.title && a.source === d.source);
    if (same) {
      alerts = [{ ...same, key: d.key, severity: d.severity }, ...alerts];
      continue;
    }
    seq += 1;
    const ev = s.events.filter((e) => e.wellId === d.wellId).sort((a, b) => b.startMs - a.startMs)[0];
    const id = `UYR-${String(200 + seq).padStart(4, '0')}`;
    const kp = d.key.split(':');
    const ep = `${kp[0]}:${kp[2]}`; // well + episode: precursor, warning and critical alerts of one episode share it
    const first = firstAlert[ep] ?? now;
    firstAlert = { ...firstAlert, [ep]: first };
    let leadH: number | undefined;
    if (ev && !EVENT_PROFILES[ev.type].sensorFault && d.source !== 'salinity') {
      const base = s.wells.find((w) => w.id === d.wellId);
      const cross = base ? hoursToLimit(base, ev.type, limitOf(s.mode)) : null;
      if (cross != null) leadH = +Math.max(0, cross - elapsedH(ev, first)).toFixed(2);
    }
    alerts = [{
      id, severity: d.severity, wellId: d.wellId, title: d.title, source: d.source,
      startedHoursAgo: ev ? +elapsedH(ev, now).toFixed(1) : 48, owner: OPERATOR, status: 'acik', key: d.key, auto: true, ep, leadH,
    }, ...alerts];
    const text = d.title === 'jeotermal karışım belirtisi' ? `Jeotermal karışım belirtisi — iletkenlik ve sıcaklık birlikte yükseliyor, tahmini bor ${trFmt(d.boron)} mg/l (sınır ${fmtLimit(limitOf(s.mode))})`
      : d.source === 'geothermal' ? `Jeotermal karışım şüphesi — tahmini bor ${trFmt(d.boron)} mg/l (sınır ${fmtLimit(limitOf(s.mode))})`
      : d.source === 'salinity' ? 'Tuzlanma şüphesi — iletkenlik arttı, sıcaklık sabit (bor alarmı değil)'
      : d.source === 'sensor_fault' ? 'Sensör şüpheli — iletkenlikte ani sıçrama'
      : `Tahmini bor ${trFmt(d.boron)} mg/l (sınır ${fmtLimit(limitOf(s.mode))}) · ${d.title}`;
    created.push({ row: { type: 'Uyarı', wellId: d.wellId, text, who: SYSTEM_ACTOR, alertId: id } });
  }
  const changed = alerts.length !== s.alerts.length || alerts.some((a, i) => a !== s.alerts[i]);
  if (!changed) return s;
  const next: State = { ...s, alerts, seq, firstAlert };
  return created.length ? { ...next, ledger: addRows(next, rowsOf(next, now, seq, created.map((c) => c.row))) } : next;
}

/** Marks scenarios whose well has shown the first sign (status change or an alert for this episode). */
function detect(s: State, now: number): State {
  if (!s.events.some((e) => !e.detectedMs)) return s;
  const live = liveAt(s, now), base = liveWells(s.wells, [], s.mode, now);
  const events = s.events.map((e) => {
    if (e.detectedMs) return e;
    const l = live.find((w) => w.id === e.wellId), b = base.find((w) => w.id === e.wellId);
    const alerted = s.alerts.some((a) => a.auto && a.key?.includes(e.id));
    return (l && b && l.status !== b.status) || alerted ? { ...e, detectedMs: now } : e;
  });
  return events.some((e, i) => e !== s.events[i]) ? { ...s, events } : s;
}

// ---------- verification of applied plans ----------
export const pendingVerify = (s: State) => s.alerts.some((a) => a.decision?.verifyAtMs && !a.decision.verification);

function verify(s: State, now: number): State {
  let next = s;
  for (const al of s.alerts) {
    const d = al.decision;
    if (!d?.verifyAtMs || d.verification || now < d.verifyAtMs) continue;
    const boron = networkBoron(liveAt(next, now));
    const limit = limitOf(next.mode);
    const ok = boron != null && boron < limit;
    const seq = next.seq + 1;
    const v: Verification = { atMs: now, boron, ok, limit };
    const text = ok ? `Hedefe ulaşıldı: şebeke bor ${trFmt(boron!)} mg/l (sınır ${fmtLimit(limit)})` : `Hedefe ulaşılamadı: şebeke bor ${boron == null ? '—' : trFmt(boron)} mg/l (sınır ${fmtLimit(limit)}) — numune önerilir`;
    next = {
      ...next, seq,
      alerts: next.alerts.map((x) => (x.id === al.id ? { ...x, decision: { ...d, verification: v } } : x)),
      ledger: addRows(next, rowsOf(next, now, seq, [{ type: 'Doğrulama', wellId: al.wellId, text: `Doğrulama · ${text}`, who: SYSTEM_ACTOR, alertId: al.id }])),
      toast: { id: seq, text },
    };
  }
  return next;
}

/** Appends to the compliance log whenever the network boron crosses the limit. */
function recordNet(s: State, now: number): State {
  const b = networkBoron(liveAt(s, now));
  const ok = b == null || b < limitOf(s.mode);
  const log = s.netLog ?? [];
  if (log.length && log[log.length - 1].ok === ok) return s;
  return { ...s, netLog: [...log, { t: now, ok }].slice(-400) };
}

// ---------- reducer ----------
type Act =
  | { type: 'apply'; alertId: string; which: 'primary' | 'alternative'; now: number }
  | { type: 'manual'; alertId: string; which: 'primary' | 'alternative'; now: number }
  | { type: 'workDone'; id: string; now: number }
  | { type: 'reject'; alertId: string; reason: string; now: number }
  | { type: 'snooze'; alertId: string; now: number }
  | { type: 'undo'; alertId: string; now: number }
  | { type: 'labRequest'; wellId: number; reason: string; now: number }
  | { type: 'labSave'; wellId: number; reqId?: string; lab: number; dateMs: number; ec?: number; cl?: number; summary?: string; summarySrc?: 'ai' | 'offline'; now: number }
  | { type: 'addEvent'; eventType: EventType; wellId: number; now: number }
  | { type: 'clearEvents'; now: number }
  | { type: 'setMode'; mode: Mode; now: number }
  | { type: 'tick'; now: number }
  | { type: 'reset' }
  | { type: 'dismissToast' }
  | { type: 'addWell'; well: NewWell; now: number };

/** Decision + approval side effects shared by "Onayla ve pompalara gönder", "Alternatifi uygula" and the manual path. */
function decide(s: State, a: { alertId: string; which: 'primary' | 'alternative'; now: number }, manual: boolean): State {
  const al = s.alerts.find((x) => x.id === a.alertId);
  if (!al || effStatus(al, a.now) !== 'acik') return s;
  const rec = recommend(al, liveAt(s, a.now), ctxOf(s.mode));
  const opt = a.which === 'alternative' ? rec.alternative : rec.primary;
  if (!opt) return s;
  if (!manual && opt.manual) return s; // a well without a pump controller can only be handled by a work order
  if (manual && opt.pumps.length === 0) return s; // nothing to do by hand for sample / watch / sensor actions
  const wn = wellName(s, al.wellId);
  const seq = s.seq + 1;
  const did = `K-${String(seq).padStart(3, '0')}`;
  const after = applyPlan(s.wells, opt.plan);
  const touched = s.wells.filter((w, i) => after[i] !== w);
  const labs: LabRequest[] = opt.plan.sample != null
    ? [{ id: `LAB-${String(100 + seq)}`, wellId: opt.plan.sample, requestedAt: `Bugün ${hhmm(a.now)}`, status: 'bekliyor', origin: 'Öneri', reason: 'Öneri doğrulama', decisionId: did,
      modelEst: liveAt(s, a.now).find((w) => w.id === opt.plan.sample)?.boron ?? undefined, ec: liveAt(s, a.now).find((w) => w.id === opt.plan.sample)?.conductivity ?? undefined }]
    : [];
  const kind: DecisionKind = manual ? 'manuel' : a.which === 'alternative' ? 'alternatif' : 'onay';
  const wo: WorkOrder | null = manual ? { id: `IS-${String(seq).padStart(3, '0')}`, alertId: al.id, decisionId: did, wellId: al.wellId, text: opt.workOrder, createdMs: a.now } : null;
  const modbus = manual ? [] : modbusLines(s.wells, after);
  const pumpsMove = opt.pumps.length > 0;
  const decision: DecisionRec = {
    id: did, kind, action: opt.action, label: opt.label, at: hhmm(a.now), atMs: a.now, by: OPERATOR, snapshot: rec, chosen: opt, modbus,
    replyAtMs: !manual && pumpsMove ? a.now + PUMP_REPLY_MS : undefined,
    verifyAtMs: !manual && pumpsMove ? a.now + VERIFY_SIM_MS : undefined,
    workOrderId: wo?.id,
    undo: { wells: manual ? [] : touched, labIds: labs.map((l) => l.id) },
  };
  const next: State = { ...s, seq, wells: manual ? s.wells : after, clock: a.now };
  const verb = manual ? 'Operatör onayladı (elle uygulanacak)' : kind === 'onay' ? 'Operatör onayladı' : 'Operatör alternatifi onayladı';
  const rows: RowIn[] = [
    { type: 'Karar', wellId: al.wellId, text: `${verb}: ${opt.label}`, who: OPERATOR, alertId: al.id },
    ...(wo ? [{ type: 'Karar' as const, wellId: al.wellId, text: `İş emri oluşturuldu: ${wo.text}`, who: OPERATOR, alertId: al.id }] : []),
    ...modbus.map((m) => ({ type: 'Pompa komutu' as const, wellId: al.wellId, text: m, who: SYSTEM_ACTOR, alertId: al.id })),
    ...labs.map((l) => ({ type: 'Numune' as const, wellId: l.wellId, text: `Numune istendi: ${wellName(s, l.wellId)} · ${l.reason}`, who: SYSTEM_ACTOR, alertId: al.id })),
  ];
  const meta = activityFor[opt.action];
  return {
    ...next, labRequests: [...labs, ...s.labRequests], workOrders: wo ? [wo, ...s.workOrders] : s.workOrders,
    alerts: s.alerts.map((x) => (x.id === al.id ? { ...x, status: 'uygulandi', decision } : x)),
    activity: [{ id: did, decisionId: did, icon: manual ? 'wrench' : meta.icon, tone: manual ? 'gray' : meta.tone, title: manual ? `İş emri açıldı · ${wn}` : meta.title(wn), when: `Bugün ${hhmm(a.now)}` }, ...s.activity],
    ledger: addRows(next, rowsOf(next, a.now, seq, rows)),
    toast: { id: seq, text: manual ? `İş emri oluşturuldu: ${opt.workOrder}` : `Onaylandı: ${opt.label}. ${opt.effect.split(' · ')[0]}` },
  };
}

function inner(s: State, a: Act): State {
  switch (a.type) {
    case 'reset':
      return { ...initialState(), seq: s.seq + 1, toast: { id: s.seq + 1, text: 'Demo başlangıç durumuna sıfırlandı' } };
    case 'dismissToast':
      return { ...s, toast: null };
    case 'tick':
      return verify({ ...s, clock: a.now }, a.now);
    case 'setMode': {
      const seq = s.seq + 1;
      const next = { ...s, mode: a.mode, clock: a.now, seq };
      const over = liveAt(next, a.now).filter((w) => w.band === 'crit' && w.status !== 'durduruldu' && !w.suspended).map((w) => w.name);
      return {
        ...next,
        ledger: addRows(next, rowsOf(next, a.now, seq, [{ type: 'Mod', text: `Mod değişti: ${modeLabel(a.mode)} · sınır ${fmtLimit(limitOf(a.mode))} mg/l`, who: OPERATOR }])),
        toast: { id: seq, text: `${modeLabel(a.mode)} seçildi: sınır ${fmtLimit(limitOf(s.mode))} → ${fmtLimit(limitOf(a.mode))} mg/l. ${over.length ? `Sınır üstü: ${over.join(', ')}` : 'Tüm kuyular sınırın altında'}` },
      };
    }
    case 'addEvent': {
      const seq = s.seq + 1;
      const id = `EV-${seq}`;
      const events = [...s.events.filter((e) => !(e.wellId === a.wellId && e.type === a.eventType)), { id, type: a.eventType, wellId: a.wellId, startMs: a.now }];
      const wn = wellName(s, a.wellId);
      const label = EVENT_PROFILES[a.eventType].label;
      const next: State = { ...s, events, clock: a.now, seq };
      return {
        ...next,
        ledger: addRows(next, rowsOf(next, a.now, seq, [{ type: 'Senaryo', wellId: a.wellId, text: `Demo senaryosu başlatıldı: ${label} · ${wn}`, who: OPERATOR }])),
        activity: [{ id, icon: 'zap', tone: 'orange', title: `Senaryo: ${label} · ${wn}`, when: `Bugün ${hhmm(a.now)}` }, ...s.activity],
        toast: { id: seq, text: `Senaryo başladı: ${label} · ${wn}` },
      };
    }
    case 'clearEvents': {
      if (!s.events.length) return s;
      const seq = s.seq + 1;
      const next: State = { ...s, events: [], clock: a.now, seq };
      return {
        ...next,
        ledger: addRows(next, rowsOf(next, a.now, seq, [{ type: 'Senaryo', text: 'Demo senaryosu durduruldu', who: OPERATOR }])),
        toast: { id: seq, text: 'Senaryo durduruldu' },
      };
    }
    case 'labRequest': {
      const seq = s.seq + 1;
      const wn = wellName(s, a.wellId);
      const w = liveAt(s, a.now).find((x) => x.id === a.wellId);
      const id = `LAB-${String(100 + seq)}`;
      const next: State = { ...s, seq };
      return {
        ...next,
        labRequests: [{ id, wellId: a.wellId, requestedAt: `Bugün ${hhmm(a.now)}`, status: 'bekliyor', origin: 'Operatör', reason: a.reason, modelEst: w?.suspended ? undefined : w?.boron ?? undefined, ec: w?.conductivity ?? undefined }, ...s.labRequests],
        activity: [{ id: `A-${seq}`, icon: 'flask', tone: 'blue', title: `Numune istendi · ${wn}`, when: `Bugün ${hhmm(a.now)}` }, ...s.activity],
        ledger: addRows(next, rowsOf(next, a.now, seq, [{ type: 'Numune', wellId: a.wellId, text: `Numune istendi: ${wn} · ${a.reason}`, who: OPERATOR }])),
        toast: { id: seq, text: `Numune talebi oluşturuldu · ${wn} · ${a.reason}` },
      };
    }
    case 'labSave': {
      // a result for an explicit request, or an uploaded report: it completes the well's oldest pending request, if any
      const req = a.reqId
        ? s.labRequests.find((l) => l.id === a.reqId && l.status === 'bekliyor')
        : [...s.labRequests].reverse().find((l) => l.wellId === a.wellId && l.status === 'bekliyor');
      if (a.reqId && !req) return s;
      const wellId = req?.wellId ?? a.wellId;
      const seq = s.seq + 1;
      const live = liveAt(s, a.now).find((x) => x.id === wellId);
      const wn = wellName(s, wellId);
      const model = req?.modelEst ?? (live?.suspended ? null : live?.boron ?? null); // the estimate at sampling time
      const ec = a.ec ?? req?.ec ?? live?.conductivity;
      const alertId = (req?.decisionId && s.alerts.find((x) => x.decision?.id === req.decisionId)?.id)
        ?? s.alerts.find((x) => x.wellId === wellId && effStatus(x, a.now) === 'acik')?.id;
      // every new sample re-calibrates the well: boron = boronLab × (EC / ecLab)^2,5
      const wells = ec == null ? s.wells : s.wells.map((w) => (w.id === wellId ? { ...w, calibration: { date: calDate(a.dateMs), ecLab: Math.round(ec), boronLab: a.lab } } : w));
      const next: State = { ...s, seq, wells };
      return {
        ...next,
        labRequests: req ? s.labRequests.map((l) => (l.id === req.id ? { ...l, status: 'tamamlandı' } : l)) : s.labRequests,
        labResults: [{ id: `LS-N${seq}`, wellId, atMs: a.dateMs, lab: a.lab, model, ec: ec ?? undefined, cl: a.cl, summary: a.summary, summarySrc: a.summarySrc }, ...s.labResults],
        activity: [{ id: `A-${seq}`, icon: 'check', tone: 'green', title: `Model yeniden ayarlandı · ${wn}`, when: `Bugün ${hhmm(a.now)}` }, ...s.activity],
        ledger: addRows(next, rowsOf(next, a.now, seq, [{ type: 'Lab sonucu', wellId, text: labText(a.lab, model), who: OPERATOR, alertId, detail: a.summary, detailSrc: a.summarySrc }])),
        toast: { id: seq, text: `Sonuç kaydedildi · ${wn} · model bu kuyuya göre yeniden ayarlandı` },
      };
    }
    case 'addWell': {
      const seq = s.seq + 1;
      const id = Math.max(...s.wells.map((w) => w.id)) + 1;
      const n = a.well;
      const calibration = { date: calDate(a.now), ecLab: n.ec, boronLab: n.boron };
      const boron = estimateBoron(calibration, n.ec);
      const colors = ['#7C3AED', '#0D9488', '#DB2777', '#65A30D'];
      const well: Well = {
        id, name: `Kuyu ${id}`, status: 'guvenli', boron, mixing: mixingOf(boron), conductivity: n.ec, temperature: n.temp, level: 12, flow: n.flow,
        capacity: n.capacity, color: colors[(id - 5) % colors.length], pumpConnected: n.pumpConnected, realId: '', location: n.location, calibration,
      };
      const wells = [...s.wells, well];
      syncSeriesBase(wells);
      const next: State = { ...s, wells, seq, clock: a.now };
      return {
        ...next,
        ledger: addRows(next, rowsOf(next, a.now, seq, [{ type: 'Senaryo', wellId: id, text: `Kuyu eklendi: ${well.name} · ${n.location}`, who: OPERATOR }])),
        toast: { id: seq, text: `${well.name} eklendi` },
      };
    }
    case 'apply': return decide(s, a, false);
    case 'manual': return decide(s, a, true);
    case 'workDone': {
      const wo = s.workOrders.find((w) => w.id === a.id && !w.doneMs);
      const al = wo && s.alerts.find((x) => x.id === wo.alertId);
      const d = al?.decision;
      if (!wo || !al || !d?.chosen) return s;
      const after = applyPlan(s.wells, d.chosen.plan);
      const touched = s.wells.filter((w, i) => after[i] !== w);
      const seq = s.seq + 1;
      const pumpsMove = d.chosen.pumps.length > 0;
      const decision: DecisionRec = { ...d, undo: { wells: touched, labIds: d.undo?.labIds ?? [] }, verifyAtMs: pumpsMove ? a.now + VERIFY_SIM_MS : undefined };
      const next: State = { ...s, seq, wells: after, clock: a.now };
      return {
        ...next,
        workOrders: s.workOrders.map((w) => (w.id === wo.id ? { ...w, doneMs: a.now } : w)),
        alerts: s.alerts.map((x) => (x.id === al.id ? { ...x, decision } : x)),
        ledger: addRows(next, rowsOf(next, a.now, seq, [{ type: 'İş emri', wellId: wo.wellId, text: `İş emri tamamlandı: ${wo.text}`, who: FIELD_TEAM, alertId: al.id }])),
        activity: [{ id: `A-${seq}`, icon: 'check', tone: 'green', title: `İş emri tamamlandı · ${wellName(s, wo.wellId)}`, when: `Bugün ${hhmm(a.now)}` }, ...s.activity],
        toast: { id: seq, text: `İş emri tamamlandı: ${wo.text}` },
      };
    }
    case 'reject':
    case 'snooze': {
      const al = s.alerts.find((x) => x.id === a.alertId);
      if (!al || effStatus(al, a.now) !== 'acik') return s;
      const rec = recommend(al, liveAt(s, a.now), ctxOf(s.mode));
      const seq = s.seq + 1;
      const did = `K-${String(seq).padStart(3, '0')}`;
      const wn = wellName(s, al.wellId);
      const rej = a.type === 'reject';
      const until = a.now + SNOOZE_MS;
      const decision: DecisionRec = {
        id: did, kind: rej ? 'red' : 'ertele', label: rej ? 'Reddedildi' : 'Ertelendi', at: hhmm(a.now), atMs: a.now, by: OPERATOR,
        reason: rej ? a.reason : undefined, snoozeUntil: rej ? undefined : until, snapshot: rec, undo: { wells: [], labIds: [] },
      };
      const next: State = { ...s, seq, clock: a.now };
      return {
        ...next,
        alerts: s.alerts.map((x) => (x.id === al.id ? { ...x, status: rej ? 'reddedildi' : 'ertelendi', decision } : x)),
        activity: [{ id: did, decisionId: did, icon: rej ? 'x' : 'clock', tone: 'gray', title: rej ? `${wn} önerisi reddedildi` : `${wn} önerisi 1 saat ertelendi`, when: `Bugün ${hhmm(a.now)}` }, ...s.activity],
        ledger: addRows(next, rowsOf(next, a.now, seq, [{ type: 'Karar', wellId: al.wellId, text: rej ? `Operatör reddetti (${a.reason}): ${rec.primary.label}` : `Operatör erteledi (1 saat): ${rec.primary.label}`, who: OPERATOR, alertId: al.id }])),
        toast: { id: seq, text: rej ? `Öneri reddedildi · ${a.reason}` : `Öneri ertelendi · ${hhmm(until)}'e kadar` },
      };
    }
    case 'undo': {
      const al = s.alerts.find((x) => x.id === a.alertId);
      const d = al?.decision;
      if (!al || !d?.undo) return s;
      const prev = new Map(d.undo.wells.map((w) => [w.id, w]));
      const restored = s.wells.map((w) => prev.get(w.id) ?? w);
      const seq = s.seq + 1;
      const revert = modbusLines(s.wells, restored);
      const next: State = { ...s, seq, wells: restored, clock: a.now };
      return {
        ...next,
        labRequests: s.labRequests.filter((l) => !d.undo!.labIds.includes(l.id)),
        workOrders: s.workOrders.filter((w) => w.decisionId !== d.id),
        // an alert whose condition is gone is dropped by the next sync; otherwise it is open again
        alerts: s.alerts.map((x) => (x.id === al.id ? { ...x, status: 'acik', decision: undefined } : x)),
        activity: s.activity.filter((x) => x.decisionId !== d.id),
        ledger: addRows(next, rowsOf(next, a.now, seq, [
          { type: 'Karar', wellId: al.wellId, text: `Operatör kararı geri aldı: ${d.label}`, who: OPERATOR, alertId: al.id },
          ...revert.map((m) => ({ type: 'Pompa komutu' as const, wellId: al.wellId, text: m, who: SYSTEM_ACTOR, alertId: al.id })),
        ])),
        toast: { id: seq, text: 'Karar geri alındı · önceki durum geri yüklendi' },
      };
    }
  }
}

export function reducer(s: State, a: Act): State {
  const n = inner(s, a);
  if (n === s || a.type === 'dismissToast' || a.type === 'reset') return n;
  const now = 'now' in a ? a.now : Date.now();
  return recordNet(detect(syncAlerts(n, now), now), now);
}

// ---------- persistence ----------
function load(): State {
  let s: State | null = null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw) as State;
      if (Array.isArray(p.wells) && Array.isArray(p.alerts) && Array.isArray(p.ledger) && Array.isArray(p.workOrders) && Array.isArray(p.netLog) && p.firstAlert && Array.isArray(p.labRequests) && Array.isArray(p.activity)
        && Array.isArray(p.labResults) && Array.isArray(p.events) && p.mode && MODES[p.mode.kind]) {
        s = { ...p, toast: null, clock: Date.now() };
      }
    }
  } catch { /* fall through to the seed */ }
  const st = s ?? initialState();
  syncSeriesBase(st.wells);
  return syncAlerts(st, st.clock);
}

// ---------- context ----------
interface Api {
  state: ViewState;
  approve: (alertId: string) => void;
  applyAlternative: (alertId: string) => void;
  applyManual: (alertId: string, which: 'primary' | 'alternative') => void;
  markWorkDone: (id: string) => void;
  reject: (alertId: string, reason: string) => void;
  snooze: (alertId: string) => void;
  undo: (alertId: string) => void;
  reset: () => void;
  dismissToast: () => void;
  requestSample: (wellId: number, reason: string) => void;
  enterLabResult: (id: string, lab: number, dateMs: number) => void;
  saveLabSample: (input: LabSaveInput) => void;
  setMode: (mode: Mode) => void;
  addWell: (well: NewWell) => void;
  addEvent: (type: EventType, wellId: number) => void;
  clearEvents: () => void;
}
export interface NewWell { location: string; ec: number; temp: number; boron: number; flow: number; capacity: number; pumpConnected: boolean }
export interface LabSaveInput { wellId: number; lab: number; dateMs: number; ec?: number; cl?: number; summary?: string; summarySrc?: 'ai' | 'offline' }
const StoreCtx = createContext<Api | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [raw, dispatch] = useReducer(reducer, undefined, load);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...raw, toast: null })); } catch { /* storage unavailable */ }
  }, [raw]);

  // While a scenario runs, or a pump reply / verification is pending, tick so values, charts, statuses and progress follow live.
  const running = raw.events.length > 0 || pendingVerify(raw) || raw.alerts.some((a) => a.decision?.replyAtMs && a.decision.replyAtMs > raw.clock);
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(() => dispatch({ type: 'tick', now: Date.now() }), TICK_MS);
    return () => window.clearInterval(id);
  }, [running]);

  const approve = useCallback((alertId: string) => dispatch({ type: 'apply', alertId, which: 'primary', now: Date.now() }), []);
  const applyAlternative = useCallback((alertId: string) => dispatch({ type: 'apply', alertId, which: 'alternative', now: Date.now() }), []);
  const applyManual = useCallback((alertId: string, which: 'primary' | 'alternative') => dispatch({ type: 'manual', alertId, which, now: Date.now() }), []);
  const markWorkDone = useCallback((id: string) => dispatch({ type: 'workDone', id, now: Date.now() }), []);
  const reject = useCallback((alertId: string, reason: string) => dispatch({ type: 'reject', alertId, reason, now: Date.now() }), []);
  const snooze = useCallback((alertId: string) => dispatch({ type: 'snooze', alertId, now: Date.now() }), []);
  const undo = useCallback((alertId: string) => dispatch({ type: 'undo', alertId, now: Date.now() }), []);
  const reset = useCallback(() => dispatch({ type: 'reset' }), []);
  const dismissToast = useCallback(() => dispatch({ type: 'dismissToast' }), []);
  const requestSample = useCallback((wellId: number, reason: string) => dispatch({ type: 'labRequest', wellId, reason, now: Date.now() }), []);
  const enterLabResult = useCallback((id: string, lab: number, dateMs: number) => dispatch({ type: 'labSave', wellId: 0, reqId: id, lab, dateMs, now: Date.now() }), []);
  const saveLabSample = useCallback((input: LabSaveInput) => dispatch({ type: 'labSave', ...input, now: Date.now() }), []);
  const addWell = useCallback((well: NewWell) => dispatch({ type: 'addWell', well, now: Date.now() }), []);
  const setMode = useCallback((mode: Mode) => dispatch({ type: 'setMode', mode, now: Date.now() }), []);
  const addEvent = useCallback((type: EventType, wellId: number) => dispatch({ type: 'addEvent', eventType: type, wellId, now: Date.now() }), []);
  const clearEvents = useCallback(() => dispatch({ type: 'clearEvents', now: Date.now() }), []);

  const state = useMemo<ViewState>(() => ({
    ...raw, baseWells: raw.wells, wells: liveWells(raw.wells, raw.events, raw.mode, raw.clock),
    now: raw.clock, limit: limitOf(raw.mode), ctx: ctxOf(raw.mode), modeText: modeLabel(raw.mode),
  }), [raw]);

  const value = useMemo<Api>(() => ({ state, approve, applyAlternative, applyManual, markWorkDone, reject, snooze, undo, reset, dismissToast, requestSample, enterLabResult, saveLabSample, setMode, addWell, addEvent, clearEvents }),
    [state, approve, applyAlternative, applyManual, markWorkDone, reject, snooze, undo, reset, dismissToast, requestSample, enterLabResult, saveLabSample, setMode, addWell, addEvent, clearEvents]);
  return <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>;
}

export function useStore(): Api {
  const c = useContext(StoreCtx);
  if (!c) throw new Error('useStore must be used inside StoreProvider');
  return c;
}

// ---------- selectors ----------
export const openAlerts = (s: ViewState, now = Date.now()) => s.alerts.filter((a) => effStatus(a, now) === 'acik').sort(sortAlerts);

/** Open alerts whose primary recommendation needs an operator intervention (Karıştır / Durdur). */
export function pendingActions(s: ViewState, now = Date.now()) {
  return openAlerts(s, now)
    .map((alert) => ({ alert, rec: recommend(alert, s.wells, s.ctx) }))
    .filter(({ rec }) => rec.primary.action === 'karistir' || rec.primary.action === 'durdur');
}

export const pendingLabCount = (s: ViewState) => s.labRequests.filter((l) => l.status === 'bekliyor').length;

export interface Network { boron: number | null; flow: number; running: number; mixing: number | null }
/** Header KPIs. Boron, running count and flow come from the same `netState` the recommendations use. */
export function network(wells: Well[]): Network {
  let q = 0, qm = 0;
  for (const w of wells) {
    if (w.status === 'bakimda' || w.status === 'durduruldu' || w.mixing == null || !w.flow) continue;
    q += w.flow; qm += w.flow * w.mixing;
  }
  const n = netState(wells);
  return { boron: n.boron, flow: n.flow, running: n.running, mixing: q > 0 ? qm / q : null };
}
export const BASELINE: Network = network(liveWells(WELLS, [], defaultMode(), 0));
export { runningCount, totalFlow };

/** The alert a well's page should show: most severe open one, else the latest decided one. */
export function alertForWell(s: ViewState, wellId: number, now = Date.now()): { alert: AlertItem; others: number } | null {
  const mine = s.alerts.filter((a) => a.wellId === wellId);
  const open = mine.filter((a) => effStatus(a, now) === 'acik').sort(sortAlerts);
  if (open.length) return { alert: open[0], others: open.length - 1 };
  const decided = mine.filter((a) => a.decision?.atMs).sort((a, b) => (b.decision!.atMs) - (a.decision!.atMs));
  return decided.length ? { alert: decided[0], others: 0 } : null;
}

export interface WellChip { action: ActionKey; applied: boolean }
/** Small chip for well cards: pending recommendation, else the applied action, else "devam" for normal wells. */
export function wellChip(s: ViewState, wellId: number, now = Date.now()): WellChip | null {
  const open = openAlerts(s, now).filter((a) => a.wellId === wellId);
  if (open.length) return { action: recommend(open[0], s.wells, s.ctx).primary.action, applied: false };
  const applied = s.alerts
    .filter((a) => a.wellId === wellId && a.status === 'uygulandi' && a.decision?.atMs)
    .sort((a, b) => b.decision!.atMs - a.decision!.atMs)[0];
  if (applied?.decision?.action) return { action: applied.decision.action, applied: true };
  const w = s.wells.find((x) => x.id === wellId);
  if (w && w.boron != null && w.status !== 'bakimda' && w.status !== 'durduruldu' && w.band === 'normal') return { action: 'devam', applied: false };
  return null;
}
