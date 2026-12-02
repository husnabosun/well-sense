import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ChevronDown, ChevronRight, Download, Printer, Search } from 'lucide-react';
import Header from '../components/Header';
import InfoTip, { TIPS } from '../components/InfoTip';
import { LEDGER_CAT, useStore, type LedgerCat, type LedgerEntry, type LedgerType } from '../lib/store';
import { fmtLimit, trFmt } from '../lib/twin';

const TABS: { key: 'tumu' | LedgerCat; label: string }[] = [
  { key: 'tumu', label: 'Tümü' }, { key: 'olay', label: 'Olaylar' }, { key: 'karar', label: 'Kararlar' },
  { key: 'numune', label: 'Numuneler' }, { key: 'komut', label: 'Pompa komutları' },
];
const TYPE_STYLE: Record<LedgerType, string> = {
  'Uyarı': 'bg-[#FDECEC] text-[#C62828]', Senaryo: 'bg-[#FFF1DF] text-[#9A5B00]', Mod: 'bg-[#E8F0FE] text-[#1D4ED8]', 'Doğrulama': 'bg-[#E7F6EC] text-[#15803D]',
  Karar: 'bg-ink text-white', 'İş emri': 'bg-gray-200 text-gray-700', 'Pompa komutu': 'bg-gray-100 text-gray-700', Numune: 'bg-[#E8F0FE] text-[#1D4ED8]', 'Lab sonucu': 'bg-[#E8F0FE] text-[#1D4ED8]',
};
const fmtTime = (ms: number) => new Date(ms).toLocaleString('tr-TR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

/** 6 h trend (hourly) with the limit line; last point = the event. */
function Spark({ values, limit }: { values: number[]; limit: number }) {
  if (values.length < 2) return <p className="text-xs text-muted">Bu kayıt için eğilim verisi yok.</p>;
  const W = 220, H = 56, top = Math.max(limit * 1.2, ...values) || 1;
  const x = (i: number) => (i / (values.length - 1)) * (W - 8) + 4, y = (v: number) => H - 4 - (v / top) * (H - 8);
  const d = values.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  return (
    <svg width={W} height={H} role="img" aria-label="Olaya kadar son 6 saatte tahmini bor eğilimi ve sınır çizgisi" className="max-w-full">
      <line x1="0" x2={W} y1={y(limit)} y2={y(limit)} stroke="#E5484D" strokeDasharray="4 3" />
      <path d={d} fill="none" stroke="#2563EB" strokeWidth="2" />
      <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r="3.5" fill="#2563EB" />
    </svg>
  );
}

export default function Ledger() {
  const { state } = useStore();
  const [params, setParams] = useSearchParams();
  const [openId, setOpenId] = useState<string | null>(null);
  const tab = TABS.find((t) => t.key === params.get('tur'))?.key ?? 'tumu';
  const wellF = params.get('kuyu') ?? '';
  const q = params.get('q') ?? '';
  const name = (id?: number) => (id ? state.wells.find((w) => w.id === id)?.name ?? `Kuyu ${id}` : '—');
  const set = (k: string, v: string) => { const n = new URLSearchParams(params); if (v) n.set(k, v); else n.delete(k); setParams(n, { replace: true }); };

  const inWell = (e: LedgerEntry) => !wellF || String(e.wellId) === wellF;
  const match = (e: LedgerEntry) => !q || `${e.text} ${e.who} ${e.type} ${name(e.wellId)} ${e.alertId ?? ''}`.toLowerCase().includes(q.toLowerCase());
  const base = state.ledger.filter((e) => inWell(e) && match(e));
  const rows = base.filter((e) => tab === 'tumu' || LEDGER_CAT[e.type] === tab);
  const count = (k: 'tumu' | LedgerCat) => (k === 'tumu' ? base.length : base.filter((e) => LEDGER_CAT[e.type] === k).length);

  const exportCsv = () => {
    const head = ['Zaman', 'Kuyu', 'Tür', 'Özet', 'Kim', 'Uyarı no', 'İletkenlik (µS/cm)', 'Sıcaklık (°C)', 'Debi (m³/sa)', 'Su seviyesi (m)', 'Tahmini bor (mg/l)', 'Aralık (mg/l)', 'Mod', 'Sınır (mg/l)'];
    const c = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`;
    const lines = rows.map((r) => {
      const s = r.snap;
      return [
        new Date(r.atMs).toLocaleString('tr-TR'), name(r.wellId), r.type, r.text, r.who, r.alertId ?? '',
        s?.ec ?? '', s?.temp != null ? trFmt(s.temp, 1) : '', s?.flow != null ? Math.round(s.flow) : '', s?.level != null ? trFmt(s.level, 1) : '',
        s?.boron != null ? trFmt(s.boron) : '', s?.lo != null && s?.hi != null ? `${trFmt(s.lo)}–${trFmt(s.hi)}` : '', s?.mode ?? '', s ? trFmt(s.limit) : '',
      ].map(c).join(';');
    });
    const blob = new Blob(['﻿' + [head.map(c).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kayit-defteri-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const jump = (id: string) => { setOpenId(id); window.setTimeout(() => document.getElementById(`row-${id}`)?.scrollIntoView({ block: 'center' }), 0); };

  return (
    <>
      <div className="print:hidden">
        <Header title="Kayıt defteri" subtitle="Her uyarı, karar, pompa komutu ve numune burada zaman sırasıyla durur; bir satıra tıklayıp kanıtını görebilir, CSV veya denetim raporu olarak dışa aktarabilirsiniz."
          actions={<>
            <button type="button" className="btn" onClick={exportCsv} disabled={rows.length === 0}><Download size={16} aria-hidden="true" />CSV indir</button>
            <button type="button" className="btn" onClick={() => window.print()} disabled={rows.length === 0}><Printer size={16} aria-hidden="true" />Denetim raporu (PDF yazdır)</button>
          </>} />
      </div>
      <div className="space-y-4 p-4 sm:p-7">
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <div role="group" aria-label="Kayıt türü" className="flex flex-wrap gap-2">
            {TABS.map((t) => (
              <button key={t.key} type="button" aria-pressed={tab === t.key} onClick={() => set('tur', t.key === 'tumu' ? '' : t.key)}
                className={`btn ${tab === t.key ? '!border-ink !bg-ink !text-white' : ''}`}>{t.label} <span className="opacity-70">{count(t.key)}</span></button>
            ))}
          </div>
          <label className="sr-only" htmlFor="lg-well">Kuyu</label>
          <select id="lg-well" className="btn" value={wellF} onChange={(e) => set('kuyu', e.target.value)}>
            <option value="">Tüm kuyular</option>
            {state.baseWells.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}
          </select>
          <label className="flex min-w-[200px] flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3">
            <Search size={16} className="text-muted" aria-hidden="true" />
            <input aria-label="Kayıtlarda ara" placeholder="Ara: kuyu, uyarı no, kişi, metin…" className="min-h-[42px] w-full bg-transparent text-sm outline-none" value={q} onChange={(e) => set('q', e.target.value)} />
          </label>
        </div>

        <ul className="card divide-y divide-line print:hidden" aria-label="Kayıtlar">
          {rows.length === 0 && (
            <li className="p-6 text-sm text-muted">
              {state.ledger.length === 0 ? 'Henüz kayıt yok. Bir uyarı açıldığında, bir öneri onaylandığında veya numune istendiğinde burada görünür.' : 'Bu süzgece uyan kayıt yok. Süzgeçleri değiştirmeyi deneyin.'}
            </li>
          )}
          {rows.map((r) => {
            const open = openId === r.id;
            const related = r.alertId ? state.ledger.filter((x) => x.alertId === r.alertId).sort((a, b) => a.atMs - b.atMs) : [];
            const s = r.snap;
            return (
              <li key={r.id} id={`row-${r.id}`}>
                <button type="button" aria-expanded={open} onClick={() => setOpenId(open ? null : r.id)}
                  className="grid w-full grid-cols-[20px_1fr] items-start gap-x-2 gap-y-1 px-4 py-3 text-left hover:bg-gray-50 md:grid-cols-[20px_110px_70px_120px_1fr_150px] md:items-center">
                  {open ? <ChevronDown size={16} aria-hidden="true" /> : <ChevronRight size={16} aria-hidden="true" />}
                  <span className="col-start-2 whitespace-nowrap text-sm text-muted md:col-start-auto">{fmtTime(r.atMs)}</span>
                  <span className="col-start-2 text-sm font-medium md:col-start-auto">{name(r.wellId)}</span>
                  <span className="col-start-2 md:col-start-auto"><span className={`chip whitespace-nowrap ${TYPE_STYLE[r.type]}`}>{r.type}</span></span>
                  <span className={`col-start-2 text-sm md:col-start-auto ${r.type === 'Pompa komutu' ? 'font-mono text-xs' : ''}`}>{r.text}</span>
                  <span className="col-start-2 text-sm text-muted md:col-start-auto md:text-right">{r.who}</span>
                </button>
                {open && (
                  <div className="grid gap-5 bg-bg px-4 py-4 md:grid-cols-3 md:pl-10" role="region" aria-label="Kanıt paneli">
                    <div>
                      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted">O andaki sensör değerleri</h3>
                      {s ? (
                        <dl className="mt-2 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1 text-sm">
                          <dt className="text-muted">İletkenlik</dt><dd>{s.ec ?? '—'} µS/cm</dd>
                          <dt className="text-muted">Sıcaklık</dt><dd>{s.temp != null ? `${trFmt(s.temp, 1)} °C` : '—'}</dd>
                          <dt className="text-muted">Debi</dt><dd>{s.flow != null ? `${Math.round(s.flow)} m³/sa` : '—'}</dd>
                          <dt className="text-muted">Su seviyesi</dt><dd>{s.level != null ? `${trFmt(s.level, 1)} m` : '—'}</dd>
                          <dt className="text-muted">Tahmini bor<InfoTip text={TIPS.boron} /></dt><dd className="font-semibold">{s.boron != null ? `${trFmt(s.boron)} mg/l` : '—'}</dd>
                          <dt className="text-muted">Aralık<InfoTip text={TIPS.range} /></dt><dd>{s.lo != null && s.hi != null ? `${trFmt(s.lo)}–${trFmt(s.hi)} mg/l` : '—'}</dd>
                          <dt className="text-muted">Mod · sınır</dt><dd className="text-right">{s.mode} · {fmtLimit(s.limit)} mg/l</dd>
                        </dl>
                      ) : <p className="mt-2 text-sm text-muted">Bu geçmiş kayıt için o anın sensör görüntüsü saklanmamış.</p>}
                      {r.detail && (
                        <div className="mt-3 rounded-xl bg-white p-3 text-sm">
                          <div className="text-xs font-semibold">{r.detailSrc === 'ai' ? 'Yapay zekâ özeti · Claude ile oluşturuldu' : 'Otomatik özet (çevrimdışı)'}</div>
                          <p className="mt-1 leading-relaxed">{r.detail}</p>
                        </div>
                      )}
                      {s && <div className="mt-3"><div className="mb-1 text-xs text-muted">Olaya kadar son 6 saat · tahmini bor</div><Spark values={s.spark} limit={s.limit} /></div>}
                    </div>
                    <div className="md:col-span-2">
                      <h3 className="text-[11px] font-semibold uppercase tracking-widest text-muted">İlişkili kayıtlar {r.alertId && <span className="font-mono normal-case tracking-normal">· {r.alertId}</span>}</h3>
                      {related.length > 1 ? (
                        <ol className="mt-2 space-y-1.5 border-l-2 border-line pl-3">
                          {related.map((x) => (
                            <li key={x.id}>
                              <button type="button" onClick={() => jump(x.id)} aria-current={x.id === r.id} className={`flex w-full flex-wrap items-center gap-2 rounded-lg px-2 py-1 text-left text-sm hover:bg-white ${x.id === r.id ? 'bg-white font-semibold' : ''}`}>
                                <span className="w-24 shrink-0 text-xs text-muted">{fmtTime(x.atMs)}</span>
                                <span className={`chip ${TYPE_STYLE[x.type]}`}>{x.type}</span>
                                <span className="min-w-0 flex-1">{x.text}</span>
                              </button>
                            </li>
                          ))}
                        </ol>
                      ) : <p className="mt-2 text-sm text-muted">Bu kayıtla bağlantılı başka kayıt yok. (Uyarı → karar → komut → doğrulama → lab zinciri uyarı numarasıyla bağlanır.)</p>}
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        {/* Audit report: printed with all details, nothing collapsed. */}
        <div className="hidden print:block">
          <h1 className="text-xl font-bold">WellSense · Denetim raporu</h1>
          <p className="mb-3 text-xs">Oluşturulma: {new Date().toLocaleString('tr-TR')} · {rows.length} kayıt · süzgeç: {TABS.find((t) => t.key === tab)?.label}{wellF ? ` · ${name(+wellF)}` : ''}{q ? ` · “${q}”` : ''} · Demo verisi</p>
          <table className="w-full border-collapse text-[10px]">
            <thead><tr className="border-b border-black text-left"><th className="py-1 pr-2">Zaman</th><th className="pr-2">Kuyu</th><th className="pr-2">Tür</th><th className="pr-2">Özet</th><th className="pr-2">Kim</th><th className="pr-2">EC</th><th className="pr-2">°C</th><th className="pr-2">Debi</th><th className="pr-2">Bor (aralık)</th><th>Mod · sınır</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="break-inside-avoid border-b border-gray-300 align-top">
                  <td className="py-1 pr-2">{fmtTime(r.atMs)}</td><td className="pr-2">{name(r.wellId)}</td><td className="pr-2">{r.type}</td><td className="pr-2">{r.text}</td><td className="pr-2">{r.who}</td>
                  <td className="pr-2">{r.snap?.ec ?? '—'}</td><td className="pr-2">{r.snap?.temp != null ? trFmt(r.snap.temp, 1) : '—'}</td><td className="pr-2">{r.snap?.flow != null ? Math.round(r.snap.flow) : '—'}</td>
                  <td className="pr-2">{r.snap?.boron != null ? `${trFmt(r.snap.boron)} (${trFmt(r.snap.lo ?? 0)}–${trFmt(r.snap.hi ?? 0)})` : '—'}</td><td>{r.snap ? `${r.snap.mode} · ${fmtLimit(r.snap.limit)}` : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
