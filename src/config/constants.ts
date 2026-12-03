// EVERY mock number lives in this file. Swap in real values here later; nothing else needs to change.

import { samplesOf, type Sample } from './alasehir';

// ---------- general ----------
export const OPERATOR = 'Ayşe K.'
export const FIELD_TEAM = 'Saha ekibi'
export const VERIFY_SIM_MS = 10_000; // demo: the 30 min wait before checking the result is simulated in ~10 s
export const VERIFY_REAL_MIN = 30
export const PUMP_REPLY_MS = 1_500; // virtual pump controller answers after this long;
export const SYSTEM_ACTOR = 'Sistem';
export const STORAGE_KEY = 'wellsense-demo-v7';
export const SNOOZE_MS = 60 * 60 * 1000;
export const TICK_MS = 1000; // live refresh while a demo event is running
export const NOW_HOUR = 14; // the history charts pretend "now" is 14:00
export const DEFAULT_EVENT_WELL = 3;

// ---------- water-quality modes (limits in mg/l boron) ----------
export type ModeKind = 'icme' | 'sulama';
export interface LimitOption { key: string; label: string; limit: number }
export interface ModeDef { label: string; selectLabel: string; options: LimitOption[]; defaultOption: string }
export const MODES: Record<ModeKind, ModeDef> = {
  icme: {
    label: 'İçme suyu', selectLabel: 'Bölge', defaultOption: 'who',
    options: [{ key: 'who', label: 'WHO', limit: 2.4 }, { key: 'ab', label: 'AB', limit: 1.5 }, { key: 'tr', label: 'TR', limit: 1.0 }],
  },
  sulama: {
    label: 'Sulama', selectLabel: 'Ürün', defaultOption: 'pamuk',
    options: [
      { key: 'uzum', label: 'Üzüm', limit: 0.75 }, { key: 'incir', label: 'İncir', limit: 0.75 },
      { key: 'zeytin', label: 'Zeytin', limit: 1.0 }, { key: 'pamuk', label: 'Pamuk', limit: 3.0 },
    ],
  },
};
export const DEFAULT_MODE: { kind: ModeKind; option: string } = { kind: 'icme', option: 'who' };

/** normal < WARN_FRACTION × limit ≤ uyarı < limit ≤ kritik */
export const WARN_FRACTION = 0.8;
/** A blend is sized so the mixed water stays below BLEND_FRACTION × limit. */
export const BLEND_FRACTION = 0.8;
/** The twin's recommended max flow keeps boron below SAFETY_FRACTION × limit for 48 h. */
export const SAFETY_FRACTION = 0.95;

// ---------- wells: adapted from real Alaşehir wells (Tonkul vd. 2021). Boron is a virtual sensor, never measured ----------
/** Per-well calibration: the last lab result and the conductivity at that time. */
export interface Calibration { date: string; ecLab: number; boronLab: number } // date: "dd.mm.yyyy"
export const CAL_EXPONENT = 2.5; // boron = boronLab × (EC / ecLab)^2,5  (data/kalibrasyon.json, k = 2,51)
export interface WellSeed {
  id: number; name: string; color: string;
  realId: string; // real well the values are adapted from
  conductivity: number; temperature: number; level: number; // µS/cm, °C, m: baseline = the most recent real sample
  flow: number; capacity: number; // m³/sa
  pumpConnected: boolean; // true: smart pump controller (Modbus/SCADA); false: valves are turned by hand
  calibration: Calibration;
  samples: Sample[]; // the well's real lab samples, oldest first
}
const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const seed = (id: number, name: string, color: string, realId: string, level: number, flow: number, capacity: number, pumpConnected: boolean): WellSeed => {
  const samples = samplesOf(realId);
  const last = samples[samples.length - 1]; // current baseline = most recent real sample (kurak, or yağışlı if that is the only one)
  return {
    id, name, color, realId, conductivity: last.ec, temperature: last.temp, level, flow, capacity, pumpConnected, samples,
    calibration: { date: fmtDate(last.dateMs), ecLab: last.ec, boronLab: last.boron },
  };
};
export const WELL_SEEDS: WellSeed[] = [
  seed(1, 'Kuyu 1', '#2563EB', 'SK13', 12.4, 30, 75, true), // clean
  seed(2, 'Kuyu 2', '#F59E0B', 'SK2', 13.1, 52, 60, true), // near 1 mg/l
  seed(3, 'Kuyu 3', '#E5484D', 'SK8', 14.0, 43, 60, true), // geothermal-affected
  seed(4, 'Kuyu 4', '#9CA3AF', 'SK12', 12.8, 20, 60, false), // salinization (EC 7910, B 0,88, Cl 250); valves by hand
];

