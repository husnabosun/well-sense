// Real measurements, bundled at build time from data/*.csv (no network needed).
// Alaşehir wells: Tonkul vd. 2021, Environmental Earth Sciences 80:261. End-member KLM-2: same paper, Tablo 6.
import alasehirCsv from '../../data/alasehir_tonkul2021.csv?raw';
import geoCsv from '../../data/jeotermal_akiskan_tr.csv?raw';

export interface Sample { kuyu: string; donem: 'yagisli' | 'kurak'; temp: number; ec: number; cl: number; boron: number; dateMs: number }

/** Sampling campaigns: yağışlı dönem = May 2017, kurak dönem = Sep 2017. */
const DATES = { yagisli: Date.UTC(2017, 4, 15, 12), kurak: Date.UTC(2017, 8, 15, 12) } as const;

function parseCsv(text: string): Record<string, string>[] {
  const lines = text.replace(/^﻿/, '').trim().split(/\r?\n/);
  const head = lines[0].split(',');
  return lines.slice(1).map((l) => {
    const cells: string[] = []; // minimal CSV: quoted cells may contain commas
    let cur = '', q = false;
    for (const ch of l) { if (ch === '"') q = !q; else if (ch === ',' && !q) { cells.push(cur); cur = ''; } else cur += ch; }
    cells.push(cur);
    return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? '']));
  });
}

export const SAMPLES: Sample[] = parseCsv(alasehirCsv).map((r) => ({
  kuyu: r.kuyu, donem: r.donem as Sample['donem'], temp: +r.temp_c, ec: +r.ec, cl: +r.cl, boron: +r.boron, dateMs: DATES[r.donem as Sample['donem']],
}));
/** A well's real samples, oldest first (yağışlı, then kurak when it exists). */
export const samplesOf = (kuyu: string): Sample[] => SAMPLES.filter((s) => s.kuyu === kuyu).sort((a, b) => a.dateMs - b.dateMs);

const geo = parseCsv(geoCsv).find((r) => r.kuyu === 'KLM-2')!;
/** Geothermal end-member the "Jeotermal sızıntı" scenario mixes in (KLM-2, Alaşehir). */
export const GEO_END = { name: 'KLM-2', temp: +geo.temp_c, ec: +geo.ec, boron: +geo.boron, cl: +geo.cl };
