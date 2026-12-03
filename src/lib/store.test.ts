import { describe, expect, it } from 'vitest';
import { enoughData, impactOf, summarySentence } from './impact';
import { initialState, reducer, openAlerts, network, type State, type ViewState } from './store';
import { ctxOf, limitOf, liveWells, modeLabel } from './sim';
import { networkBoron } from './recommend';
import { recommend } from './recommend';
import { MODES, VERIFY_SIM_MS } from '../config/constants';
import { boron, recommendedMaxFlow, Q_MAX, Q_MIN } from './twin';

const T0 = Date.UTC(2026, 11, 2, 11, 0, 0);
const run = (s: State, ...acts: Parameters<typeof reducer>[1][]) => acts.reduce(reducer, s);
const view = (s: State, now: number): ViewState => ({
  ...s, baseWells: s.wells, wells: liveWells(s.wells, s.events, s.mode, now), now, limit: limitOf(s.mode), ctx: ctxOf(s.mode), modeText: modeLabel(s.mode),
});
/** Advances the simulated clock in 1 s ticks like the app does. */
const advance = (s: State, from: number, ms: number) => { let st = s; for (let t = from + 1000; t <= from + ms; t += 1000) st = reducer(st, { type: 'tick', now: t }); return st; };

describe('scenario → recommendation → approval → verification', () => {
  const started = run(initialState(T0), { type: 'addEvent', eventType: 'jeotermal', wellId: 1, now: T0 });
  const s1 = advance(started, T0, 15_000);

  it('Kuyu 1 turns critical, an alert opens and detection time is recorded', () => {
    const v = view(s1, T0 + 15_000);
    expect(v.wells.find((w) => w.id === 1)!.status).toBe('riskli');
    const open = openAlerts(v, T0 + 15_000);
    expect(open.some((a) => a.wellId === 1 && a.source === 'geothermal')).toBe(true);
    expect(s1.events[0].detectedMs).toBeGreaterThan(T0);
  });

  it('all numbers on the card, the KPIs and the plan agree', () => {
    const now = T0 + 15_000;
    const v = view(s1, now);
    const al = openAlerts(v, now).find((a) => a.wellId === 1)!;
    const rec = recommend(al, v.wells, v.ctx);
    expect(rec.primary.before.boron).toBeCloseTo(network(v.wells).boron!, 12);
    expect(rec.primary.before.running).toBe(network(v.wells).running);
    expect(rec.primary.before.flow).toBeCloseTo(network(v.wells).flow, 12);
    expect(rec.why).toMatch(/iletkenlik %\d+, sıcaklık \d+ °C arttı/);
  });

  it('approve → command, pump reply, verification; ledger chain is linked', () => {
    const t = T0 + 15_000;
    const al = openAlerts(view(s1, t), t).find((a) => a.wellId === 1)!;
    const s2 = reducer(s1, { type: 'apply', alertId: al.id, which: 'primary', now: t });
    const d = s2.alerts.find((a) => a.id === al.id)!.decision!;
    expect(d.modbus!.length).toBeGreaterThan(0);
    expect(d.verification).toBeUndefined();
    const s3 = advance(s2, t, VERIFY_SIM_MS + 2000);
    const d3 = s3.alerts.find((a) => a.id === al.id)!.decision!;
    expect(d3.verification).toBeDefined();
    expect(d3.verification!.ok).toBe(true); // drinking water: stop and switch brings the network under the limit
    const chain = s3.ledger.filter((e) => e.alertId === al.id).map((e) => e.type);
    expect(chain).toEqual(expect.arrayContaining(['Uyarı', 'Karar', 'Pompa komutu', 'Doğrulama']));
    // pump speeds changed on the base wells
    expect(s3.wells.find((w) => w.id === 1)!.status).toBe('durduruldu');
    expect(d3.chosen!.action).toBe('durdur');
  });
});

