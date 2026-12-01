import { useState } from 'react';
import { Link } from 'react-router-dom';
import { RotateCcw } from 'lucide-react';
import Header from '../components/Header';
import WellCrossSection from '../components/WellCrossSection';
import ForecastChart from '../components/charts/ForecastChart';
import { EVENT_INTERPRETATIONS, EVENT_LABELS, Q_MAX, Q_MIN, recommendedMaxFlow, timeToExceed, trFmt, type TwinEvent } from '../lib/twin';

const DEFAULT_Q = 45;
const DEFAULT_T = 24;

export default function Twin() {
  const [q, setQ] = useState(DEFAULT_Q);
  const [t, setT] = useState(DEFAULT_T);
  const [event, setEvent] = useState<TwinEvent>('none');

  const exceed = timeToExceed(q, event);
  const rec = recommendedMaxFlow(event);
  const over = exceed !== null;
  const events = Object.keys(EVENT_LABELS) as Exclude<TwinEvent, 'none'>[];

  const reset = () => { setQ(DEFAULT_Q); setT(DEFAULT_T); setEvent('none'); };

  return (
    <>
      <Header
        title={<>Dijital İkiz · Kuyu 3 <span className="chip bg-[#E8F0FE] text-[#1D4ED8]">Seviye 1 · sentetik veri</span></>}
        subtitle="Bir kararı kuyuda uygulamadan önce kopyasında dene"
        actions={<>
          <Link to="/kuyular/3" className="btn">Kuyu detayı</Link>
          <button type="button" className="btn" onClick={reset}><RotateCcw size={16} aria-hidden="true" />Sıfırla</button>
        </>}
      />
      <div className="space-y-5 p-4 sm:p-7">
        <section className="card p-5" aria-label="Kontroller">
          <div className="grid gap-4 md:grid-cols-2 md:gap-10">
            <label className="flex items-center gap-4 text-sm font-medium">
              <span className="w-24 shrink-0">Kuyu 3 debisi</span>
              <input type="range" min={Q_MIN} max={Q_MAX} step={1} value={q} onChange={(e) => setQ(+e.target.value)} className="h-11 min-w-0 flex-1" aria-valuetext={`${q} metreküp/saat`} />
              <span className="w-24 text-right"><b className="text-lg">{q}</b> <span className="text-xs text-muted">m³/sa</span></span>
            </label>
            <label className="flex items-center gap-4 text-sm font-medium">
              <span className="w-24 shrink-0">Zaman</span>
              <input type="range" min={0} max={48} step={1} value={t} onChange={(e) => setT(+e.target.value)} className="h-11 min-w-0 flex-1" aria-valuetext={`${t} saat sonra`} />
              <span className="w-24 text-right"><b className="text-lg">+{t}</b> <span className="text-xs text-muted">sa</span></span>
            </label>
          </div>
          <p role="status" className={`mt-3 rounded-xl px-4 py-3 text-sm font-medium ${over ? 'bg-[#FDECEC] text-[#C62828]' : 'bg-[#E7F6EC] text-[#15803D]'}`}>
            {over
              ? `Bu debide yaklaşık ${Math.round(exceed!)} saat sonra bor sulama sınırını aşıyor. Önerilen azami debi: ${rec} m³/sa.`
              : 'Bu debide bor 48 saat boyunca sulama sınırının altında kalıyor.'}
          </p>
        </section>

        <div className="grid gap-5 lg:grid-cols-2">
          <section className="card p-5" aria-labelledby="tw-sec">
            <h2 id="tw-sec" className="text-lg font-bold">Kuyu kesiti · +{t} sa</h2>
            <div className="mt-3"><WellCrossSection q={q} t={t} event={event} /></div>
          </section>
          <section className="card p-5" aria-labelledby="tw-fc">
            <h2 id="tw-fc" className="text-lg font-bold">Tahmini bor · önümüzdeki 48 saat</h2>
            <div className="mt-3"><ForecastChart q={q} t={t} event={event} /></div>
            <p className="mt-3 text-xs leading-relaxed text-muted">
              Kesit ve grafik aynı modelden hesaplanıyor. Debi ile jeotermal karışım arasındaki ilişki, pilot verisi gelene kadar literatüre dayalı varsayılan bir fonksiyondur.
            </p>
          </section>
        </div>

        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <section className="card p-5" aria-labelledby="tw-rec">
            <h2 id="tw-rec" className="text-lg font-bold">Önerilen azami debi</h2>
            <div className="mt-3 text-4xl font-bold">{rec} <span className="text-base font-medium text-muted">m³/sa</span></div>
            <p className="mt-2 text-sm text-muted">Bu debinin altında 48 saat boyunca bor sulama sınırının altında kalır.</p>
            <button type="button" className="btn btn-dark mt-4 w-full" onClick={() => setQ(rec)} disabled={q === rec}>
              Debiyi {rec} m³/sa olarak ayarla
            </button>
          </section>
          <section className="card p-5" aria-labelledby="tw-ev">
            <h2 id="tw-ev" className="text-lg font-bold">Olay ekle <span className="text-xs font-normal text-muted">(demo)</span></h2>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {events.map((e) => (
                <button key={e} type="button" aria-pressed={event === e}
                  className={`btn ${event === e ? '!border-ink !bg-ink !text-white' : ''}`}
                  onClick={() => setEvent(event === e ? 'none' : e)}>
                  {EVENT_LABELS[e]}
                </button>
              ))}
            </div>
            <div className="mt-3 rounded-xl bg-bg p-3 text-sm" aria-live="polite">
              <div className="font-semibold">Sistemin yorumu</div>
              <p className="mt-1">{EVENT_INTERPRETATIONS[event]}</p>
            </div>
            <p className="sr-only">{trFmt(q, 0)}</p>
          </section>
        </div>
      </div>
    </>
  );
}
