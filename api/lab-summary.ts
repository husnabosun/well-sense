// Vercel serverless function: reads an uploaded lab-report PDF with Claude and returns strict JSON.
// The API key exists ONLY here (env ANTHROPIC_API_KEY); the frontend never sees it.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { z } from 'zod';

export const config = { api: { bodyParser: false } };

const MODEL = 'claude-haiku-5-5';
const MAX_BYTES = 4.5 * 1024 * 1024; // Vercel's own request-body limit is 4,5 MB
const MAX_PAGES = 5;
const RATE = { max: 10, windowMs: 10 * 60 * 1000 };

const Out = z.object({
  kuyu: z.string().nullable(),
  tarih: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(),
  bor_mg_l: z.number().nullable(),
  iletkenlik_us_cm: z.number().nullable(),
  sicaklik_c: z.number().nullable(),
  klorur_mg_l: z.number().nullable(),
  ozet: z.string().min(10),
  guven: z.enum(['yüksek', 'orta', 'düşük']),
}).strict();
export type LabSummary = z.infer<typeof Out>;

const Ctx = z.object({
  wellName: z.string(), estimate: z.number().nullable(), mode: z.string(), limit: z.number(),
  calibration: z.object({ date: z.string(), ecLab: z.number(), boronLab: z.number() }).nullable(),
  recommendation: z.string().nullable(),
});
type Ctx = z.infer<typeof Ctx>;

const hits = new Map<string, number[]>();
function limited(ip: string, now = Date.now()): boolean {
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < RATE.windowMs);
  recent.push(now);
  hits.set(ip, recent);
  return recent.length > RATE.max;
}

export function buildPrompt(c: Ctx): string {
  return `Ekteki PDF bir su analiz laboratuvarı raporudur. Aşağıdaki sistem bağlamına göre SADECE geçerli bir JSON nesnesi döndür (başka metin, açıklama veya kod bloğu yok).

Sistem bağlamı:
- Kuyu: ${c.wellName}
- Sistemin numune anındaki bor tahmini: ${c.estimate == null ? 'yok' : `${c.estimate.toFixed(2)} mg/l`}
- Etkin mod ve sınır: ${c.mode}, sınır ${c.limit} mg/l
- Son kalibrasyon: ${c.calibration ? `${c.calibration.date}, lab bor ${c.calibration.boronLab} mg/l, EC ${c.calibration.ecLab} µS/cm` : 'yok'}
- Açık öneri: ${c.recommendation ?? 'yok'}

JSON şeması:
{ "kuyu": string|null, "tarih": "YYYY-MM-DD"|null, "bor_mg_l": number|null, "iletkenlik_us_cm": number|null, "sicaklik_c": number|null, "klorur_mg_l": number|null,
  "ozet": string, "guven": "yüksek"|"orta"|"düşük" }

Kurallar:
- Değerleri yalnızca raporda yazdığı gibi oku. Raporda olmayan alanı UYDURMA, null bırak. Ondalık virgülü noktaya çevir (4,776 → 4.776). Tarih numune tarihidir.
- "ozet": operatör için sade Türkçe, 2-3 cümle. İçermesi gerekenler: laboratuvar borunun sistemin tahminiyle karşılaştırması ve fark yüzdesi (|tahmin − lab| / lab); etkin sınırın altında mı üstünde mi; açık önerinin hâlâ geçerli olup olmadığı; klorür yüksek ve bor düşükse tuzlanma ipucu; fark %25'ten büyükse "tahmin sapması yüksek" ifadesi. Bor okunamadıysa bunu söyle.
- "guven": okuma ve eşleştirme güveniniz.`;
}

async function callClaude(pdf: Buffer, ctx: Ctx, key: string): Promise<string> {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: MODEL, max_tokens: 1024,
      messages: [{ role: 'user', content: [
        { type: 'document', source: { type: 'base64', media_type: 'application/pdf', data: pdf.toString('base64') } },
        { type: 'text', text: buildPrompt(ctx) },
      ] }],
    }),
  });
  if (!r.ok) throw new Error(`Anthropic API ${r.status}`);
  const j = (await r.json()) as { content?: { type: string; text?: string }[] };
  return j.content?.find((b) => b.type === 'text')?.text ?? '';
}

/** Pulls the JSON object out of the model text and validates it. Returns null when invalid. */
export function parseOutput(text: string): LabSummary | null {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return null;
  try {
    const r = Out.safeParse(JSON.parse(text.slice(a, b + 1)));
    return r.success ? r.data : null;
  } catch { return null; }
}

async function readBody(req: VercelRequest): Promise<Buffer> {
  if (Buffer.isBuffer(req.body)) return req.body;
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const ch of req as unknown as AsyncIterable<Buffer>) {
    size += ch.length;
    if (size > MAX_BYTES) throw new Error('too-large');
    chunks.push(ch);
  }
  return Buffer.concat(chunks);
}

const pageCount = (pdf: Buffer) => (pdf.toString('latin1').match(/\/Type\s*\/Page(?![s\w])/g) ?? []).length;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const send = (code: number, body: unknown) => res.status(code).json(body);
  if (req.method !== 'POST') return send(405, { error: 'Yalnızca POST' });
  const demo = process.env.DEMO_TOKEN;
  if (demo && req.headers['x-demo-token'] !== demo) return send(401, { error: 'Demo anahtarı gerekli' });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return send(503, { error: 'Sunucuda ANTHROPIC_API_KEY tanımlı değil' });
  const ip = String(req.headers['x-forwarded-for'] ?? req.socket?.remoteAddress ?? 'unknown').split(',')[0].trim();
  if (limited(ip)) return send(429, { error: 'Çok fazla istek; birkaç dakika sonra tekrar deneyin' });
  if (!String(req.headers['content-type'] ?? '').startsWith('application/pdf')) return send(415, { error: 'Yalnızca application/pdf kabul edilir' });

  let pdf: Buffer;
  try { pdf = await readBody(req); } catch { return send(413, { error: 'Dosya en fazla 4,5 MB olabilir' }); }
  if (pdf.length > MAX_BYTES) return send(413, { error: 'Dosya en fazla 4,5 MB olabilir' });
  if (pdf.length < 100 || pdf.subarray(0, 5).toString('latin1') !== '%PDF-') return send(400, { error: 'Geçerli bir PDF değil' });
  if (pageCount(pdf) > MAX_PAGES) return send(400, { error: `En fazla ${MAX_PAGES} sayfa` });

  let ctx: Ctx;
  try { ctx = Ctx.parse(JSON.parse(decodeURIComponent(String(req.headers['x-context'] ?? '')))); } catch { return send(400, { error: 'Bağlam (x-context) geçersiz' }); }

  try {
    for (let attempt = 0; attempt < 2; attempt++) { // invalid output: retry once
      const out = parseOutput(await callClaude(pdf, ctx, key));
      if (out) return send(200, out);
    }
    return send(502, { error: 'Model geçerli bir sonuç döndürmedi' });
  } catch (e) {
    return send(502, { error: e instanceof Error ? e.message : 'Model çağrısı başarısız' });
  }
}
