// Live simulation layer: demo events change the mock sensor values of a well from "now" on.
// Pure functions. Base values and event profiles come from src/config/constants.ts.
import { GEO_END } from '../config/alasehir';
import {
  DEFAULT_MODE, EVENT_PROFILES, MODES, SIM_HOURS_PER_SECOND, SOURCE_EC_RISE, SOURCE_TEMP_RISE, WARN_FRACTION,
  type EventType, type ModeKind,
} from '../config/constants';
import { estimateBoron, mixingOf, wellSeries, type SeriesPoint, type Well } from './mockData';
import type { Ctx, Source } from './recommend';

export interface Mode { kind: ModeKind; option: string }
export interface ActiveEvent { id: string; type: EventType; wellId: number; startMs: number; detectedMs?: number }
export type Band = 'normal' | 'warn' | 'crit';
/** A well as the operator sees it right now: base values + running events, status derived from the active limit. */
export interface LiveWell extends Well { source: Source; band: Band; pump: number; sensorFault: boolean; suspended: boolean; ecRisePct: number; tempRise: number; boronLo: number; boronHi: number }

export const defaultMode = (): Mode => ({ ...DEFAULT_MODE });
export function limitOf(mode: Mode): number {
  const m = MODES[mode.kind];
  return (m.options.find((o) => o.key === mode.option) ?? m.options.find((o) => o.key === m.defaultOption)!).limit;
}
export function modeLabel(mode: Mode): string {
  const m = MODES[mode.kind];
  const o = m.options.find((x) => x.key === mode.option) ?? m.options[0];
  return `${m.label} · ${o.label}`;
}
export const ctxOf = (mode: Mode): Ctx => ({ limit: limitOf(mode), kind: mode.kind, label: modeLabel(mode) });

export const bandOf = (b: number, limit: number): Band => (b >= limit ? 'crit' : b >= WARN_FRACTION * limit ? 'warn' : 'normal');
const BAND_STATUS = { normal: 'guvenli', warn: 'izlenmeli', crit: 'riskli' } as const;

export const elapsedH = (ev: ActiveEvent, now: number) => Math.max(0, ((now - ev.startMs) / 1000) * SIM_HOURS_PER_SECOND);

/** Share (0..1) of an event's full effect `tH` simulated hours after it started. */
export function effectScale(type: EventType, tH: number): number {
  const p = EVENT_PROFILES[type];
  if (tH <= 0) return 0;
  if (p.spikeH) return tH < p.spikeH ? 1 : 0; // one sudden spike, then back to normal
  const x = Math.min(1, tH / p.rampH);
  return x * x * (3 - 2 * x);
}

export function liveWells(base: Well[], events: ActiveEvent[], mode: Mode, now: number): LiveWell[] {
  const limit = limitOf(mode);
  return base.map((w) => {
    const mine = events.filter((e) => e.wellId === w.id);
    const run = w.status !== 'bakimda' && w.status !== 'durduruldu';
    if (w.boron == null || w.conductivity == null || w.temperature == null) return { ...w, source: 'natural', band: 'normal', pump: 0, sensorFault: false, suspended: false, ecRisePct: 0, tempRise: 0, boronLo: 0, boronHi: 0 };
    const ec0 = w.conductivity, t0 = w.temperature;
    let f = 0, ecOther = 0, level = 0, fault = false; // f = share of the KLM-2 geothermal end-member
    for (const e of mine) {
      const p = EVENT_PROFILES[e.type];
      const s = effectScale(e.type, elapsedH(e, now));
      f += p.mixFrac * s; ecOther += p.ecPct * s * ec0; level += p.level * s;
      if (p.sensorFault) fault = true;
    }
    f = Math.min(f, 1);
    // Mixing in the end-member moves EC, temperature and boron together (EC and temperature of the mix are linear in f).
    const ecAll = f * (GEO_END.ec - ec0) + ecOther;
    const temp = f * (GEO_END.temp - t0);
    let source: Source = 'natural';
    if (fault) source = 'sensor_fault';
    else if (Math.abs(ecAll) > SOURCE_EC_RISE && temp > SOURCE_TEMP_RISE) source = 'geothermal';
    else if (Math.abs(ecAll) > SOURCE_EC_RISE) source = 'salinity';
    // Virtual sensor: calibrated EC formula for the baseline; when the source is a geothermal mix, the mixing share (from EC/temperature) adds its boron.
    const b0 = estimateBoron(w.calibration, ec0);
    const b = (1 - f) * b0 + f * GEO_END.boron;
    const band = bandOf(b, limit);
    const status = !run ? w.status : fault ? 'izlenmeli' : BAND_STATUS[band];
    return {
      ...w, status, source, band, sensorFault: fault, suspended: fault,
      boron: b, mixing: mixingOf(b),
      conductivity: ec0 + ecAll, temperature: t0 + temp, level: (w.level ?? 0) + level,
      pump: run && w.flow ? Math.round((w.flow / w.capacity) * 100) : 0,
      ecRisePct: (100 * ecAll) / ec0, tempRise: temp,
      boronLo: b * 0.9, boronHi: b * 1.1, // 90 % band of the estimate (±10 %, mock)
    };
  });
}

/** Simulated hours after the start of an event until the estimate on `well` reaches `limit` (null if it never does). */
export function hoursToLimit(well: Well, type: EventType, limit: number): number | null {
  const mode: Mode = defaultMode();
  const horizon = Math.max(EVENT_PROFILES[type].rampH * 2, 1);
  for (let h = 0; h <= horizon; h += 0.02) {
    const ev: ActiveEvent = { id: 'probe', type, wellId: well.id, startMs: 0 };
    const w = liveWells([{ ...well, status: 'guvenli' }], [ev], mode, (h / SIM_HOURS_PER_SECOND) * 1000)[0];
    if ((w.boron ?? 0) >= limit) return h;
  }
  return null;
}

/** Hourly boron series ending now, with running events laid over the base history. */
export function liveSeries(wellId: number, hours: number, events: ActiveEvent[], now: number): SeriesPoint[] {
  const mine = events.filter((e) => e.wellId === wellId && EVENT_PROFILES[e.type].mixFrac > 0);
  return wellSeries(wellId, hours).map((p) => {
    const ago = -p.h;
    const f = Math.min(1, mine.reduce((a, e) => a + EVENT_PROFILES[e.type].mixFrac * effectScale(e.type, elapsedH(e, now) - ago), 0));
    if (f === 0) return p;
    const mix = (v: number) => +((1 - f) * v + f * GEO_END.boron).toFixed(3);
    return { ...p, boron: mix(p.boron), lo: mix(p.lo), hi: mix(p.hi) };
  });
}
