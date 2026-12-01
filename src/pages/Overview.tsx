import { Link } from 'react-router-dom';
import { AlertTriangle, Bell, Calendar, CheckCircle2, Droplet, FlaskConical, Pause, RefreshCw, Thermometer, Activity } from 'lucide-react';
import Header from '../components/Header';
import KpiCard from '../components/KpiCard';
import WellBar from '../components/WellBar';
import OverviewChart from '../components/charts/OverviewChart';
import { ACTIVITY, ALERTS, SEVERITY_STYLE, TEAM, WELLS } from '../lib/mockData';

const actIcon = { alert: AlertTriangle, check: CheckCircle2, drop: Droplet, flask: FlaskConical, pause: Pause } as const;
const actTone = { red: 'bg-[#FDECEC] text-[#E5484D]', green: 'bg-[#E7F6EC] text-[#16A34A]', orange: 'bg-[#FFF1DF] text-[#F59E0B]', blue: 'bg-[#E8F0FE] text-[#2563EB]', gray: 'bg-gray-100 text-gray-500' } as const;
const teamTone = { blue: 'bg-[#E8F0FE] text-[#2563EB]', orange: 'bg-[#FFF1DF] text-[#9A5B00]' } as const;

export default function Overview() {
  return (
    <div className="xl:flex">
      <div className="min-w-0 flex-1">
        <Header
          title="İstasyon Genel Bakış"
          subtitle={<><span>Germencik Kuyu Pompa İstasyonu · anlık su kalitesi</span><span className="chip bg-[#FFF1DF] text-[#9A5B00]">Örnek veri</span></>}
          actions={<>
            <button type="button" className="btn"><Calendar size={16} aria-hidden="true" />Son 24 saat</button>
            <button type="button" className="btn"><RefreshCw size={16} aria-hidden="true" />Yenile</button>
            <button type="button" className="btn relative !px-3" aria-label="Bildirimler"><Bell size={18} aria-hidden="true" /><span className="absolute right-2 top-2 h-2 w-2 rounded-full bg-danger" /></button>
            <Link to="/laboratuvar" className="btn btn-red"><FlaskConical size={16} aria-hidden="true" />Numune iste</Link>
          </>}
        />
        <div className="space-y-5 p-4 sm:p-7">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <KpiCard icon={AlertTriangle} tone="red" value="1" label="Açık uyarı" delta="+1" up />
            <KpiCard icon={Droplet} tone="blue" value="0,62" unit="mg/l" label="Şebekeye giden bor" delta="+0,08" up />
            <KpiCard icon={Thermometer} tone="orange" value="%0,9" label="Ort. jeotermal karışım" delta="+%0,3" up />
            <KpiCard icon={CheckCircle2} tone="green" value="9 gün" label="Son lab · model uyumu" delta="±0,1" flat />
          </div>

          <section className="card p-5" aria-labelledby="ov-chart">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id="ov-chart" className="text-lg font-bold">Tahmini bor · kuyu bazında</h2>
                <p className="text-xs text-muted">mg/l · son 24 saat · üzerine gelin</p>
              </div>
              <ul className="flex gap-4 text-xs text-muted">
                {WELLS.slice(0, 3).map((w) => <li key={w.id} className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full" style={{ background: w.color }} />{w.name}</li>)}
              </ul>
            </div>
            <div className="mt-3"><OverviewChart /></div>
          </section>

          <section className="card p-5" aria-labelledby="ov-alerts">
            <div className="flex items-center gap-2">
              <h2 id="ov-alerts" className="text-lg font-bold">Açık uyarılar</h2>
              <span className="chip bg-[#FDECEC] text-[#C62828]">1 açık</span>
            </div>
            <ul className="mt-4 space-y-3">
              {ALERTS.map((a) => (
                <li key={a.id}>
                  <Link to={`/kuyular/${a.wellId}`} className="block rounded-2xl bg-bg p-4 hover:bg-gray-200/60">
                    <div className="flex items-center justify-between">
                      <span className={`chip ${SEVERITY_STYLE[a.severity]}`}>{a.severity}</span>
                      <span className="font-mono text-xs text-muted">{a.id}</span>
                    </div>
                    <div className="mt-2 text-[15px] font-medium">Kuyu {a.wellId} · {a.title}</div>
                    <div className="mt-2 flex justify-between text-xs text-muted"><span>{a.age}</span><span>{a.owner}</span></div>
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-5" aria-labelledby="ov-wells">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 id="ov-wells" className="text-lg font-bold">Kuyu durumu</h2>
                <p className="text-xs text-muted">Tahmini bor ve jeotermal karışım oranı</p>
              </div>
              <ul className="flex gap-4 text-xs text-muted">
                <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />Tahmini bor</li>
                <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" />Jeotermal karışım</li>
              </ul>
            </div>
            <div className="mt-4 space-y-4">{WELLS.map((w) => <WellBar key={w.id} well={w} />)}</div>
            <p className="mt-4 text-xs text-muted">Kırmızı çizgi: sulama sınırı (1 mg/l).</p>
          </section>
        </div>
      </div>

      <aside className="border-t border-line bg-white p-5 xl:w-[320px] xl:shrink-0 xl:border-l xl:border-t-0" aria-label="İstasyon durumu">
        <div className="flex items-center justify-between">
          <h2 className="font-bold">İstasyon durumu</h2>
          <span className="flex items-center gap-1.5 text-sm font-medium text-[#15803D]"><span className="h-2 w-2 rounded-full bg-[#16A34A]" />Çalışıyor</span>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-2xl bg-bg p-3"><div className="text-[10px] font-medium uppercase tracking-widest text-muted">Çalışan kuyu</div><div className="mt-1 text-2xl font-bold">3 / 4</div></div>
          <div className="rounded-2xl bg-bg p-3"><div className="text-[10px] font-medium uppercase tracking-widest text-muted">Şebeke debisi</div><div className="mt-1 text-2xl font-bold">125 <span className="text-xs font-medium">m³/sa</span></div></div>
        </div>
        <hr className="my-5 border-line" />
        <h3 className="flex items-center gap-2 font-semibold"><Activity size={16} aria-hidden="true" />Son etkinlikler</h3>
        <ul className="mt-3 space-y-3">
          {ACTIVITY.map((a) => {
            const Icon = actIcon[a.icon];
            return (
              <li key={a.title} className="flex items-center gap-3">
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