describe('Kuyu 4 (no pump controller)', () => {
  it('Modbus approval is refused; the work order path closes with "Yapıldı"', () => {
    let s = advance(run(initialState(T0), { type: 'addEvent', eventType: 'jeotermal', wellId: 4, now: T0 }), T0, 15_000);
    const t = T0 + 15_000;
    const al = openAlerts(view(s, t), t).find((a) => a.wellId === 4)!;
    expect(al).toBeDefined();
    const rec = recommend(al, view(s, t).wells, view(s, t).ctx);
    expect(rec.primary.manual).toBe(true);
    expect(reducer(s, { type: 'apply', alertId: al.id, which: 'primary', now: t })).toBe(s);
    s = reducer(s, { type: 'manual', alertId: al.id, which: 'primary', now: t });
    expect(s.workOrders).toHaveLength(1);
    const before = s.wells.find((w) => w.id === 4)!.flow;
    s = reducer(s, { type: 'workDone', id: s.workOrders[0].id, now: t + 1000 });
    expect(s.workOrders[0].doneMs).toBeDefined();
    expect(s.wells.find((w) => w.id === 4)!.flow).not.toBe(before);
    expect(s.ledger.some((e) => e.type === 'İş emri' && e.alertId === al.id)).toBe(true);
  });
});

describe('salinity', () => {
  it('raises no boron alarm, source is salinity, advice is a sample', () => {
    const s = advance(run(initialState(T0), { type: 'addEvent', eventType: 'tuzlanma', wellId: 1, now: T0 }), T0, 15_000);
    const t = T0 + 15_000;
    const v = view(s, t);
    const w1 = v.wells.find((w) => w.id === 1)!;
    expect(w1.source).toBe('salinity');
    expect(w1.band).toBe('normal');
    const al = openAlerts(v, t).filter((a) => a.wellId === 1);
    expect(al.every((a) => a.source === 'salinity')).toBe(true);
    expect(recommend(al[0], v.wells, v.ctx).primary.action).toBe('numune');
  });
});

describe('real Alaşehir baseline', () => {
  const v0 = view(initialState(T0), T0);
  const REAL = { 1: { b: 0.058, ec: 898, t: 22.7 }, 2: { b: 1.188, ec: 1265, t: 21.8 }, 3: { b: 4.471, ec: 1063, t: 23.7 }, 4: { b: 0.88, ec: 7910, t: 21.9 } } as const;
  it('starts at the real values (SK13, SK2, SK8, SK12), no scenario running', () => {
    for (const [id, r] of Object.entries(REAL)) {
      const w = v0.wells.find((x) => x.id === +id)!;
      expect(w.boron!).toBeCloseTo(r.b, 6); expect(w.conductivity!).toBeCloseTo(r.ec, 6); expect(w.temperature!).toBeCloseTo(r.t, 6);
    }
  });
  it('opens in İçme suyu · WHO 2,4 with the Kuyu 3 recommendation already open', () => {
    expect(limitOf(v0.mode)).toBe(2.4);
    const open = openAlerts(v0, T0);
    expect(open.map((a) => a.wellId)).toEqual([3]);
    expect(recommend(open[0], v0.wells, v0.ctx).primary.action).toBe('durdur');
  });
  it('lab history = the real samples; Kuyu 4 has only the yağışlı one', () => {
    const n = (id: number) => v0.labResults.filter((l) => l.wellId === id).length;
    expect([n(1), n(2), n(3), n(4)]).toEqual([2, 2, 2, 1]);
  });
  it('mode matrix (printed): status per well', () => {
    const rows: string[] = [];
    for (const [kind, opts] of Object.entries(MODES)) for (const o of opts.options) {
      const s = run(initialState(T0), { type: 'setMode', mode: { kind: kind as 'icme' | 'sulama', option: o.key }, now: T0 });
      const v = view(s, T0);
      rows.push(`${opts.label} ${o.label} ${o.limit}: ` + v.wells.map((w) => `K${w.id}=${w.band}`).join(' ') + ` · şebeke ${v.wells.length ? networkBoron(v.wells)!.toFixed(2) : ''}`);
    }
    console.log(rows.join(String.fromCharCode(10)));
  });
});

