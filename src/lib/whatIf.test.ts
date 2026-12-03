import { describe, expect, it } from 'vitest';
import { crossing, outcome, wellBoron } from './whatIf';

const base = { boron: 4.47, flow: 43 };
const at48 = (a: Parameters<typeof outcome>[0]) => outcome(a, base, base.flow, 'none', 2.4).boron(48);

describe('what-if', () => {
  it('starts from the well value and stays there when nothing changes', () => {
    expect(wellBoron(base, base.flow, 0, 'none')).toBeCloseTo(4.47);
    expect(wellBoron(base, base.flow, 48, 'none')).toBeCloseTo(4.47);
  });
  it('lowering the flow, blending and stopping all reduce boron', () => {
    for (const a of ['azalt', 'karistir', 'durdur'] as const) expect(at48(a)).toBeLessThan(2.4);
  });
  it('blending keeps the delivered flow', () => {
    const o = outcome('karistir', base, 43, 'none', 2.4);
    expect(o.pumpQ + o.cleanQ).toBe(43);
  });
  it('a leak raises boron, salt does not', () => {
    const clean = { boron: 0.9, flow: 30 };
    expect(wellBoron(clean, 30, 48, 'slow')).toBeGreaterThan(0.9);
    expect(wellBoron(clean, 30, 48, 'salt')).toBeCloseTo(0.9);
  });
  it('over-pumping a clean well raises boron', () => {
    expect(wellBoron({ boron: 0.1, flow: 30 }, 65, 48, 'none')).toBeGreaterThan(1);
  });
  it('under a leak, pumping less and stopping give less boron than doing nothing', () => {
    const well = { boron: 0.06, flow: 30 };
    const at = (a: 'devam' | 'azalt' | 'durdur') => outcome(a, well, 30, 'slow', 2.4);
    expect(at('azalt').pumpQ).toBeLessThan(30);
    expect(at('azalt').boron(48)).toBeLessThan(at('devam').boron(48));
    expect(at('durdur').boron(48)).toBeLessThan(at('azalt').boron(48));
  });
  it('reports when the limit is crossed', () => {
    expect(crossing(outcome('durdur', base, 43, 'none', 2.4).boron, 2.4)).toBeGreaterThan(0);
    expect(crossing(outcome('devam', base, 43, 'none', 2.4).boron, 2.4)).toBeNull();
  });
});
