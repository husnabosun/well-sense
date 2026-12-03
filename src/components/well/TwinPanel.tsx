import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowLeft, FlaskConical, RotateCcw } from 'lucide-react';
import WellCrossSection from '../WellCrossSection';
import ForecastChart from '../charts/ForecastChart';
import VirtualTag from '../VirtualTag';
import { useStore } from '../../lib/store';
import { recommend } from '../../lib/recommend';
import { wellPath } from '../../lib/routes';
import { Q_MAX, Q_MIN, fmtLimit, trFmt, type TwinEvent } from '../../lib/twin';
import { crossing, outcome, wellBoron, type TwinAction } from '../../lib/whatIf';

const OVERPUMP_Q = 65;
type Scenario = 'yok' | 'sizinti' | 'ani' | 'cekim' | 'tuz' | 'sensor';
const SCENARIOS: { key: Scenario; label: string; event: TwinEvent; text: string }[] = [
  { key: 'yok', label: 'Mevcut durum', event: 'none', text: 'Kuyunun şu anki durumu.' },
  { key: 'sizinti', label: 'Jeotermal sızıntı', event: 'slow', text: 'Borlu sıcak su kuyuya yavaşça karışır.' },
  { key: 'ani', label: 'Ani karışım', event: 'spike', text: '6. saatte borlu su birden karışır.' },
  { key: 'cekim', label: 'Aşırı çekim', event: 'none', text: 'Pompa fazla çeker, alttaki borlu su yükselir.' },
  { key: 'tuz', label: 'Tuzlanma', event: 'salt', text: 'İletkenlik artar ama bor değişmez.' },
  { key: 'sensor', label: 'Sensör arızası', event: 'fault', text: 'Sensör hatalı okur ama su değişmez.' },
];
const ACTIONS: { key: TwinAction; label: string }[] = [
  { key: 'devam', label: 'Devam et' }, { key: 'azalt', label: 'Debiyi düşür' }, { key: 'karistir', label: 'Temiz suyla karıştır' }, { key: 'durdur', label: 'Kuyuyu durdur' },
];

const choice = (on: boolean) => `min-h-[40px] rounded-xl border px-2 text-sm font-semibold ${on ? 'border-ink bg-ink text-white' : 'border-line bg-white hover:bg-gray-50'}`;

