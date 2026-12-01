import { Link, useParams } from 'react-router-dom';
import { Calendar, Droplet, FlaskConical, Layers, MoveRight, Thermometer, Activity, ArrowUpRight } from 'lucide-react';
import Header from '../components/Header';
import KpiCard from '../components/KpiCard';
import AlertCard from '../components/AlertCard';
import WellChart from '../components/charts/WellChart';
import { ALERTS, LAB_SAMPLES, STATUS_LABEL, STATUS_STYLE, WELLS } from '../lib/mockData';
import { trFmt } from '../lib/twin';

export default function WellDetail() {
  const { id } = useParams();
  const well = WELLS.find((w) => String(w.id) === id);
  if (!well) {
    return (
      <div className="p-7"><div className="card p-6">Kuyu bulunamadı. <Link className="text-brand underline" to="/kuyular">Kuyulara dön</Link></div></div>
    );
  }
  const alert = ALERTS.find((a) => a.wellId === well.id && a.severity === 'YÜKSEK');
  const maint = well.boron === null;
  const labs = LAB_SAMPLES[well.id] ?? [];
  const sensors = [
    { name: 'İletkenlik sensörü', ok: true }, { name: 'Sıcaklık sensörü', ok: true }, { name: 'Debimetre', ok: true },
  ];

  return (
    <>
      <Header
        title={<><Link to="/" className="text-sm font-normal text-muted hover:underline">Genel bakış /</Link> {well.name} <span className={`chip ${STATUS_STYLE[well.status]}`}>{STATUS_LABEL[well.status]}</span></>}
        subtitle={<><span>Sanal bor sensörü · son 72 saat</span><span className="chip bg-[#FFF1DF] text-[#9A5B00]">Örnek veri</span></>}
        actions={<>
          <button type="button" className="btn"><Calendar size={16} aria-hidden="true" />Son 72 saat</button>
          <Link to="/ikiz" className="btn"><Layers size={16} aria-hidden="true" />İkizde dene</Link>
          <Link to="/laboratuvar" className="btn btn-red"><FlaskConical size={16} aria-hidden="true" />Numune iste</Link>
        </>}
      />
      <div className="space-y-5 p-4 sm:p-7">
        {maint ? (
          <div className="card p-6">Bu kuyu planlı bakımda; ölçüm verisi yok.</div>
        ) : (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <KpiCard icon={Droplet} tone="red" value={trFmt(well.boron!)} unit="mg/l" label="Tahmini bor" delta={well.id === 3 ? '+0,85' : '+0,02'} up />
              <KpiCard icon={Activity} tone="blue" value={well.conductivity!.toLocaleString('tr-TR')} unit="µS/cm" label="İletkenlik" delta={well.id === 3 ? '+%14' : '+%1'} up />
              <KpiCard icon={Thermometer} tone="orange" value={trFmt(well.temperature!, 1)} unit="°C" label="Sıcaklık" delta={well.id === 3 ? '+1,9 °C' : '+0,1 °C'} up />
              <KpiCard icon={MoveRight} tone="green" value={String(well.flow)} unit="m³/sa" label="Debi" delta="0" flat />
            </div>

            <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
              <section className="card p-5" aria-labelledby="wd-chart">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 id="wd-chart" className="text-lg font-bold">Tahmini bor</h2>
                    <p className="text-xs text-muted">mg/l · güven aralığıyla · üzerine gelin</p>
                  </div>
                  <ul className="flex flex-wrap gap-4 text-xs text-muted">
                    <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand" />Model</li>
                    <li className="flex items-center gap-1.5"><span className="h-2 w-4 rounded bg-brand/20" />Güven aralığı</li>
                    <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-warn" />Laboratuvar</li>
                  </ul>
                </div>
                <div className="mt-3"><WellChart wellId={well.id} /></div>
              </section>
              {alert ? <AlertCard alert={alert} /> : (
                <section className="card p-5"><h2 className="font-bold">Açık uyarı yok</h2><p className="mt-2 text-sm text-muted">Bu kuyu için işlem gerektiren bir uyarı bulunmuyor.</p></section>
              )}
            </div>

            <div className="grid gap-5 lg:grid-cols-3">
              <section className="card p-5">
                <h2 className="text-lg font-bold">Sistemin yorumu</h2>
                <dl className="mt-3 grid grid-cols-[80px_1fr] gap-x-3 gap-y-3 text-sm">
                  <dt className="text-muted">Kaynak</dt><dd className="font-semibold">{well.id === 3 ? 'Jeotermal karışım' : 'Doğal dalgalanma'}</dd>
                  <dt className="text-muted">Gerekçe</dt><dd>{well.id === 3 ? 'İletkenlik ve sıcaklık birlikte yükseliyor; tuzlanmada sıcaklık değişmez.' : 'İletkenlik ve sıcaklık beklenen aralıkta.'}</dd>
                  <dt className="text-muted">Karışım</dt><dd className="font-semibold">%{trFmt(well.mixing!, 1)}</dd>
                  {well.id === 3 && <><dt className="text-muted">Başlangıç</dt><dd>Bugün 08:30 civarı</dd></>}
                </dl>
              </section>
              <section className="card p-5">
                <h2 className="text-lg font-bold">Laboratuvar karşılaştırması</h2>
                {labs.length ? (
                  <table className="mt-3 w-full text-sm">
                    <thead><tr className="border-b border-line text-left text-muted"><th className="py-2 font-medium">Tarih</th><th className="font-medium">Lab</th><th className="font-medium">Model</th><th className="font-medium">Fark</th></tr></thead>
                    <tbody>
                      {labs.map((l) => {
                        const diff = l.model - l.lab;
                        return (
                          <tr key={l.date} className="border-b border-line last:border-0">
                            <td className="py-3">{l.date}</td><td>{trFmt(l.lab)}</td><td>{trFmt(l.model)}</td>
                            <td className={diff >= 0 ? 'text-[#15803D]' : 'text-[#C62828]'}>{diff >= 0 ? '+' : '−'}{trFmt(Math.abs(diff))}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                ) : <p className="mt-3 text-sm text-muted">Bu kuyu için henüz laboratuvar numunesi yok.</p>}
                <p className="mt-3 text-xs text-muted">Her yeni numuneyle model bu kuyuya göre yeniden ayarlanır.</p>
              </section>
              <section className="card p-5">
                <h2 className="text-lg font-bold">Sensör sağlığı</h2>
                <ul className="mt-3 space-y-3 text-sm">
                  {sensors.map((s) => (
                    <li key={s.name} className="flex items-center justify-between"><span>{s.name}</span><span className="flex items-center gap-1.5 font-medium text-[#15803D]"><span className="h-2 w-2 rounded-full bg-[#16A34A]" />Tutarlı</span></li>
                  ))}
                  <li className="flex items-center justify-between"><span>Son kalibrasyon</span><span className="text-muted">12 gün önce</span></li>
                </ul>
              </section>
            </div>
          </>
        )}
        <p className="flex items-center gap-1 text-xs text-muted"><ArrowUpRight size={12} aria-hidden="true" />Gösterilen tüm değerler örnek (sentetik) veridir.</p>
      </div>
    </>
  );
}
