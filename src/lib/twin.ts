// Digital twin model: pure functions shared by the cross-section and the chart.
// All parameters are mock / literature-based assumptions and live in src/config/constants.ts.
import { CB, CG, F0, FEQ, HORIZON, Q_MAX, Q_MIN, SAFETY_FRACTION, TAU, TWIN_SLOW_RATE, TWIN_SPIKE } from '../config/constants';

export { CB, CG, F0, TAU, HORIZON, Q_MIN, Q_MAX };

export type TwinEvent = 'none' | 'spike' | 'slow' | 'salt' | 'fault';

export const EVENT_LABELS: Record<Exclude<TwinEvent, 'none'>, string> = {
  spike: 'Ani jeotermal karışım',
  slow: 'Yavaş yükselen kirlenme',
  salt: 'Bor içermeyen tuzlanma',
  fault: 'Sensör arızası',
};

export const EVENT_INTERPRETATIONS: Record<TwinEvent, string> = {
  none: 'Olay eklenmedi. İkiz yalnızca seçilen debinin etkisini gösteriyor.',
  spike: 'İletkenlik ve sıcaklık birlikte sıçradı → jeotermal karışım.',
  slow: 'Yavaş jeotermal sızıntı; sabit eşik bunu geç yakalardı.',
  salt: 'Yalnızca iletkenlik yükseldi, sıcaklık değişmedi → bor içermeyen tuzlanma, alarm yok.',
  fault: 'Tek sensör sıçradı, diğerleri desteklemiyor → olası sensör arızası, bakım uyarısı.',
};

/** Equilibrium mixing fraction for a pumping rate Q (m³/h). */
export function feq(q: number): number {
  return FEQ.base + FEQ.slope * Math.pow(Math.max(0, q - FEQ.q0), FEQ.exp);
}

/** Mixing fraction at flow Q and time t (hours). */
export function mixing(q: number, t: number, event: TwinEvent = 'none'): number {
  const eq = feq(q);
  let f = eq + (F0 - eq) * Math.exp(-t / TAU);
  if (event === 'spike' && t >= TWIN_SPIKE.at) f += TWIN_SPIKE.size * Math.exp(-(t - TWIN_SPIKE.at) / TWIN_SPIKE.tau);
  if (event === 'slow') f += TWIN_SLOW_RATE * t;
  return f;
}

export function boron(q: number, t: number, event: TwinEvent = 'none'): number {
  return CB + (CG - CB) * mixing(q, t, event);
}

/** First hour (0.5 h steps, for a smooth marker) where boron reaches the limit, or null within 48 h. */
export function timeToExceed(q: number, event: TwinEvent, limit: number): number | null {
  for (let t = 0; t <= HORIZON; t += 0.5) {
    if (boron(q, t, event) >= limit) return t;
  }
  return null;
}

/** Largest integer Q whose boron stays below SAFETY_FRACTION × limit at every hour t = 0..48. */
export function recommendedMaxFlow(event: TwinEvent, limit: number): number {
  const safety = limit * SAFETY_FRACTION;
  let best = Q_MIN - 1;
  for (let q = Q_MIN; q <= Q_MAX; q++) {
    let ok = true;
    for (let t = 0; t <= HORIZON; t += 1) {
      if (boron(q, t, event) >= safety) { ok = false; break; }
    }
    if (ok) best = q;
  }
  return best;
}

/** Drawdown in metres. */
export function drawdown(q: number): number {
  return (8 + (q - 20) * 1.5) / 6;
}

export function forecastSeries(q: number, event: TwinEvent = 'none', step = 1) {
  const out: { t: number; boron: number }[] = [];
  for (let t = 0; t <= HORIZON; t += step) out.push({ t, boron: boron(q, t, event) });
  return out;
}

export const trFmt = (v: number, digits = 2) =>
  v.toLocaleString('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
/** Limits like 2,4 / 0,75 / 3. */
export const fmtLimit = (v: number) => v.toLocaleString('tr-TR', { maximumFractionDigits: 2 });
