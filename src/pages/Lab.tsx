import { useEffect, useRef, useState } from 'react';
import { Download, FileUp, Loader2, Sparkles, Upload } from 'lucide-react';
import Header from '../components/Header';
import Modal from '../components/Modal';
import { effStatus, useStore, type LabRequest } from '../lib/store';
import { recommend } from '../lib/recommend';
import { analyzeReport, MAX_BYTES, preloadPdf, TOKEN_KEY, ruleSummary, type Analysis, type Ctx } from '../lib/labReport';
import { trFmt } from '../lib/twin';

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
const todayIso = () => new Date().toISOString().slice(0, 10);
const num = (s: string) => { const n = Number(s.trim().replace(',', '.')); return s.trim() !== '' && Number.isFinite(n) ? n : null; };
const txt = (v: number | null) => (v == null ? '' : String(v).replace('.', ','));
const DEMO_FILES = [['Kuyu 1', 'ornek-rapor-kuyu1-SK13.pdf'], ['Kuyu 2', 'ornek-rapor-kuyu2-SK2.pdf'], ['Kuyu 3', 'ornek-rapor-kuyu3-SK8.pdf'], ['Kuyu 4', 'ornek-rapor-kuyu4-SK12.pdf']] as const;

function ResultForm({ req, onClose }: { req: LabRequest; onClose: () => void }) {
  const { state, enterLabResult } = useStore();
  const [val, setVal] = useState('');
  const [date, setDate] = useState(todayIso());
  const n = Number(val.replace(',', '.'));
  const valid = val.trim() !== '' && Number.isFinite(n) && n >= 0 && n < 200 && date !== '';
  const wn = state.wells.find((w) => w.id === req.wellId)?.name;
  return (
    <Modal title={`Sonuç gir · ${wn}`} onClose={onClose}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); if (!valid) return; enterLabResult(req.id, n, new Date(`${date}T12:00:00`).getTime()); onClose(); }}>
        <label className="block text-sm font-medium">Laboratuvar bor değeri (mg/l)
          <input autoFocus inputMode="decimal" placeholder="örn. 0,85" className="btn mt-1 w-full justify-start" value={val} onChange={(e) => setVal(e.target.value)} />
        </label>
        <label className="block text-sm font-medium">Numune tarihi
          <input type="date" max={todayIso()} className="btn mt-1 w-full justify-start" value={date} onChange={(e) => setDate(e.target.value)} />
        </label>
        <p className="text-xs text-muted">Kaydedince model bu kuyuya göre yeniden ayarlanır.</p>
        <div className="flex justify-end gap-2">
          <button type="button" className="btn" onClick={onClose}>Vazgeç</button>
          <button type="submit" className="btn btn-dark" disabled={!valid}>Kaydet</button>
        </div>
      </form>
    </Modal>
  );
}

