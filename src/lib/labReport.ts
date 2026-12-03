// Lab report reading: Claude (via the serverless function) when online, a local rule-based reader when not.
// Nothing here holds an API key; the key lives only in api/lab-summary.ts on the server.
import { fmtLimit, trFmt } from './twin';

export interface Extracted { kuyu: string | null; tarih: string | null; bor: number | null; ec: number | null; temp: number | null; cl: number | null }
export interface Ctx { wellName: string; estimate: number | null; mode: string; limit: number; calibration: { date: string; ecLab: number; boronLab: number } | null; recommendation: string | null }
export interface Analysis { values: Extracted; summary: string; source: 'ai' | 'offline'; confidence?: 'yüksek' | 'orta' | 'düşük'; note?: string }

export const MAX_BYTES = 4.5 * 1024 * 1024;
export const API_TIMEOUT_MS = 15_000;
export const TOKEN_KEY = 'wellsense-demo-token';

/** "4,776" → 4.776. With `thousands` (conductivity, chloride) a dot like "7.910" is a thousands separator → 7910; for boron "1.188" stays 1.188. */
export function parseNum(s: string, thousands = false): number | null {
  const t = s.trim();
  if (thousands && /^\d{1,3}(\.\d{3})+$/.test(t)) return Number(t.replace(/\./g, ''));
  const n = Number(t.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

const NUM = String.raw`(\d+(?:[.,]\d+)?)`;
const find = (text: string, re: RegExp, thousands = false) => { const m = text.match(re); return m ? parseNum(m[1], thousands) : null; };

/** Keyword/regex reader for the plain lab-report layout (text already extracted from the PDF). */
export function parseReportText(raw: string): Extracted {
  const text = raw.replace(/\s+/g, ' ');
  const kuyu = text.match(/Kuyu\s*:?\s*([A-Za-zÇĞİÖŞÜçğıöşü]{1,4}\s?-?\d{1,3})\b/i)?.[1]?.replace(/\s/g, '').toUpperCase() ?? null;
  let tarih: string | null = null;
  const d = text.match(/Numune\s+tarihi\s*:?\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})/i) ?? text.match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/);
  if (d) tarih = `${d[3]}-${d[2].padStart(2, '0')}-${d[1].padStart(2, '0')}`;
  return {
    kuyu, tarih,
    bor: find(text, new RegExp(String.raw`\bBor\b\s*:?\s*${NUM}\s*mg`, 'i')),
    ec: find(text, new RegExp(String.raw`[İIiı]letkenlik\s*:?\s*${NUM}\s*[µμu]S`, 'i'), true),
    temp: find(text, new RegExp(String.raw`S[ıi]cakl[ıi]k\s*:?\s*${NUM}\s*°?\s*C`, 'i')),
    cl: find(text, new RegExp(String.raw`Klor[uü]r\s*:?\s*${NUM}\s*mg`, 'i'), true),
  };
}

/** Rule-based operator summary with the same content rules as the AI prompt. */
export function ruleSummary(ctx: Ctx, v: Extracted): string {
  if (v.bor == null) return 'Raporda bor değeri okunamadı; lütfen değeri elle girin. Değer girilmeden sistemin tahmini ile karşılaştırma yapılamaz.';
  const parts: string[] = [];
  const diff = ctx.estimate != null ? (Math.abs(ctx.estimate - v.bor) / Math.max(v.bor, 0.01)) * 100 : null;
  parts.push(diff == null
    ? `Laboratuvar bor sonucu ${trFmt(v.bor)} mg/l; bu kuyu için karşılaştırılacak bir tahmin yok.`
    : `Laboratuvar bor sonucu ${trFmt(v.bor)} mg/l, sistemin tahmini ${trFmt(ctx.estimate!)} mg/l (fark %${Math.round(diff)}).${diff > 25 ? ' Tahmin sapması yüksek.' : ''}`);
  const over = v.bor >= ctx.limit;
  parts.push(`Sonuç etkin sınırın (${fmtLimit(ctx.limit)} mg/l, ${ctx.mode}) ${over ? 'üstünde' : 'altında'}.`);
  if (ctx.recommendation) {
    parts.push(over ? `Açık öneri (${ctx.recommendation}) hâlâ geçerli.` : `Sonuç sınırın altında; açık öneri (${ctx.recommendation}) yeniden değerlendirilebilir.`);
  }
  if (v.cl != null && v.cl >= 100 && v.bor < 0.8 * ctx.limit) parts.push(`Klorür yüksek (${trFmt(v.cl, 0)} mg/l) ve bor düşük: tuzlanma işareti olabilir.`);
  return parts.join(' ');
}