/** Simulation only: nothing here changes the store, raises alerts or commands pumps. */
export default function TwinPanel({ wellId }: { wellId: number }) {
  const { state } = useStore();
  const limit = state.limit;
  const well = state.wells.find((w) => w.id === wellId);
  const [params] = useSearchParams();
  const alert = state.alerts.find((a) => a.id === params.get('alert') && a.wellId === wellId);
  const suggested = alert ? recommend(alert, state.wells, state.ctx).primary.action : null;
  const preset: TwinAction = suggested === 'durdur' || suggested === 'karistir' ? suggested : 'devam';
  const nowQ = Math.round(well?.flow || 40); // a stopped well is simulated as if it were pumping 40 m³/h

  const [scenario, setScenario] = useState<Scenario>('yok');
  const [action, setAction] = useState<TwinAction>(preset);
  const [q, setQ] = useState(nowQ);
  const [t, setT] = useState(24);

  if (!well || well.boron == null) return <p className="card m-6 p-5 text-sm text-muted">Bu kuyuda ölçüm verisi yok.</p>;

  const base = { boron: well.boron, flow: nowQ };
  const sc = SCENARIOS.find((s) => s.key === scenario)!;
  const keep = outcome('devam', base, q, sc.event, limit);
  const done = outcome(action, base, q, sc.event, limit);
  const value = done.boron(t);
  const shownQ = action === 'azalt' ? done.pumpQ : q;
  const over = value >= limit;
  const cross = crossing(done.boron, limit);
  const when = cross == null ? '' : done.boron(0) >= limit ? ` ~${Math.round(cross)} saatte sınırın altına iniyor.` : ` ~${Math.round(cross)}. saatte sınır aşılıyor.`;
  const water = action === 'durdur' ? `Bu kuyudan su verilmez (−${q} m³/sa).`
    : action === 'karistir' ? `Kuyudan ${done.pumpQ} + temiz sudan ${done.cleanQ} m³/sa; toplam su aynı kalır.`
      : action === 'azalt' ? (done.pumpQ < q ? `Debi ${q} → ${done.pumpQ} m³/sa.` : 'Debiyi düşürmeye gerek yok.')
        : `Debi ${q} m³/sa.`;

  const pick = (s: Scenario) => { setScenario(s); setQ(s === 'cekim' ? Math.max(OVERPUMP_Q, nowQ) : nowQ); setT(s === 'sizinti' ? 48 : s === 'ani' ? 6 : s === 'cekim' ? 48 : 24); };
  const reset = () => { pick('yok'); setAction(preset); };

  return (
    <div className="space-y-4 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#E8F0FE] px-4 py-2.5 text-sm text-[#1D4ED8]">
        <span className="flex items-center gap-2 font-semibold"><FlaskConical size={16} aria-hidden="true" />Simülasyon · gerçek kuyu etkilenmez</span>
        {alert && <Link to={`${wellPath(wellId, 'uyarilar')}?alert=${alert.id}`} className="btn btn-dark"><ArrowLeft size={15} aria-hidden="true" />Karara dön</Link>}
      </div>

      <div className="grid gap-5 lg:grid-cols-[300px_minmax(0,1fr)] lg:items-start">
        <aside className="space-y-4 lg:sticky lg:top-4">
          <section className="card p-4" aria-labelledby="tw-if">
            <h2 id="tw-if" className="font-bold">1. Ne olursa?</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {SCENARIOS.map((s) => <button key={s.key} type="button" aria-pressed={scenario === s.key} onClick={() => pick(s.key)} className={choice(scenario === s.key)}>{s.label}</button>)}
            </div>
            <p className="mt-2 text-xs text-muted">{sc.text}</p>
          </section>

          <section className="card p-4" aria-labelledby="tw-do">
            <h2 id="tw-do" className="font-bold">2. Ne yaparsam?</h2>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {ACTIONS.map((a) => <button key={a.key} type="button" aria-pressed={action === a.key} onClick={() => setAction(a.key)} className={choice(action === a.key)}>{a.label}</button>)}
            </div>
          </section>

          <section className="card p-4" aria-label="Ayarlar">
            <label className="block text-sm font-medium">
              <span className="flex items-baseline justify-between">Kuyu debisi <span><b className="text-lg">{shownQ}</b> <span className="text-xs text-muted">m³/sa</span></span></span>
              <input type="range" min={Math.min(Q_MIN, nowQ)} max={Math.max(Q_MAX, nowQ)} step={1} value={shownQ} onChange={(e) => { setQ(+e.target.value); if (action === 'azalt') setAction('devam'); }} className="h-9 w-full" aria-valuetext={`${shownQ} metreküp/saat`} />
            </label>
            <label className="block text-sm font-medium">
              <span className="flex items-baseline justify-between">Zaman <span><b className="text-lg">+{t}</b> <span className="text-xs text-muted">sa</span></span></span>
              <input type="range" min={0} max={48} step={1} value={t} onChange={(e) => setT(+e.target.value)} className="h-9 w-full" aria-valuetext={`${t} saat sonra`} />
            </label>
            <button type="button" className="text-xs text-muted underline" onClick={reset}><RotateCcw size={12} className="mr-1 inline" aria-hidden="true" />Sıfırla</button>
          </section>
        </aside>

        <div className="min-w-0 space-y-4">
          <p role="status" data-testid="tw-result" className={`rounded-2xl px-4 py-3 text-sm font-medium ${over ? 'bg-[#FDECEC] text-[#C62828]' : 'bg-[#E7F6EC] text-[#15803D]'}`}>
            <b className="block text-base">+{t} saatte {action === 'karistir' ? 'karışımda' : action === 'durdur' ? 'kuyuda kalan suda' : 'bu kuyunun suyunda'} bor {trFmt(value)} mg/l · sınırın {over ? 'üstünde' : 'altında'} ({fmtLimit(limit)})</b>
            {scenario === 'tuz' || scenario === 'sensor' ? 'Bu olay boru değiştirmez. ' : ''}{water}{when}
            {action === 'durdur' && <span className="mt-1 block">Kuyu durduğunda bu sudan şebekeye su gitmez.</span>}
            <span className="mt-1 block text-xs font-normal">Yalnızca bu kuyu; şebeke geneli için öneri kartındaki “Ne olur?” bölümüne bakın.</span>
          </p>
          <section className="card p-5" aria-labelledby="tw-sec">
            <h2 id="tw-sec" className="text-xl font-bold">Kuyu kesiti · +{t} sa</h2>
            <div className="mx-auto mt-2 max-w-[520px]">
              <WellCrossSection q={done.pumpQ} t={t} event={sc.event} wellB={action === 'karistir' ? wellBoron(base, done.pumpQ, t, sc.event) : value} cleanQ={done.cleanQ} delivered={action === 'karistir' ? value : undefined} />
            </div>
          </section>
          <section className="card p-4" aria-labelledby="tw-fc">
            <h2 id="tw-fc" className="text-xl font-bold">Önümüzdeki 48 saatte bor<VirtualTag /></h2>
            <p className="text-xs text-muted">
              {action !== 'devam' && <><span className="font-semibold text-gray-500">┄ Hiçbir şey yapmazsam</span> · </>}
              <span className="font-semibold text-[#2563EB]">━ {action === 'devam' ? 'Devam edersem' : action === 'durdur' ? 'Durdurursam (kuyudaki su)' : 'Bunu yaparsam'}</span>
            </p>
            <div className="mt-2"><ForecastChart value={done.boron} compare={action === 'devam' ? undefined : keep.boron} t={t} limit={limit} limitLabel={state.modeText} /></div>
            <p className="mt-2 text-xs text-muted">Varsayımsal model</p>
          </section>
        </div>
      </div>
    </div>
  );
}
