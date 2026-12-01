// Digital twin model: pure functions shared by the cross-section and the chart.
// All parameters are literature-based assumptions, not fitted to real data.

export const CB = 0.3; // boron in clean water, mg/l
export const CG = 75; // boron in geothermal water, mg/l
export const F0 = 0.005; // initial mixing fraction
export const TAU = 20; // hours
export const IRRIGATION_LIMIT = 1; // mg/l
export const EU_LIMIT = 1.5; // mg/l
export const SAFETY_LIMIT = 0.95; // mg/l, used for recommended max flow
export const HORIZON = 48; // hours
export const Q_MIN = 20;
export const Q_MAX = 70;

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
  return 0.0015 + 0.0015 * Math.pow(Math.max(0, q - 25), 0.73);
}

/** Mixing fraction at flow Q and time t (hours). */
export function mixing(q: number, t: number, event: TwinEvent = 'none'): number {
  const eq = feq(q);
  let f = eq + (F0 - eq) * Math.exp(-t / TAU);
  if (event === 'spike' && t >= 6) f += 0.006 * Math.exp(-(t - 6) / 10);
  if (event === 'slow') f += 0.00012 * t;
  return f;
}

export function boron(q: number, t: number, event: TwinEvent = 'none'): number {
  return CB + (CG - CB) * mixing(q, t, event);
}

/** First time (0.5 h steps) where boron reaches the limit, or null. */
export function timeToExceed(q: number, event: TwinEvent = 'none', limit = IRRIGATION_LIMIT): number | null {
  for (let t = 0; t <= HORIZON; t += 0.5) {
    if (boron(q, t, event) >= limit) return t;
  }
  return null;
}

/** Largest integer Q whose boron stays below 0.95 mg/l for all 48 h. */
export function recommendedMaxFlow(event: TwinEvent = 'none'): number {
  let best = Q_MIN - 1;
  for (let q = Q_MIN; q <= Q_MAX; q++) {
    let ok = true;
    for (let t = 0; t <= HORIZON; t += 0.5) {
      if (boron(q, t, event) >= SAFETY_LIMIT) { ok = false; break; }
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
