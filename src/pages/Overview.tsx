import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, Clock, Droplet, Eye, FlaskConical, GitMerge, Pause, Thermometer, Activity, Wrench, X, Zap } from 'lucide-react';
import Header from '../components/Header';
import KpiCard from '../components/KpiCard';
import WellBar from '../components/WellBar';
import OverviewChart from '../components/charts/OverviewChart';
import ActionBar from '../components/ActionBar';
import ActionChip from '../components/ActionChip';
import { SEVERITY_STYLE, TEAM } from '../lib/mockData';
import { BASELINE, network, openAlerts, useStore } from '../lib/store';
import VirtualTag from '../components/VirtualTag';
import { agoText, recommend } from '../lib/recommend';
import { fmtLimit, trFmt } from '../lib/twin';
import InfoTip, { TIPS } from '../components/InfoTip';
import HowItWorks from '../components/HowItWorks';

const actIcon = { alert: AlertTriangle, check: CheckCircle2, drop: Droplet, flask: FlaskConical, pause: Pause, merge: GitMerge, wrench: Wrench, eye: Eye, x: X, clock: Clock, zap: Zap } as const;
const actTone = { red: 'bg-[#FDECEC] text-[#E5484D]', green: 'bg-[#E7F6EC] text-[#16A34A]', orange: 'bg-[#FFF1DF] text-[#F59E0B]', blue: 'bg-[#E8F0FE] text-[#2563EB]', gray: 'bg-gray-100 text-gray-500' } as const;
const teamTone = { blue: 'bg-[#E8F0FE] text-[#2563EB]', orange: 'bg-[#FFF1DF] text-[#9A5B00]' } as const;

const sign = (v: number, d: number) => (v > 0 ? '+' : v < 0 ? '−' : '') + trFmt(Math.abs(v), d);

