// All data in this file is synthetic. Series are generated deterministically (no Math.random).

export type WellStatus = 'guvenli' | 'izlenmeli' | 'riskli' | 'bakimda';
export const STATUS_LABEL: Record<WellStatus, string> = {
  guvenli: 'Güvenli', izlenmeli: 'İzlenmeli', riskli: 'Riskli', bakimda: 'Bakımda',
};
export const STATUS_STYLE: Record<WellStatus, string> = {
  guvenli: 'bg-[#E7F6EC] text-[#15803D]',
  izlenmeli: 'bg-[#FFF1DF] text-[#9A5B00]',
  riskli: 'bg-[#FDECEC] text-[#C62828]',
  bakimda: 'bg-gray-100 text-gray-600',
};

export interface Well {
  id: number; name: string; status: WellStatus;
  boron: number | null; mixing: number | null; // mg/l, %
  conductivity: number | null; temperature: number | null; flow: number | null;
  color: string;
}

export const WELLS: Well[] = [
  { id: 1, name: 'Kuyu 1', status: 'guvenli', boron: 0.4, mixing: 0.5, conductivity: 860, temperature: 19.2, flow: 38, color: '#2563EB' },
  { id: 2, name: 'Kuyu 2', status: 'izlenmeli', boron: 0.8, mixing: 1.0, conductivity: 1010, temperature: 21.0, flow: 42, color: '#F59E0B' },
  { id: 3, name: 'Kuyu 3', status: 'riskli', boron: 1.3, mixing: 1.6, conductivity: 1180, temperature: 23.8, flow: 45, color: '#E5484D' },
  { id: 4, name: 'Kuyu 4', status: 'bakimda', boron: null, mixing: null, conductivity: null, temperature: null, flow: null, color: '#9CA3AF' },
];

export const NOW_HOUR = 14; // pretend "now" is 14:00

export type Severity = 'YÜKSEK' | 'ORTA' | 'BİLGİ';
export interface Alert {
  id: string; severity: Severity; wellId: number; title: string; age: string; owner: string;
  reason?: string; advice?: string;
}
export const ALERTS: Alert[] = [
  { id: 'UYR-0142', severity: 'YÜKSEK', wellId: 3, title: 'bor sınırı aşılmış olabilir', age: '6 sa', owner: 'Vardiya operatörü',
    reason: 'İletkenlik ve sıcaklık son 6 saatte birlikte yükseldi. Bu, jeotermal su karışmasına işaret ediyor.',
    advice: "Kuyu 3'ü durdur, Kuyu 1'den çek. Bugün numune al." },
  { id: 'UYR-0141', severity: 'ORTA', wellId: 2, title: 'iletkenlikte yavaş artış', age: '1 gün', owner: 'İzlemede' },
  { id: 'UYR-0140', severity: 'BİLGİ', wellId: 4, title: 'planlı bakım', age: '2 gün', owner: 'Bakım ekibi' },
];
export const SEVERITY_STYLE: Record<Severity, string> = {
  'YÜKSEK': 'bg-[#FDECEC] text-[#C62828]',
  ORTA: 'bg-[#FFF1DF] text-[#9A5B00]',
  'BİLGİ': 'bg-gray-100 text-gray-600',
};

export const ACTIVITY = [
  { icon: 'alert', tone: 'red', title: 'Kuyu 3 uyarısı açıldı', when: '6 saat önce' },
  { icon: 'check', tone: 'green', title: 'Model yeniden ayarlandı', when: 'Dün 18:20' },
  { icon: 'drop', tone: 'orange', title: 'Kuyu 2 izlemeye alındı', when: 'Dün 09:10' },
  { icon: 'flask', tone: 'blue', title: 'Lab sonucu · Kuyu 1', when: '9 gün önce' },
  { icon: 'pause', tone: 'gray', title: 'Kuyu 4 bakıma alındı', when: '2 gün önce' },
] as const;

export const TEAM = [
  { initials: 'OP', name: '[Operatör adı]', role: 'Vardiya operatörü', tone: 'blue' },
  { initials: 'SK', name: '[Sorumlu adı]', role: 'Su kalitesi sorumlusu', tone: 'orange' },
] as const;

// ---- Sensor series ----
export interface SeriesPoint { h: number; label: string; boron: number; lo: number; hi: number; lab?: number }

const wave = (h: number, phase: number) => Math.sin(h / 5 + phase) * 0.6 + Math.sin(h / 2.3 + phase * 2) * 0.4;
const logistic = (x: number) => 1 / (1 + Math.exp(-x));

/** Hours since start of series -> label "HH:00" given that the last point is NOW_HOUR. */
export function hourLabel(hoursAgo: number): string {
  const h = (((NOW_HOUR - hoursAgo) % 24) + 24) % 24;
  return `${String(h).padStart(2, '0')}:00`;
}

function boronAt(wellId: number, hoursAgo: number): number {
  switch (wellId) {
    case 1: return 0.4 + 0.02 * wave(hoursAgo, 1);
    case 2: return 0.62 + (0.18 * logistic((-hoursAgo + 40) / 18)) + 0.02 * wave(hoursAgo, 2) - 0.05;
    case 3: return 0.5 + 0.03 * wave(hoursAgo, 3) + 0.8 * logistic((-hoursAgo + 6) / 1.2) ;
    default: return 0;
  }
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

export const LAB_SAMPLES: Record<number, { hoursAgo: number; date: string; lab: number; model: number }[]> = {
  3: [
    { hoursAgo: 72 - 16, date: '23 Kas', lab: 0.42, model: 0.45 },
    { hoursAgo: 72 - 48, date: '9 Kas', lab: 0.47, model: 0.44 },
  ],
};

export function wellSeriesWithLab(wellId: number): SeriesPoint[] {
  const s = wellSeries(wellId, 72);
  const samples = LAB_SAMPLES[wellId] ?? [];
  samples.forEach((l) => {
    const idx = Math.min(s.length - 1, Math.max(0, 72 - l.hoursAgo));
    s[idx] = { ...s[idx], lab: l.lab };
  });
  return s;
}

export interface OverviewPoint { label: string; k1: number; k2: number; k3: number }
export function overviewSeries(): OverviewPoint[] {
  const s1 = wellSeries(1, 24), s2 = wellSeries(2, 24), s3 = wellSeries(3, 24);
  return s1.map((p, i) => ({ label: p.label, k1: p.boron, k2: s2[i].boron, k3: s3[i].boron }));
}
