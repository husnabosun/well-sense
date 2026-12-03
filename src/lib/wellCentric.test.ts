import { describe, expect, it } from 'vitest';
import { switchWellPath, tabOf, WELL_TABS, wellPath } from './routes';
import { changedMetrics, networkBoron, noChangeText, recommend, type WellLike } from './recommend';
import { initialState, openAlerts, reducer, type ViewState } from './store';
import { ctxOf, limitOf, liveWells, modeLabel } from './sim';

describe('well switcher keeps the tab', () => {
  it('on every tab', () => {
    for (const t of WELL_TABS) {
      expect(switchWellPath(wellPath(3, t.slug), 1)).toBe(wellPath(1, t.slug));
      expect(tabOf(wellPath(2, t.slug))).toBe(t.slug);
    }
    expect(switchWellPath('/kuyu/3/dijital-ikiz', 4)).toBe('/kuyu/4/dijital-ikiz');
  });
});

describe('sensor-fault well', () => {
  const W = (id: number, boron: number, extra: Partial<WellLike> = {}): WellLike => ({ id, name: `Kuyu ${id}`, status: 'guvenli', boron, flow: 20, capacity: 60, ...extra });
  it('is left out of the network boron', () => {
    expect(networkBoron([W(1, 0.4), W(2, 9, { suspended: true })])).toBeCloseTo(0.4, 10);
  });
  it('in the live app: scenario suspends the estimate and the network ignores the well', () => {
    const T = Date.UTC(2026, 11, 3, 9);
    const s = reducer(initialState(T), { type: 'addEvent', eventType: 'sensor', wellId: 3, now: T });
    const wells = liveWells(s.wells, s.events, s.mode, T + 5000);
    expect(wells.find((w) => w.id === 3)!.suspended).toBe(true);
    expect(networkBoron(wells)).toBeCloseTo(networkBoron(wells.filter((w) => w.id !== 3))!, 10);
    const v: ViewState = { ...s, baseWells: s.wells, wells, now: T + 5000, limit: limitOf(s.mode), ctx: ctxOf(s.mode), modeText: modeLabel(s.mode) };
    const al = openAlerts(v, T + 5000).find((a) => a.wellId === 3)!;
    const rec = recommend(al, wells, v.ctx);
    expect(rec.primary.action).toBe('sensor');
    expect(rec.boron).toBeNull();
    expect(changedMetrics(rec.primary.before, rec.primary.after)).toEqual([]);
  });
});

describe('"Ne olur?"', () => {
  const state = { boron: 1.89, running: 4, flow: 145 };
  it('hides unchanged metrics', () => {
    const rows = changedMetrics(state, { ...state, boron: 0.95 });
    expect(rows).toEqual([{ label: 'Şebekeye giden bor', before: '1,89', after: '0,95 mg/l', delta: '−%50' }]);
  });
  it('shows nothing, only a sentence, when nothing changes', () => {
    expect(changedMetrics(state, { ...state })).toEqual([]);
    expect(noChangeText('sensor', 'Kuyu 1')).toBe('Bu eylem suyu değiştirmez; sensör kontrol edilene kadar Kuyu 1 bor tahmini kullanılmaz.');
  });
});
