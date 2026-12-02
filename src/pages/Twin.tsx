import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import ActionChip from '../components/ActionChip';
import Header from '../components/Header';
import ScenarioCard from '../components/ScenarioCard';
import WellCrossSection from '../components/WellCrossSection';
import ForecastChart from '../components/charts/ForecastChart';
import { useStore } from '../lib/store';
import VirtualTag from '../components/VirtualTag';
import { TWIN_DEFAULT_Q } from '../config/constants';
import { EVENT_INTERPRETATIONS, EVENT_LABELS, Q_MAX, Q_MIN, fmtLimit, recommendedMaxFlow, timeToExceed, trFmt, type TwinEvent } from '../lib/twin';

const DEFAULT_Q = TWIN_DEFAULT_Q;
const DEFAULT_T = 24;

export default function Twin() {
  const { state } = useStore();
  const limit = state.limit;
  const [q, setQ] = useState(DEFAULT_Q);
  const [t, setT] = useState(DEFAULT_T);
  const [event, setEvent] = useState<TwinEvent>('none');

  const exceed = timeToExceed(q, event, limit);
  const rec = recommendedMaxFlow(event, limit);
  const over = exceed !== null;
  const events = Object.keys(EVENT_LABELS) as Exclude<TwinEvent, 'none'>[];

  const reset = () => { setQ(DEFAULT_Q); setT(DEFAULT_T); setEvent('none'); };

  return (
    <>
      <Header
        title={<>Dijital İkiz · Kuyu 3 <span className="chip bg-[#E8F0FE] text-[#1D4ED8]">Seviye 1 · sentetik veri</span></>}
        subtitle="Kuyunun sanal kopyasında debiyi değiştirip bor tahminine etkisini görebilir, bir senaryo tetikleyip sistemin tepkisini izleyebilirsiniz."
        actions={<>
          <Link to="/kuyular/3" className="btn">Kuyu detayı</Link>
          <button type="button" className="btn" onClick={reset}><RotateCcw size={16} aria-hidden="true" />Sıfırla</button>
        </>}
      />
      <div className="grid gap-5 p-4 sm:p-7 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start">
        <aside className="space-y-4 lg:sticky lg:top-4">
          <ScenarioCard />
          <section className="card p-4" aria-label="Debiyi dene">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold">Debiyi dene</h2>
              <span className="chip bg-[#FDECEC] text-[#C62828]">Sınır: {fmtLimit(limit)} mg/l</span>
            </div>
            <label className="mt-3 block text-sm font-medium">
              <span className="flex items-baseline justify-between">Kuyu 3 debisi <span><b className="text-lg">{q}</b> <span className="text-xs text-muted">m³/sa</span></span></span>
              <input type="range" min={Q_MIN} max={Q_MAX} step={1} value={q} onChange={(e) => setQ(+e.target.value)} className="h-9 w-full" aria-valuetext={`${q} metreküp/saat`} />
            </label>
            <label className="block text-sm font-medium">
              <span className="flex items-baseline justify-between">Zaman <span><b className="text-lg">+{t}</b> <span className="text-xs text-muted">sa</span></span></span>
              <input type="range" min={0} max={48} step={1} value={t} onChange={(e) => setT(+e.target.value)} className="h-9 w-full" aria-valuetext={`${t} saat sonra`} />
            </label>
            <p role="status" className={`mt-2 rounded-xl px-3 py-2 text-sm font-medium ${over ? 'bg-[#FDECEC] text-[#C62828]' : 'bg-[#E7F6EC] text-[#15803D]'}`}>
              {over ? `Bu debide sınır ~${Math.round(exceed!)} saat sonra aşılıyor.` : '48 saat içinde sınır aşılmıyor.'}
            </p>
            <div className="mt-3 flex items-center justify-between gap-3 border-t border-line pt-3">
              <div>
                <div className="text-xs text-muted">Önerilen azami debi</div>
                <div className="text-3xl font-bold leading-tight" data-testid="qmax">{rec} <span className="text-sm font-medium text-muted">m³/sa</span></div>
              </div>
              <button type="button" className="btn btn-dark" onClick={() => setQ(rec)} disabled={q === rec}>Uygula</button>
            </div>
            <p className="mt-1 text-xs text-muted">Bu debinin altında 48 saat boyunca bor, sınırın %95’inin altında kalır.</p>
            {over && <div className="mt-2"><ActionChip action="karistir" label={`Önleyici: debiyi ${rec} m³/sa'e düşür`} /></div>}
          </section>
        </aside>

        <div className="min-w-0 space-y-5">
          <div className="grid gap-5 xl:grid-cols-2">
            <section className="card p-4" aria-labelledby="tw-sec">
              <h2 id="tw-sec" className="text-base font-bold">Kuyu kesiti · +{t} sa</h2>
              <div className="mt-2"><WellCrossSection q={q} t={t} event={event} /></div>
            </section>
            <section className="card p-4" aria-labelledby="tw-fc">
              <h2 id="tw-fc" className="text-base font-bold">Tahmini bor · 48 saat<VirtualTag /></h2>
              <div className="mt-2"><ForecastChart q={q} t={t} event={event} limit={limit} limitLabel={state.modeText} /></div>
              <p className="mt-2 text-xs leading-relaxed text-muted">Kesit ve grafik aynı modelden hesaplanıyor; debi–karışım ilişkisi pilot verisi gelene kadar literatüre dayalı varsayımdır.</p>
            </section>
          </div>
          <section className="card p-4" aria-labelledby="tw-ev">
            <div className="flex flex-wrap items-center gap-3">
              <h2 id="tw-ev" className="text-base font-bold">Olay yorumu <span className="text-xs font-normal text-muted">(kopya üzerinde)</span></h2>
              <div className="flex flex-wrap gap-2">
                {events.map((e) => (
                  <button key={e} type="button" aria-pressed={event === e} className={`btn !min-h-[40px] ${event === e ? '!border-ink !bg-ink !text-white' : ''}`} onClick={() => setEvent(event === e ? 'none' : e)}>{EVENT_LABELS[e]}</button>
                ))}
              </div>
            </div>
            <p className="mt-2 text-sm" aria-live="polite"><b>Sistemin yorumu:</b> {EVENT_INTERPRETATIONS[event]}</p>
          </section>
        </div>
      </div>
    </>
  );
}