// ---------- demo events: changes applied to the selected well from "now" on ----------
export const SIM_HOURS_PER_SECOND = 0.2; // 1 real second = 12 simulated minutes (a 2 h ramp takes 10 s)
export type EventType = 'jeotermal' | 'tuzlanma' | 'cekim' | 'sensor';
export interface EventProfile {
  label: string; hint: string; rampH: number;
  mixFrac: number; // share of the KLM-2 geothermal end-member in the well water at the end of the ramp (EC, temperature and boron all follow from it)
  ecPct: number; // other EC change as a fraction of the well's base EC (salt, bad reading): no boron comes with it
  level: number; // m
  spikeH?: number; // sensor fault: a single spike this long, then back to normal
  sensorFault?: boolean;
}
export const EVENT_PROFILES: Record<EventType, EventProfile> = {
  jeotermal: { label: 'Jeotermal sızıntı', hint: 'Sıcak, borlu su kuyuya karışır: iletkenlik ve sıcaklık birlikte yükselir', rampH: 2, mixFrac: 0.04, ecPct: 0, level: 0 },
  tuzlanma: { label: 'Tuzlanma', hint: 'Tuzlu su karışır: iletkenlik yükselir, sıcaklık değişmez — bor alarmı değil', rampH: 2, mixFrac: 0, ecPct: 0.32, level: 0 },
  cekim: { label: 'Aşırı çekim', hint: 'Pompa fazla çekince su seviyesi düşer, alttaki borlu su yükselir', rampH: 4, mixFrac: 0.015, ecPct: 0, level: -2.5 },
  sensor: { label: 'Sensör arızası', hint: 'Sensör bir anlık hatalı değer verir, sonra düzelir', rampH: 0.1, mixFrac: 0, ecPct: 0.8, level: 0, spikeH: 0.4, sensorFault: true },
};

// Source detection (from the rise relative to the well's normal values)
export const SOURCE_EC_RISE = 20; // µS/cm (absolute change)
export const SOURCE_TEMP_RISE = 0.5; // °C

// ---------- digital twin (literature-based assumptions, not fitted) ----------
export const CB = 0.3; // boron in clean water, mg/l
export const CG = 75; // boron in geothermal water, mg/l
export const F0 = 0.005; // initial mixing fraction
export const TAU = 20; // hours
export const HORIZON = 48; // hours
export const Q_MIN = 20;
export const Q_MAX = 70;
export const TWIN_DEFAULT_Q = 45;
export const FEQ = { base: 0.0015, slope: 0.0035, exp: 0.73, q0: 25 }; // equilibrium mixing vs flow
export const TWIN_SPIKE = { at: 6, size: 0.006, tau: 10 }; // "ani karışım" event
export const TWIN_SLOW_RATE = 0.00012; // "yavaş kirlenme" event, mixing per hour
export const WHATIF_SPIKE = 2.5; // what-if: boron jump of a sudden mix, mg/l
export const WHATIF_LEAK_PER_H = 0.06; // what-if: boron rise of a slow leak, mg/l per hour

// ---------- source labels ----------
export const SOURCE_LABEL = {
  geothermal: 'Jeotermal karışım', salinity: 'Tuzlanma', natural: 'Normal', sensor_fault: 'Sensör şüpheli',
} as const;
