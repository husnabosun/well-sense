import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseNum, parseReportText, ruleSummary, type Ctx } from './labReport';
import handler, { buildPrompt, parseOutput } from '../../api/lab-summary';

const REPORT = 'Demo Su Analiz Laboratuvarı SU ANALİZ RAPORU Numune no: DSAL-2026-003 Kuyu: SK8 Numune tarihi: 02.12.2026 Parametre Sonuç Birim Bor 4,776 mg/L ICP-MS Elektriksel iletkenlik 1198 µS/cm Elektrot Sıcaklık 22,3 °C Termometre Klorür 74 mg/L';
const ctx = (o: Partial<Ctx> = {}): Ctx => ({ wellName: 'Kuyu 3 (SK8)', estimate: 4.471, mode: 'İçme suyu · WHO', limit: 2.4, calibration: null, recommendation: 'Durdur ve başka kuyuya geç: Kuyu 3 → Kuyu 1', ...o });

describe('offline report reader', () => {
  it('extracts the values from the plain lab layout', () => {
    expect(parseReportText(REPORT)).toEqual({ kuyu: 'SK8', tarih: '2026-12-02', bor: 4.776, ec: 1198, temp: 22.3, cl: 74 });
  });
  it('leaves missing fields null instead of inventing them', () => {
    expect(parseReportText('Kuyu: SK2 Numune tarihi: 01.02.2026 Bor 0,884 mg/L')).toMatchObject({ kuyu: 'SK2', bor: 0.884, ec: null, temp: null, cl: null });
  });
  it('parses Turkish number formats', () => {
    expect(parseNum('4,776')).toBe(4.776); expect(parseNum('7.910', true)).toBe(7910); expect(parseNum('1.188')).toBe(1.188);
  });
});

describe('rule-based summary', () => {
  it('compares with the estimate, the limit and the open recommendation', () => {
    const s = ruleSummary(ctx(), parseReportText(REPORT));
    expect(s).toContain('4,78 mg/l'); expect(s).toContain('fark %6'); expect(s).toContain('üstünde'); expect(s).toContain('hâlâ geçerli');
    expect(s).not.toContain('sapması yüksek');
  });
  it('flags a deviation above 25 %', () => {
    expect(ruleSummary(ctx({ estimate: 1.188 }), { ...parseReportText(REPORT), bor: 0.884 })).toContain('Tahmin sapması yüksek');
  });
  it('hints salinization when chloride is high and boron low', () => {
    expect(ruleSummary(ctx({ estimate: 0.88 }), { kuyu: 'SK12', tarih: null, bor: 0.88, ec: 7910, temp: 21.9, cl: 250 })).toContain('tuzlanma işareti');
  });
});

describe('server: validation and guardrails (fetch to Anthropic is mocked)', () => {
  const GOOD = { kuyu: 'SK8', tarih: '2026-12-02', bor_mg_l: 4.776, iletkenlik_us_cm: 1198, sicaklik_c: 22.3, klorur_mg_l: 74, ozet: 'Lab bor 4,78 mg/l; tahminle uyumlu.', guven: 'yüksek' };
  const pdf = Buffer.from('%PDF-1.4\n1 0 obj << /Type /Page >> endobj\n' + 'x'.repeat(200));
  const res = () => { const r: any = { code: 0, body: null }; r.status = (c: number) => { r.code = c; return r; }; r.json = (b: unknown) => { r.body = b; return r; }; return r; };
  const req = (o: any = {}) => ({ method: 'POST', headers: { 'content-type': 'application/pdf', 'x-context': encodeURIComponent(JSON.stringify(ctx())), 'x-forwarded-for': `1.1.1.${Math.floor(Math.random() * 250)}` }, body: pdf, socket: {}, ...o });
  afterEach(() => { vi.unstubAllGlobals(); delete process.env.ANTHROPIC_API_KEY; delete process.env.DEMO_TOKEN; });

  it('parseOutput accepts strict JSON (also inside a code fence) and rejects others', () => {
    expect(parseOutput('```json\n' + JSON.stringify(GOOD) + '\n```')).toEqual(GOOD);
    expect(parseOutput(JSON.stringify({ ...GOOD, guven: 'kesin' }))).toBeNull();
    expect(parseOutput(JSON.stringify({ ...GOOD, ekstra: 1 }))).toBeNull();
    expect(parseOutput('merhaba')).toBeNull();
  });
  it('prompt carries the context and never asks to invent values', () => {
    const p = buildPrompt(ctx());
    expect(p).toContain('4.47 mg/l'); expect(p).toContain('UYDURMA'); expect(p).toContain('%25');
  });
  it('rejects non-PDF, missing key and bad token; key is read from env only', async () => {
    let r = res(); await handler(req({ headers: { 'content-type': 'text/plain' } }), r); expect(r.code).toBe(503);
    process.env.ANTHROPIC_API_KEY = 'k';
    r = res(); await handler(req({ headers: { 'content-type': 'text/plain', 'x-forwarded-for': '2.2.2.2' } }), r); expect(r.code).toBe(415);
    process.env.DEMO_TOKEN = 'secret';
    r = res(); await handler(req(), r); expect(r.code).toBe(401);
  });
  it('returns validated JSON, retries once on invalid output, then errors', async () => {
    process.env.ANTHROPIC_API_KEY = 'test-key';
    const calls: any[] = [];
    const answer = (text: string) => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text }] }) });
    vi.stubGlobal('fetch', vi.fn(async (_u: string, init: any) => { calls.push(init); return calls.length === 1 ? answer('nope') : answer(JSON.stringify(GOOD)); }));
    let r = res(); await handler(req(), r);
    expect(r.code).toBe(200); expect(r.body).toEqual(GOOD); expect(calls).toHaveLength(2);
    const sent = JSON.parse(calls[0].body);
    expect(sent.model).toBe('claude-haiku-5-5');
    expect(sent.messages[0].content[0]).toMatchObject({ type: 'document', source: { type: 'base64', media_type: 'application/pdf' } });
    expect(calls[0].headers['x-api-key']).toBe('test-key');
    vi.stubGlobal('fetch', vi.fn(async () => answer('still not json')));
    r = res(); await handler(req(), r); expect(r.code).toBe(502);
  });
  it('rate limits per IP (10 / 10 min)', async () => {
    process.env.ANTHROPIC_API_KEY = 'k';
    vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, status: 200, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(GOOD) }] }) })));
    const codes: number[] = [];
    for (let i = 0; i < 11; i++) { const r = res(); await handler(req({ headers: { 'content-type': 'application/pdf', 'x-context': encodeURIComponent(JSON.stringify(ctx())), 'x-forwarded-for': '9.9.9.9' } }), r); codes.push(r.code); }
    expect(codes.slice(0, 10).every((c) => c === 200)).toBe(true); expect(codes[10]).toBe(429);
  });
});
