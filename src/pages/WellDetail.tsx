import { Link, useParams } from 'react-router-dom';
import { Calendar, Droplet, Layers, MoveRight, Thermometer, Activity, ArrowUpRight, Waves } from 'lucide-react';
import Header from '../components/Header';
import KpiCard from '../components/KpiCard';
import RecommendationCard from '../components/RecommendationCard';
import { alertForWell, effStatus, useStore } from '../lib/store';
import WellChart from '../components/charts/WellChart';
import { STATUS_LABEL, STATUS_STYLE } from '../lib/mockData';
import VirtualTag from '../components/VirtualTag';
import PumpBar from '../components/PumpBar';
import { SOURCE_LABEL } from '../config/constants';
import { trFmt } from '../lib/twin';
import InfoTip, { TIPS } from '../components/InfoTip';

export default function WellDetail() {
  const { id } = useParams();
  const { state } = useStore();
  const well = state.wells.find((w) => String(w.id) === id);
  if (!well) {
    return (
      <div className="p-7"><div className="card p-6">Kuyu bulunamadı. <Link className="text-brand underline" to="/kuyular">Kuyulara dön</Link></div></div>
    );
  }
  const wa = alertForWell(state, well.id);
  const sensorFault = well.sensorFault || state.alerts.some((a) => a.wellId === well.id && a.source === 'sensor_fault' && effStatus(a, Date.now()) === 'acik');
  const base = state.baseWells.find((w) => w.id === well.id)!;
  const dlt = (v: number, b: number, d: number, unit = '') => {
    const x = v - b;
    return Math.abs(x) < Math.pow(10, -d) / 2 ? '0' : `${x > 0 ? '+' : '−'}${trFmt(Math.abs(x), d)}${unit}`;
  };
  const moved = (v: number, b: number, d: number) => Math.abs(v - b) >= Math.pow(10, -d) / 2;
  const reasons: Record<string, string> = {
    geothermal: 'İletkenlik ve sıcaklık birlikte yükseliyor; tuzlanmada sıcaklık değişmez.',
    salinity: 'İletkenlik yükseliyor, sıcaklık sabit; bu bor alarmı değil.',
    sensor_fault: 'Tek sensör sıçradı, diğerleri desteklemiyor.',
    natural: 'İletkenlik ve sıcaklık beklenen aralıkta.',
  };
  const maint = well.boron === null;
  const labs = state.labResults.filter((r) => r.wellId === well.id).sort((a, b) => b.atMs - a.atMs);
  const sensors = [
    { name: 'İletkenlik sensörü', ok: !sensorFault }, { name: 'Sıcaklık sensörü', ok: true }, { name: 'Debimetre', ok: true }, { name: 'Su seviyesi sensörü', ok: true },
  ];

  return (
    <>
      <Header
        title={<><Link to="/" className="text-sm font-normal text-muted hover:underline">Genel bakış /</Link> {well.name} <span className={`chip ${STATUS_STYLE[well.status]}`}>{STATUS_LABEL[well.status]}</span></>}
        subtitle={<><span>Bu kuyunun sensör değerlerini, bor tahminini ve varsa bekleyen öneriyi görür, karar verebilirsiniz.</span><span className="chip bg-[#FFF1DF] text-[#9A5B00]">Örnek veri</span></>}
        actions={<>
          <button type="button" className="btn"><Calendar size={16} aria-hidden="true" />Son 72 saat</button>
          <Link to="/ikiz" className="btn"><Layers size={16} aria-hidden="true" />İkizde dene</Link>
        </>}
      />
      <div className="space-y-5 p-4 sm:p-7">
        {maint ? (
          <div className="card p-6">Bu kuyu planlı bakımda; ölçüm verisi yok.</div>
        ) : (
          <>
            {well.source === 'salinity' && (
              <p role="status" className="rounded-2xl border border-[#F5DDB8] bg-[#FFF1DF] px-4 py-3 text-sm font-semibold text-[#9A5B00]">Tuzlanma şüphesi — bor alarmı değil, numune önerilir</p>
            )}
            <div className="grid gap-4 sm:grid-cols-2 min-[1200px]:grid-cols-5">
              <KpiCard icon={Droplet} tone="red" value={trFmt(well.boron!)} unit="mg/l" label={<>Tahmini bor (mg/l)<VirtualTag /></>} delta={dlt(well.boron!, base.boron!, 2)} up={well.boron! > base.boron!} flat={!moved(well.boron!, base.boron!, 2)} />
              <KpiCard icon={Activity} tone="blue" value={Math.round(well.conductivity!).toLocaleString('tr-TR')} unit="µS/cm" label="İletkenlik" delta={dlt(well.conductivity!, base.conductivity!, 0)} up={well.conductivity! > base.conductivity!} flat={!moved(well.conductivity!, base.conductivity!, 0)} />
              <KpiCard icon={Thermometer} tone="orange" value={trFmt(well.temperature!, 1)} unit="°C" label="Sıcaklık" delta={dlt(well.temperature!, base.temperature!, 1, ' °C')} up={well.temperature! > base.temperature!} flat={!moved(well.temperature!, base.temperature!, 1)} />
              <KpiCard icon={MoveRight} tone="green" value={String(Math.round(well.flow ?? 0))} unit="m³/sa" label="Debi" delta={dlt(well.flow ?? 0, base.flow ?? 0, 0)} up={(well.flow ?? 0) > (base.flow ?? 0)} flat={!moved(well.flow ?? 0, base.flow ?? 0, 0)} />
              <KpiCard icon={Waves} tone="blue" value={trFmt(well.level ?? 0, 1)} unit="m" label="Su seviyesi" delta={dlt(well.level ?? 0, base.level ?? 0, 1, ' m')} up={false} flat={!moved(well.level ?? 0, base.level ?? 0, 1)} />
            </div>

            <div className="grid items-start gap-5 xl:grid-cols-[1fr_340px]">
              <section className="card p-5" aria-labelledby="wd-chart">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 id="wd-chart" className="text-lg font-bold">Tahmini bor<VirtualTag /></h2>
                    <p className="text-xs text-muted">mg/l · güven aralığıyla · üzerine gelin</p>
                  </div>
                  <ul className="flex flex-wrap gap-4 text-xs text-muted">
                    <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />Model</li>
                    <li className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-brand/20" />Aralık<InfoTip text={TIPS.range} /></li>
                    <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" />Laboratuvar</li>
                  </ul>
                </div>
                <div className="mt-3"><WellChart wellId={well.id} /></div>
              </section>
              {wa ? (
                <div className="space-y-2">
                  <RecommendationCard key={wa.alert.id} alert={wa.alert} />
                  {wa.others > 0 && <Link to={`/uyarilar?tab=acik&kuyu=${well.id}`} className="block text-sm text-brand underline">Bu kuyu için {wa.others} uyarı daha var</Link>}
                </div>
              ) : (
                <section className="card p-5"><h2 className="font-bold">Açık uyarı yok</h2><p className="mt-2 text-sm text-muted">Bu kuyu için işlem gerektiren bir uyarı bulunmuyor.</p></section>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <section className="card p-5">
                <h2 className="text-lg font-bold">Sistemin yorumu</h2>
                <dl className="mt-3 grid grid-cols-[90px_1fr] gap-x-3 gap-y-3 text-sm">
                  <dt className="text-muted">Kaynak<InfoTip text={TIPS.source} /></dt><dd className="font-semibold">{SOURCE_LABEL[well.source]}</dd>
                  <dt className="text-muted">Gerekçe</dt><dd>{reasons[well.source]}</dd>
                  <dt className="text-muted">Karışım<InfoTip text={TIPS.mixing} /></dt><dd className="font-semibold">%{trFmt(well.mixing!, 1)}</dd>
                </dl>
              </section>
              <section className="card p-5">
                <h2 className="text-lg font-bold">Laboratuvar karşılaştırması</h2>
                {labs.length ? (
                  <table className="mt-3 w-full text-sm">
                    <thead><tr className="border-b border-line text-left text-muted"><th className="py-2 font-medium">Tarih</th><th className="font-medium">Lab</th><th className="font-medium">Model</th><th className="font-medium">Fark</th></tr></thead>
                    <tbody>
                      {labs.map((l) => {
                        const diff = l.model == null ? null : l.model - l.lab;
                        return (
                          <tr key={l.id} className="border-b border-line last:border-0">
                            <td className="py-3">{new Date(l.atMs).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' })}</td><td>{trFmt(l.lab)}</td><td>{l.model == null ? '—' : trFmt(l.model)}</td>
                            <td className={diff == null ? 'text-muted' : diff >= 0 ? 'text-[#15803D]' : 'text-[#C62828]'}>{diff == null ? 'ilk numune' : `${diff >= 0 ? '+' : '−'}${trFmt(Math.abs(diff))}`}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : <p className="mt-3 text-sm text-muted">Bu kuyu için henüz laboratuvar numunesi yok.</p>}
                <p className="mt-3 text-xs text-muted">Her numunede model o anki tahminini laboratuvar sonucuyla karşılaştırır; sonuç girilince bu kuyuya göre yeniden ayarlanır.</p>
              </section>
              <section className="card p-5">
                <h2 className="text-lg font-bold">Sensör sağlığı</h2>
                <ul className="mt-3 space-y-3 text-sm">
                  {sensors.map((s) => (
                    <li key={s.name} className="flex items-center justify-between"><span>{s.name}</span><span className={`flex items-center gap-1.5 font-medium ${s.ok ? 'text-[#15803D]' : 'text-[#C62828]'}`}><span className={`h-2 w-2 rounded-full ${s.ok ? 'bg-[#16A34A]' : 'bg-danger'}`} />{s.ok ? 'Tutarlı' : 'Tutarsız'}</span></li>
                  ))}
                  <li><PumpBar pct={well.pump} color={well.color} /></li>
                  <li className="flex items-center justify-between"><span>Pompa kontrolü</span><span className={`font-medium ${well.pumpConnected ? 'text-[#15803D]' : 'text-[#9A5B00]'}`}>{well.pumpConnected ? 'Akıllı kontrolör (Modbus)' : 'Elle (vana)'}</span></li>
                  <li className="text-sm"><span className="text-muted">Son kalibrasyon:</span> {well.calibration.date} · lab bor {trFmt(well.calibration.boronLab)} mg/l</li>
                </ul>
              </section>
            </div>
          </>
        )}
        <p className="flex items-center gap-1 text-xs text-muted"><ArrowUpRight size={12} aria-hidden="true" />Alaşehir {well.realId} ölçümlerinden uyarlanmıştır (Tonkul vd. 2021). Debi, seviye ve geçmiş eğilim örnek veridir.</p>
      </div>
    </>
  );
}
