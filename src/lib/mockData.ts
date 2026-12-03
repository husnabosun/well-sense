// All data in this file is synthetic. Series are generated deterministically (no Math.random).
// The numbers themselves live in src/config/constants.ts.
import { CAL_EXPONENT, NOW_HOUR as NOW_H, WELL_SEEDS, type Calibration } from '../config/constants';
import { GEO_END } from '../config/alasehir';

/** Mixing % shown for a boron value: share of the KLM-2 end-member that would carry that much boron. */
export const mixingOf = (boron: number) => (100 * boron) / GEO_END.boron;

/** Virtual boron sensor: lab value of the last sample, scaled by how much conductivity moved since then. */
export const estimateBoron = (cal: Calibration, ec: number): number => cal.boronLab * Math.pow(ec / cal.ecLab, CAL_EXPONENT);

export type WellStatus = 'guvenli' | 'izlenmeli' | 'riskli' | 'bakimda' | 'durduruldu';
export const STATUS_LABEL: Record<WellStatus, string> = {
  guvenli: 'Normal', izlenmeli: 'Uyarı', riskli: 'Kritik', bakimda: 'Bakımda', durduruldu: 'Durduruldu',
};
export const STATUS_STYLE: Record<WellStatus, string> = {
  guvenli: 'bg-[#E7F6EC] text-[#15803D]',
  izlenmeli: 'bg-[#FFF1DF] text-[#9A5B00]',
  riskli: 'bg-[#FDECEC] text-[#C62828]',
  bakimda: 'bg-gray-100 text-gray-600',
  durduruldu: 'bg-gray-200 text-gray-700',
};

export interface Well {
  id: number; name: string; status: WellStatus;
  boron: number | null; mixing: number | null; // mg/l, %
  conductivity: number | null; temperature: number | null; flow: number | null; level: number | null; // µS/cm, °C, m³/sa, m
  color: string;
  capacity: number; // max flow, m³/sa
  pumpConnected: boolean; // smart pump controller (Modbus) vs. manual valve
  realId: string; // real Alaşehir well the values are adapted from ('' for wells added by the user)
  location: string;
  calibration: Calibration;
}

export const WELLS: Well[] = WELL_SEEDS.map((w) => ({
  id: w.id, name: w.name, status: 'guvenli', boron: estimateBoron(w.calibration, w.conductivity), mixing: mixingOf(estimateBoron(w.calibration, w.conductivity)), realId: w.realId, location: `Alaşehir · ${w.realId}`,
  conductivity: w.conductivity, temperature: w.temperature, flow: w.flow, level: w.level, color: w.color, capacity: w.capacity,
  pumpConnected: w.pumpConnected, calibration: w.calibration,
}));

export const NOW_HOUR = NOW_H; // pretend "now" is 14:00

export type Severity = 'YÜKSEK' | 'ORTA' | 'BİLGİ';
export const SEVERITY_STYLE: Record<Severity, string> = {
  'YÜKSEK': 'bg-[#FDECEC] text-[#C62828]',
  ORTA: 'bg-[#FFF1DF] text-[#9A5B00]',
  'BİLGİ': 'bg-gray-100 text-gray-600',
};

export const TEAM = [
  { initials: 'AK', name: 'Ayşe K.', role: 'Vardiya operatörü', tone: 'blue' },
  { initials: 'MD', name: 'Mehmet D.', role: 'Su kalitesi sorumlusu', tone: 'orange' },
] as const;

// ---- Sensor series ----
export interface SeriesPoint { h: number; label: string; boron: number; lo: number; hi: number; lab?: number }

const wave = (h: number, phase: number) => Math.sin(h / 5 + phase) * 0.6 + Math.sin(h / 2.3 + phase * 2) * 0.4;

/** Hours since start of series -> label "HH:00" given that the last point is NOW_HOUR. */
export function hourLabel(hoursAgo: number): string {
  const h = (((NOW_HOUR - hoursAgo) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

/** Base boron of wells added at run time, so their charts have a history too. */
const addedBase = new Map<number, number>();
export const syncSeriesBase = (wells: Well[]) => wells.forEach((w) => { if (!WELLS.some((x) => x.id === w.id) && w.boron != null) addedBase.set(w.id, w.boron); });

function boronAt(wellId: number, hoursAgo: number): number {
  // Baseline = the real value; small deterministic wobble so the history looks like a live signal.
  const base = WELLS.find((w) => w.id === wellId)?.boron ?? addedBase.get(wellId) ?? 0;
  return base * (1 + 0.025 * wave(hoursAgo, wellId));
}

/** Series from `hours` ago up to now, hourly. */
export function wellSeries(wellId: number, hours: number): SeriesPoint[] {
  const out: SeriesPoint[] = [];
  for (let i = hours; i >= 0; i--) {
    const b = boronAt(wellId, i);
    // Confidence band widens when the signal is moving fast.
    const slope = Math.abs(boronAt(wellId, i - 1) - boronAt(wellId, i + 1));
    const w = 0.05 + slope * 0.25;
    out.push({ h: -i, label: hourLabel(i), boron: +b.toFixed(3), lo: +(b - w).toFixed(3), hi: +(b + w).toFixed(3) });
  }
  return out;
}

/** Lab dots on the 72 h chart: the real samples are from 2017, so none falls inside the window. */
export const LAB_SAMPLES: Record<number, { hoursAgo: number; date: string; lab: number; model: number }[]> = {};

export function wellSeriesWithLab(wellId: number): SeriesPoint[] {
  const s = wellSeries(wellId, 72);
  const samples = LAB_SAMPLES[wellId] ?? [];
  samples.forEach((l) => {
    const idx = Math.min(s.length - 1, Math.max(0, 72 - l.hoursAgo));
    s[idx] = { ...s[idx], lab: l.lab };
  });
  return s;
}