/** Stand-in for the AI summary while the API is not enabled: built only from the report's values, and labelled "Örnek" in the UI. */
export function mockSummary(ctx: Ctx, v: Extracted): string {
  const base = ruleSummary(ctx, v);
  if (v.bor == null) return base;
  const next = v.bor >= ctx.limit
    ? 'Önerilen adım: öneri kartını inceleyin, kararı vermeden önce dijital ikizde sonucu deneyin.'
    : 'Önerilen adım: kuyuyu izlemeye devam edin ve bu numuneyle kalibrasyonu güncelleyin.';
  return `${base} ${next}`;
}

let pdfjsReady: Promise<typeof import('pdfjs-dist')> | null = null;
/** Loads pdf.js and starts its worker. Called when the Lab page opens, so reading a PDF keeps working if the connection drops later. */
export function preloadPdf(): Promise<typeof import('pdfjs-dist')> {
  pdfjsReady ??= (async () => {
    const [pdfjs, worker] = await Promise.all([import('pdfjs-dist'), import('pdfjs-dist/build/pdf.worker.min.mjs?url')]);
    pdfjs.GlobalWorkerOptions.workerPort = new Worker(worker.default, { type: 'module' }); // bundled locally, no CDN
    return pdfjs;
  })().catch((e) => { pdfjsReady = null; throw e; });
  return pdfjsReady;
}

async function pdfText(file: File): Promise<string> {
  const pdfjs = await preloadPdf();
  const doc = await pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  let out = '';
  for (let i = 1; i <= Math.min(doc.numPages, 5); i++) {
    const page = await doc.getPage(i);
    out += (await page.getTextContent()).items.map((it) => ('str' in it ? it.str : '')).join(' ') + ' ';
  }
  return out;
}

export async function analyzeOffline(file: File, ctx: Ctx, note?: string): Promise<Analysis> {
  const values = parseReportText(await pdfText(file));
  return { values, summary: mockSummary(ctx, values), source: 'offline', note };
}

/** Tries the AI function (15 s timeout); on any failure or when offline, reads the PDF locally. */
export async function analyzeReport(file: File, ctx: Ctx, token?: string | null): Promise<Analysis> {
  let why = 'Çevrimdışı';
  if (typeof navigator === 'undefined' || navigator.onLine !== false) {
    const ctl = new AbortController();
    const timer = window.setTimeout(() => ctl.abort(), API_TIMEOUT_MS);
    try {
      const headers: Record<string, string> = { 'content-type': 'application/pdf', 'x-context': encodeURIComponent(JSON.stringify(ctx)) };
      if (token) headers['x-demo-token'] = token;
      const r = await fetch('/api/lab-summary', { method: 'POST', headers, body: file, signal: ctl.signal });
      if (r.ok) {
        const j = await r.json() as { kuyu: string | null; tarih: string | null; bor_mg_l: number | null; iletkenlik_us_cm: number | null; sicaklik_c: number | null; klorur_mg_l: number | null; ozet: string; guven: 'yüksek' | 'orta' | 'düşük' };
        return { values: { kuyu: j.kuyu, tarih: j.tarih, bor: j.bor_mg_l, ec: j.iletkenlik_us_cm, temp: j.sicaklik_c, cl: j.klorur_mg_l }, summary: j.ozet, source: 'ai', confidence: j.guven };
      }
      why = r.status === 401 ? 'Demo anahtarı gerekli' : r.status === 429 ? 'İstek sınırı doldu' : `Sunucu yanıtı ${r.status}`;
    } catch (e) {
      why = e instanceof DOMException && e.name === 'AbortError' ? 'Yanıt 15 sn içinde gelmedi' : 'Bağlantı kurulamadı';
    } finally { window.clearTimeout(timer); }
  }
  return analyzeOffline(file, ctx, `${why}; rapor bu cihazda okundu.`);
}