describe('mode switch changes limit, status and action', () => {
  it('içme: stop and switch · sulama: blend', () => {
    const act = (s: State, t: number) => { const v = view(s, t); return recommend(openAlerts(v, t).find((a) => a.wellId === 3)!, v.wells, v.ctx).primary.action; };
    const base = initialState(T0);
    expect(act(base, T0)).toBe('durdur');
    const zey = run(base, { type: 'setMode', mode: { kind: 'sulama', option: 'zeytin' }, now: T0 });
    expect(limitOf(zey.mode)).toBe(1);
    expect(act(zey, T0)).toBe('karistir');
  });
});

describe('digital twin', () => {
  // Independent brute force: largest integer Q whose boron stays below 0,95 × limit at every hour 0..48.
  const brute = (limit: number) => { let best = -1; for (let q = Q_MIN; q <= Q_MAX; q++) { let ok = true; for (let t = 0; t <= 48; t++) if (boron(q, t) >= 0.95 * limit) ok = false; if (ok) best = q; } return best; };
  it('recommended max flow equals the brute-force result for every limit', () => {
    for (const limit of [0.75, 1, 1.5, 2.4, 3]) expect(recommendedMaxFlow('none', limit)).toBe(brute(limit));
  });
  it('is 27 for 1 mg/l, 32 for 1,5 and 41 for 2,4 (README previously claimed 34 for 1 mg/l; it was stale)', () => {
    expect([1, 1.5, 2.4].map((l) => recommendedMaxFlow('none', l))).toEqual([27, 32, 41]);
  });
});

describe('Etki özeti (computed from the store)', () => {
  const k1 = (s: State) => advance(run(s, { type: 'addEvent', eventType: 'jeotermal', wellId: 1, now: T0 }), T0, 15_000);
  it('Önlenen aşım rises after a scenario + approval + verification; lead time is recorded', () => {
    const t = T0 + 15_000;
    let s = k1(initialState(T0));
    const before = impactOf(s, 'all', t);
    expect(before.prevented).toBe(5); // seeded history
    const al = openAlerts(view(s, t), t).find((a) => a.wellId === 1)!;
    expect(al.leadH).toBeGreaterThanOrEqual(0);
    s = advance(reducer(s, { type: 'apply', alertId: al.id, which: 'primary', now: t }), t, VERIFY_SIM_MS + 2000);
    const after = impactOf(s, 'all', t + VERIFY_SIM_MS + 2000);
    expect(after.prevented).toBe(before.prevented + 1);
    expect(after.leadH).not.toBeNull();
    expect(after.applied).toBeGreaterThan(before.applied);
    expect(summarySentence(after, '30')).toMatch(/^Son 30 günde \d+ aşım önlendi/);
  });
  it('compliance and lab agreement come from the log and the lab samples', () => {
    const i = impactOf(initialState(T0), 'all', T0 + 1000);
    expect(i.compliance).toBe(100); // network 1,89 mg/l is under WHO 2,4
    expect(i.labN).toBe(3); // Kuyu 1-3 have a second real sample to compare with; Kuyu 4 only one
    expect(i.labMedian).toBeGreaterThan(0);
    const irr = run(initialState(T0), { type: 'setMode', mode: { kind: 'sulama', option: 'zeytin' }, now: T0 + 1000 });
    expect(impactOf(irr, 'all', T0 + 11_000).compliance).toBeLessThan(100); // 1,89 > 1,0
  });
  it('empty period has no data', () => {
    expect(enoughData(impactOf({ ...initialState(T0), alerts: [], labResults: [] }, '7', T0))).toBe(false);
  });
});