export default function Overview() {
  const { state } = useStore();
  const wells = state.wells;
  const net = network(wells);
  const open = openAlerts(state);
  const dOpen = open.length; // the demo starts with no open alerts
  const dB = (net.boron ?? 0) - (BASELINE.boron ?? 0);
  const dM = (net.mixing ?? 0) - (BASELINE.mixing ?? 0);
  return (
    <div className="xl:flex">
      <div className="min-w-0 flex-1">
        <Header
          title="İstasyon Genel Bakış"
          subtitle={<><span>Kuyuların anlık su kalitesini görür, bekleyen önerileri buradan açıp onaylayabilirsiniz.</span><span className="chip bg-[#FFF1DF] text-[#9A5B00]">Örnek veri</span></>}
        />
        <ActionBar />
        <HowItWorks />
        <div className="space-y-4 p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-3 min-[1100px]:grid-cols-4">
            <KpiCard icon={AlertTriangle} tone="red" value={String(open.length)} label="Açık uyarı" delta={dOpen === 0 ? '0' : (dOpen > 0 ? '+' : '−') + Math.abs(dOpen)} up={dOpen > 0} flat={dOpen === 0} />
            <KpiCard icon={Droplet} tone="blue" value={net.boron == null ? '—' : trFmt(net.boron)} unit="mg/l" label={<>Şebekeye giden tahmini bor<VirtualTag /></>} delta={Math.abs(dB) < 0.005 ? '0' : sign(dB, 2)} up={dB > 0} flat={Math.abs(dB) < 0.005} />
            <KpiCard icon={Thermometer} tone="orange" value={`%${trFmt(net.mixing ?? 0, 1)}`} label={<>Ort. jeotermal karışım<InfoTip text={TIPS.mixing} /></>} delta={Math.abs(dM) < 0.05 ? '0' : `${sign(dM, 1)}`} up={dM > 0} flat={Math.abs(dM) < 0.05} />
            <KpiCard icon={CheckCircle2} tone="green" value="9 gün" label="Son lab · model uyumu" delta="±0,1" flat />
          </div>

          <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
          <section className="card p-5" aria-labelledby="ov-chart">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id="ov-chart" className="text-lg font-bold">Tahmini bor · kuyu bazında<VirtualTag /></h2>
                <p className="text-xs text-muted">mg/l · son 24 saat · üzerine gelin</p>
              </div>
              <ul className="flex gap-4 text-xs text-muted">
                {wells.slice(0, 3).map((w) => <li key={w.id} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: w.color }} />{w.name}</li>)}
              </ul>
            </div>
            <div className="mt-3"><OverviewChart /></div>
          </section>

          <section className="card p-5" aria-labelledby="ov-alerts">
            <div className="flex items-center gap-2">
              <h2 id="ov-alerts" className="text-lg font-bold">Açık uyarılar</h2>
              <span className="chip bg-[#FDECEC] text-[#C62828]">{open.length} açık</span>
            </div>
            <ul className="mt-4 space-y-3">
              {open.length === 0 && <li className="rounded-2xl bg-bg p-4 text-sm text-muted">Şu an açık uyarı yok. Sensör değerleri bir kuyuda bor riskine işaret ettiğinde uyarı ve öneri burada görünür. Denemek için Dijital ikiz sayfasından bir senaryo başlatın.</li>}
              {open.map((a) => (
                <li key={a.id}>
                  <Link to={`/uyarilar?tab=acik&alert=${a.id}`} className="block rounded-2xl bg-bg p-4 hover:bg-gray-200/60">
                    <div className="flex items-center justify-between">
                      <span className={`chip ${SEVERITY_STYLE[a.severity]}`}>{a.severity}</span>
                      <span className="font-mono text-xs text-muted">{a.id}</span>
                    </div>
                    <div className="mt-2 text-[15px] font-medium">{wells.find((w) => w.id === a.wellId)?.name} · {a.title}</div>
                    <div className="mt-2"><ActionChip action={recommend(a, wells, state.ctx).primary.action} /></div>
                    <div className="mt-2 flex justify-between text-xs text-muted"><span>{agoText(a.startedHoursAgo)}</span><span>{a.owner}</span></div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          </div>

          <section className="card p-5" aria-labelledby="ov-wells">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id="ov-wells" className="text-lg font-bold">Kuyu durumu</h2>
                <p className="text-xs text-muted">Tahmini bor ve jeotermal karışım oranı</p>
              </div>
              <ul className="flex gap-4 text-xs text-muted">
                <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />Tahmini bor</li>
                <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" />Jeotermal karışım<InfoTip text={TIPS.mixing} /></li>
              </ul>
            </div>
            <div className="mt-4 space-y-4">{wells.map((w) => <WellBar key={w.id} well={w} />)}</div>
            <p className="mt-4 text-xs text-muted">Kırmızı çizgi: etkin sınır ({fmtLimit(state.limit)} mg/l · {state.modeText}).</p>
          </section>
        </div>
      </div>

      <aside className="border-t border-line bg-white p-5 xl:w-[320px] xl:shrink-0 xl:border-l xl:border-t-0" aria-label="İstasyon durumu">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">İstasyon durumu</h2>
          <span className="flex items-center gap-1.5 text-sm font-medium text-[#15803D]"><span className="h-2 w-2 rounded-full bg-[#16A34A]" />Çalışıyor</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-bg p-3"><div className="text-[10px] font-medium uppercase tracking-widest text-muted">Çalışan kuyu</div><div className="mt-1 text-2xl font-bold">{net.running} / {wells.length}</div></div>
          <div className="rounded-2xl bg-bg p-3"><div className="text-[10px] font-medium uppercase tracking-widest text-muted">Şebeke debisi</div><div className="mt-1 text-2xl font-bold">{Math.round(net.flow)} <span className="text-xs font-medium">m³/sa</span></div></div>
        </div>
        <hr className="my-5 border-line" />
        <h3 className="flex items-center gap-2 font-semibold"><Activity size={16} aria-hidden="true" />Son etkinlikler</h3>
        <ul className="mt-3 space-y-3">
          {state.activity.length === 0 && <li className="text-sm text-muted">Henüz etkinlik yok; kararlar, numuneler ve iş emirleri burada listelenir.</li>}
          {state.activity.slice(0, 7).map((a) => {
            const Icon = actIcon[a.icon];
            return (
              <li key={a.id} className="flex items-center gap-3">
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${actTone[a.tone]}`}><Icon size={18} aria-hidden="true" /></span>
                <div><div className="text-sm font-medium">{a.title}</div><div className="text-xs text-muted">{a.when}</div></div>
              </li>
            );
          })}
        </ul>
        <hr className="my-5 border-line" />
        <h3 className="font-semibold">Vardiyadaki ekip</h3>
        <ul className="mt-3 space-y-3">
          {TEAM.map((p) => (
            <li key={p.initials} className="flex items-center gap-3">
              <span className={`flex h-10 w-10 items-center justify-center rounded-full text-sm font-bold ${teamTone[p.tone]}`}>{p.initials}</span>
              <div><div className="text-sm font-medium">{p.name}</div><div className="text-xs text-muted">{p.role}</div></div>
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
