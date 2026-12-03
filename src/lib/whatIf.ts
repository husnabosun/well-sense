// "What if" model of the twin page. Pure; it never touches the store.
// It starts from the well's CURRENT boron and flow (t = 0 matches the rest of the app), then applies
// the twin's assumed flow → geothermal mixing curve (literature-based, not fitted).
import { CB, CG, HORIZON, Q_MAX, Q_MIN, SAFETY_FRACTION, TAU, TWIN_SPIKE, WHATIF_LEAK_PER_H, WHATIF_SPIKE } from '../config/constants';
import { feq, type TwinEvent } from './twin';

export type TwinAction = 'devam' | 'azalt' | 'karistir' | 'durdur';
export interface Base { boron: number; flow: number } // the well right now

/** Boron in the well water after `t` hours of pumping at `q`. */
export function wellBoron(base: Base, q: number, t: number, event: TwinEvent): number {
  // pumping less shrinks the geothermal part; pumping more draws extra geothermal water
  const floor = Math.min(CB, base.boron);
  const eq = q <= base.flow
    ? floor + (base.boron - floor) * (feq(q) / feq(base.flow))
    : base.boron + (CG - CB) * (feq(q) - feq(base.flow));
  let b = eq + (base.boron - eq) * Math.exp(-t / TAU);
  // upward leakage is driven by drawdown: less pumping, less of it (none when stopped)
  const draw = q / base.flow;
  if (event === 'spike' && t >= TWIN_SPIKE.at) b += draw * WHATIF_SPIKE * Math.exp(-(t - TWIN_SPIKE.at) / TWIN_SPIKE.tau);
  if (event === 'slow') b += draw * WHATIF_LEAK_PER_H * t;
  return b;
}

export interface Outcome {
  pumpQ: number; // what this well pumps
  cleanQ: number; // clean water added at the surface
  boron: (t: number) => number; // water leaving for the network (stopped: water standing in the well)
}

export function outcome(action: TwinAction, base: Base, q: number, event: TwinEvent, limit: number): Outcome {
  const target = limit * SAFETY_FRACTION;
  const plain = (pumpQ: number): Outcome => ({ pumpQ, cleanQ: 0, boron: (t) => wellBoron(base, pumpQ, t, event) });
  if (action === 'devam') return plain(q);
  if (action === 'durdur') return plain(0);
  if (action === 'azalt') {
    // largest flow that is back under the limit at the end of the horizon
    for (let n = Math.min(q, Q_MAX); n >= Q_MIN; n--) if (wellBoron(base, n, HORIZON, event) < target) return plain(n);
    return plain(Math.min(q, Q_MIN));
  }
  // blend: keep the delivered flow, replace part of it with clean water; largest well share that gets under the limit
  const mix = (share: number): Outcome => {
    const pumpQ = Math.round(q * share);
    return { pumpQ, cleanQ: q - pumpQ, boron: (t) => (pumpQ * wellBoron(base, pumpQ, t, event) + (q - pumpQ) * CB) / q };
  };
  for (let s = 9; s >= 1; s--) {
    const o = mix(s / 10);
    if (o.boron(0) < target && o.boron(HORIZON) < target) return o;
  }
  return mix(0.1);
}

/** First hour at which the series is on the other side of the limit than at t = 0 (null: it stays). */
export function crossing(f: (t: number) => number, limit: number): number | null {
  const over = f(0) >= limit;
  for (let t = 0.5; t <= HORIZON; t += 0.5) if (f(t) >= limit !== over) return t;
  return null;
}