/** "Sonuç yükle": PDF → reading → editable confirmation + summary → save. */
function UploadModal({ onClose, firstWell }: { onClose: () => void; firstWell: number }) {
  const { state, saveLabSample } = useStore();
  const [wellId, setWellId] = useState(firstWell);
  const [phase, setPhase] = useState<'pick' | 'reading' | 'confirm'>('pick');
  const [err, setErr] = useState('');
  const [drag, setDrag] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [an, setAn] = useState<Analysis | null>(null);
  const [f, setF] = useState({ bor: '', ec: '', temp: '', cl: '', date: todayIso() });
  const [token, setToken] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const ctxFor = (id: number): Ctx => {
    const w = state.wells.find((x) => x.id === id)!;
    const open = state.alerts.find((a) => a.wellId === id && effStatus(a, Date.now()) === 'acik');
    return {
      wellName: `${w.name} (${w.realId})`, estimate: w.boron, mode: state.modeText, limit: state.limit,
      calibration: state.baseWells.find((x) => x.id === id)?.calibration ?? null,
      recommendation: open ? recommend(open, state.wells, state.ctx).primary.label : null,
    };
  };
  const run = async (file: File, id: number) => {
    setPhase('reading'); setErr('');
    let tk: string | null = token || null;
    try { tk = tk ?? localStorage.getItem(TOKEN_KEY); } catch { /* storage unavailable */ }
    try {
      const a = await analyzeReport(file, ctxFor(id), tk);
      setAn(a);
      setF({ bor: txt(a.values.bor), ec: txt(a.values.ec), temp: txt(a.values.temp), cl: txt(a.values.cl), date: a.values.tarih ?? todayIso() });
      setPhase('confirm');
    } catch {
      setErr('Rapor okunamadı. Dosyanın metin içeren bir PDF olduğundan emin olun ya da değeri “Elle gir” ile yazın.');
      setPhase('pick');
    }
  };
  const take = (file: File | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) return setErr('Yalnızca PDF dosyası yüklenebilir.');
    if (file.size > MAX_BYTES) return setErr('Dosya en fazla 4,5 MB olabilir.');
    setFile(file); run(file, wellId);
  };

  const bor = num(f.bor);
  const valid = bor != null && bor >= 0 && bor < 200 && f.date !== '';
  const real = an?.values.kuyu ?? null;
  const target = real ? state.wells.find((w) => w.realId.toUpperCase() === real.toUpperCase()) : undefined;
  const mismatch = target && target.id !== wellId ? target : undefined;
  // keep the summary in step with what the operator corrects (offline summaries are rule-based and instant)
  const summary = an && an.source === 'offline' && bor != null ? ruleSummary(ctxFor(wellId), { ...an.values, bor, cl: num(f.cl) }) : an?.summary ?? '';

  return (
    <Modal title="Sonuç yükle" onClose={onClose} wide>
      {phase === 'pick' && (
        <div className="space-y-4">
          <label className="block text-sm font-medium">Kuyu
            <select className="btn mt-1 w-full justify-start" value={wellId} onChange={(e) => setWellId(+e.target.value)}>
              {state.baseWells.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.realId})</option>)}
            </select>
          </label>
          <div onDragOver={(e) => { e.preventDefault(); setDrag(true); }} onDragLeave={() => setDrag(false)}
            onDrop={(e) => { e.preventDefault(); setDrag(false); take(e.dataTransfer.files[0]); }}
            className={`flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed p-8 text-center ${drag ? 'border-brand bg-[#E8F0FE]' : 'border-line bg-bg'}`}>
            <FileUp size={28} className="text-muted" aria-hidden="true" />
            <p className="text-sm font-medium">PDF raporu buraya sürükleyin</p>
            <button type="button" className="btn" onClick={() => input.current?.click()}>PDF seç</button>
            <input ref={input} type="file" accept="application/pdf,.pdf" className="sr-only" aria-label="PDF raporu seç" onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
            <p className="text-xs text-muted">En fazla 4,5 MB · en fazla 5 sayfa</p>
          </div>
          {err && <p role="alert" className="rounded-xl bg-[#FDECEC] px-3 py-2 text-sm text-[#C62828]">{err}</p>}
        </div>
      )}
      {phase === 'reading' && (
        <div className="flex items-center justify-center gap-3 py-12 text-sm font-medium" role="status"><Loader2 className="animate-spin" size={20} aria-hidden="true" />Rapor okunuyor…</div>
      )}
      {phase === 'confirm' && an && (
        <form className="space-y-4" onSubmit={(e) => {
          e.preventDefault();
          if (!valid) return;
          saveLabSample({ wellId, lab: bor!, dateMs: new Date(`${f.date}T12:00:00`).getTime(), ec: num(f.ec) ?? undefined, cl: num(f.cl) ?? undefined, summary, summarySrc: an.source });
          onClose();
        }}>
          <h3 className="text-sm font-bold">Okunan değerleri kontrol edin</h3>
          {mismatch && (
            <p role="alert" className="rounded-xl bg-[#FFF1DF] px-3 py-2 text-sm text-[#9A5B00]">
              Rapordaki kuyu ({real}) seçilen kuyuyla eşleşmiyor; {mismatch.name} olabilir.{' '}
              <button type="button" className="font-semibold underline" onClick={() => { setWellId(mismatch.id); if (file) run(file, mismatch.id); }}>{mismatch.name} için yeniden oku</button>
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block text-sm font-medium">Kuyu
              <select className="btn mt-1 w-full justify-start" value={wellId} onChange={(e) => setWellId(+e.target.value)}>
                {state.baseWells.map((w) => <option key={w.id} value={w.id}>{w.name} ({w.realId})</option>)}
              </select>
            </label>
            <label className="block text-sm font-medium">Numune tarihi
              <input type="date" className="btn mt-1 w-full justify-start" value={f.date} onChange={(e) => setF({ ...f, date: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">Bor (mg/l)
              <input inputMode="decimal" className="btn mt-1 w-full justify-start" value={f.bor} onChange={(e) => setF({ ...f, bor: e.target.value })} aria-invalid={!valid} />
            </label>
            <label className="block text-sm font-medium">İletkenlik (µS/cm)
              <input inputMode="decimal" className="btn mt-1 w-full justify-start" value={f.ec} onChange={(e) => setF({ ...f, ec: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">Sıcaklık (°C)
              <input inputMode="decimal" className="btn mt-1 w-full justify-start" value={f.temp} onChange={(e) => setF({ ...f, temp: e.target.value })} />
            </label>
            <label className="block text-sm font-medium">Klorür (mg/l)
              <input inputMode="decimal" className="btn mt-1 w-full justify-start" value={f.cl} onChange={(e) => setF({ ...f, cl: e.target.value })} />
            </label>
          </div>
          {!valid && <p className="text-xs text-[#C62828]">Bor değeri okunamadı veya geçersiz; lütfen elle girin.</p>}
          <section className="rounded-2xl border border-line bg-bg p-4" aria-label="Özet">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="flex items-center gap-1.5 text-sm font-bold"><Sparkles size={15} aria-hidden="true" />{an.source === 'ai' ? 'Yapay zekâ özeti' : 'Otomatik özet (çevrimdışı)'}</h3>
              <span className="chip bg-[#E8F0FE] text-[#1D4ED8]">{an.source === 'ai' ? 'Claude ile oluşturuldu' : 'Kurallara dayalı'}</span>
              {an.confidence && <span className="chip bg-gray-100 text-gray-600">Güven: {an.confidence}</span>}
            </div>
            <p className="mt-2 text-sm leading-relaxed">{summary}</p>
            <p className="mt-2 text-xs text-muted">Değerleri kaydetmeden önce kontrol edin; son karar operatörde.</p>
            {an.note && (
              <p className="mt-1 text-xs text-muted">{an.note}
                {an.note.includes('anahtar') && (
                  <span className="ml-1 inline-flex items-center gap-1">
                    <input aria-label="Demo anahtarı" className="rounded border border-line px-2 py-1" value={token} onChange={(e) => setToken(e.target.value)} />
                    <button type="button" className="underline" onClick={() => { try { localStorage.setItem(TOKEN_KEY, token); } catch { /* ignore */ } if (file) run(file, wellId); }}>Yeniden dene</button>
                  </span>
                )}
              </p>
            )}
          </section>
          <div className="flex justify-end gap-2">
            <button type="button" className="btn" onClick={onClose}>Vazgeç</button>
            <button type="submit" className="btn btn-dark" disabled={!valid}>Kaydet</button>
          </div>
        </form>
      )}
    </Modal>
  );
}

export default function Lab() {
  const { state } = useStore();
  const [active, setActive] = useState<LabRequest | null>(null);
  const [upload, setUpload] = useState(false);
  useEffect(() => { preloadPdf().catch(() => undefined); }, []); // so the offline reader is ready before it is needed
  const pending = state.labRequests.filter((l) => l.status === 'bekliyor');
  const results = [...state.labResults].sort((a, b) => b.atMs - a.atMs);
  const name = (id: number) => state.wells.find((w) => w.id === id)?.name;

  return (
    <>
      <Header title="Laboratuvar" subtitle="Laboratuvar raporunu (PDF) yükleyip değerleri okutabilir, tahminin sonuçla ne kadar tuttuğunu görebilirsiniz; her sonuç kuyuyu yeniden kalibre eder."
        actions={<button type="button" className="btn btn-dark" onClick={() => setUpload(true)}><Upload size={16} aria-hidden="true" />Sonuç yükle</button>} />
      <div className="grid gap-5 p-4 sm:p-7 xl:grid-cols-[380px_1fr] xl:items-start">
        <div className="space-y-5">
          <section className="card p-5" aria-labelledby="lab-up">
            <h2 id="lab-up" className="text-lg font-bold">Rapor yükle</h2>
            <p className="mt-1 text-sm text-muted">PDF raporu yükleyin; bor, iletkenlik, sıcaklık ve klorür okunur, kısa bir özet hazırlanır. Kaydetmeden önce değerleri siz onaylarsınız.</p>
            <div className="mt-3 text-xs text-muted">
              <span className="inline-flex items-center gap-1 font-medium text-ink"><Download size={13} aria-hidden="true" />Örnek rapor indir:</span>{' '}
              {DEMO_FILES.map(([l, f], i) => <span key={f}>{i > 0 && ' · '}<a className="text-brand underline" href={`/demo-lab/${f}`} download>{l}</a></span>)}
            </div>
          </section>
          <section className="card p-5" aria-labelledby="lab-pending">
            <div className="flex items-center gap-2">
              <h2 id="lab-pending" className="text-lg font-bold">Bekleyen numune talepleri</h2>
              <span className="chip bg-[#FFF1DF] text-[#9A5B00]">{pending.length}</span>
            </div>
            {pending.length === 0 ? <p className="mt-3 text-sm text-muted">Bekleyen talep yok. Bir öneri numune istediğinde ya da “Numune iste” düğmesine bastığınızda talep burada görünür.</p> : (
              <ul className="mt-3 space-y-2">
                {pending.map((l) => (
                  <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-bg p-3">
                    <div>
                      <span className="font-mono text-xs text-muted">{l.id}</span>
                      <div className="text-sm font-medium">{name(l.wellId)} · {l.reason}</div>
                      <div className="text-xs text-muted">{l.requestedAt} · {l.origin}</div>
                    </div>
                    <button type="button" className="btn" onClick={() => setActive(l)}>Elle gir</button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        <section className="card p-5" aria-labelledby="lab-hist">
          <h2 id="lab-hist" className="text-lg font-bold">Numune geçmişi</h2>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[560px] text-sm">
              <thead><tr className="border-b border-line text-left text-muted">
                <th className="py-2 font-medium">Tarih</th><th className="font-medium">Kuyu</th><th className="font-medium">Lab (mg/l)</th><th className="font-medium">Tahmin (numune anında)</th><th className="font-medium">Fark</th>
              </tr></thead>
              <tbody>
                {results.map((r) => {
                  const diff = r.model == null ? null : r.model - r.lab;
                  const ok = diff != null && Math.abs(diff) <= 0.1 + 1e-9;
                  return (
                    <tr key={r.id} className="border-b border-line align-top last:border-0">
                      <td className="py-3">{fmtDate(r.atMs)}</td><td>{name(r.wellId)}</td><td>{trFmt(r.lab)}</td><td>{r.model == null ? '—' : trFmt(r.model)}</td>
                      <td>
                        {diff == null ? <span className="text-muted">ilk numune</span> : <span className={`chip ${ok ? 'bg-[#E7F6EC] text-[#15803D]' : 'bg-[#FFF1DF] text-[#9A5B00]'}`}>{diff >= 0 ? '+' : '−'}{trFmt(Math.abs(diff))}</span>}
                        {r.summary && (
                          <details className="mt-1 max-w-xs text-xs">
                            <summary className="cursor-pointer text-brand">{r.summarySrc === 'ai' ? 'Yapay zekâ özeti' : 'Otomatik özet'}</summary>
                            <p className="mt-1 leading-relaxed">{r.summary}</p>
                          </details>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>
      {active && <ResultForm req={active} onClose={() => setActive(null)} />}
      {upload && <UploadModal onClose={() => setUpload(false)} firstWell={pending[0]?.wellId ?? 3} />}
    </>
  );
}
