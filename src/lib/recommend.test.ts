import { describe, expect, it } from 'vitest';
import { applyPlan, evaluate, netState, networkBoron, recommend, type Ctx, type WellLike } from './recommend';
import { trFmt } from './twin';

const W = (id: number, boron: number, flow: number, capacity = 60, extra: Partial<WellLike> = {}): WellLike =>
  ({ id, name: `Kuyu ${id}`, status: 'guvenli', boron, flow, capacity, ...extra });
const DRINK: Ctx = { limit: 1, kind: 'icme', label: 'İçme suyu · TR' };
const IRRIG: Ctx = { limit: 1, kind: 'sulama', label: 'Sulama · Zeytin' };
const alertOf = (wellId: number) => ({ wellId, source: 'geothermal' as const, startedHoursAgo: 2 });

describe('network boron (flow weighted)', () => {
  it('weights each running well by its flow', () => {
    // (10×1,0 + 30×0,4) / 40 = 0,55
    expect(networkBoron([W(1, 1.0, 10), W(2, 0.4, 30)])).toBeCloseTo(0.55, 10);
  });
  it('ignores stopped and zero-flow wells', () => {
    const wells = [W(1, 1.0, 10), W(2, 0.4, 30), { ...W(3, 5, 50), status: 'durduruldu' }, W(4, 9, 0)];
    expect(networkBoron(wells)).toBeCloseTo(0.55, 10);
    expect(netState(wells)).toEqual({ boron: networkBoron(wells), running: 3, flow: 40 });
  });
  it('is null when nothing runs', () => {
    expect(networkBoron([{ ...W(1, 1, 10), status: 'bakimda' }])).toBeNull();
  });
});

describe('mix result (sulama)', () => {
  const wells = [W(1, 0.4, 30, 75), W(2, 0.5, 20), W(3, 1.3, 43)];
  const rec = recommend(alertOf(3), wells, IRRIG);
  const opt = rec.primary;
  it('recommends mixing and keeps total flow', () => {
    expect(opt.action).toBe('karistir');
    expect(opt.after.flow).toBeCloseTo(opt.before.flow, 10);
    expect(opt.after.running).toBe(opt.before.running);
  });
  it('"Ne olur" numbers are exactly what applying the plan gives', () => {
    const after = applyPlan(wells, opt.plan);
    expect(opt.after.boron).toBeCloseTo(networkBoron(after)!, 12);
    expect(opt.before.boron).toBeCloseTo(networkBoron(wells)!, 12);
    expect(opt.effect).toContain(`${trFmt(opt.before.boron!)} → ${trFmt(opt.after.boron!)} mg/l`);
    expect(opt.after.boron!).toBeLessThan(opt.before.boron!);
    expect(opt.after.boron!).toBeLessThan(IRRIG.limit);
  });
  it('shows no separate pair-only mixture number (no contradicting figure)', () => {
    expect(opt.detail).toMatch(/^Pompa hızları: /);
    expect(opt.detail).not.toMatch(/mg\/l/);
  });
});

describe('stop-and-switch result (içme suyu)', () => {
  const wells = [W(1, 0.4, 30, 75), W(2, 0.5, 20), W(3, 2.9, 43)];
  const opt = recommend(alertOf(3), wells, DRINK).primary;
  it('stops the well and moves its flow to clean wells', () => {
    expect(opt.action).toBe('durdur');
    expect(opt.plan.stop).toBe(3);
    expect(opt.before.running).toBe(3);
    expect(opt.after.running).toBe(2);
    expect(opt.after.flow).toBeCloseTo(opt.before.flow, 10); // spare capacity is enough here
  });
  it('network boron after = flow-weighted mean of the remaining wells', () => {
    const { before, after } = evaluate(wells, opt.plan);
    expect(before.boron).toBeCloseTo((30 * 0.4 + 20 * 0.5 + 43 * 2.9) / 93, 10);
    expect(after).toEqual(opt.after);
    const remaining = applyPlan(wells, opt.plan).filter((w) => w.id !== 3);
    expect(after.boron).toBeCloseTo(networkBoron(remaining)!, 12);
    expect(after.boron!).toBeLessThan(DRINK.limit);
  });
});

describe('pump connection', () => {
  it('a plan that changes a well without a pump controller is manual-only', () => {
    const wells = [W(1, 0.4, 30, 75), W(4, 2.5, 20, 60, { pumpConnected: false })];
    const opt = recommend(alertOf(4), wells, DRINK).primary;
    expect(opt.manual).toBe(true);
    expect(opt.workOrder).toContain('Kuyu 4');
  });
  it('never routes flow to an unconnected well', () => {
    const wells = [W(1, 0.4, 30, 75, { pumpConnected: false }), W(2, 0.5, 20), W(3, 2.9, 43)];
    const opt = recommend(alertOf(3), wells, DRINK).primary;
    expect(opt.plan.flows[1]).toBeUndefined();
    expect(opt.manual).toBe(false);
  });
});

describe('Neden? names the evidence', () => {
  it('geothermal: EC %, temperature, estimate and limit', () => {
    const wells = [W(3, 1.3, 43, 60, { ecRisePct: 18, tempRise: 3 }), W(1, 0.4, 30, 75)];
    const why = recommend(alertOf(3), wells, DRINK).why;
    expect(why).toContain('iletkenlik %18, sıcaklık 3 °C arttı');
    expect(why).toContain('jeotermal karışıma işaret');
    expect(why).toContain('Tahmini bor 1,30 mg/l, sınır 1 mg/l');
  });
  it('salinity: no boron alarm, sample advised', () => {
    const wells = [W(3, 0.5, 43)];
    const rec = recommend({ wellId: 3, source: 'salinity', startedHoursAgo: 1 }, wells, DRINK);
    expect(rec.why).toContain('tuzlanmaya işaret ediyor, bor artışı beklenmiyor. Numune alınması önerilir');
    expect(rec.primary.action).toBe('numune');
  });
});
