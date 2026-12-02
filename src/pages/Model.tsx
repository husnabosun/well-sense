import { useState, type ReactNode } from 'react';
import { CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { ShieldCheck, Timer, Gauge, FlaskConical, ListChecks, type LucideIcon } from 'lucide-react';
import Header from '../components/Header';
import Modal from '../components/Modal';
import { useStore } from '../lib/store';
import { enoughData, fmtLead, impactOf, PERIODS, summarySentence, type Period } from '../lib/impact';
import { trFmt } from '../lib/twin';
import metrics from '../../data/metrics.json';

function Stat({ icon: Icon, label, value, sub, tone }: { icon: LucideIcon; label: string; value: ReactNode; sub?: ReactNode; tone: string }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-sm text-muted"><span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tone}`}><Icon size={16} aria-hidden="true" /></span>{label}</div>
      <div className="mt-2 text-[26px] font-bold leading-none">{value}</div>
      {sub && <div className="mt-1.5 text-xs text-muted">{sub}</div>}
    </div>
  );
}

export default function Model() {
  const { state } = useStore();
  const [period, setPeriod] = useState<Period>('all');
  const [about, setAbout] = useState(false);
  const now = state.now;
  const imp = impactOf(state, period, now);
  const cutoff = period === 'all' ? -Infinity : now - Number(period) * 86_400_000;
  const labs = state.labResults.filter((l) => l.model != null && l.atMs >= cutoff);
  const wellsWithLab = state.baseWells.filter((w) => labs.some((l) => l.wellId === w.id));
  const top = Math.ceil(Math.max(2, ...labs.flatMap((l) => [l.lab, l.model ?? 0])) * 2) / 2;
  const pct = (v: number | null, d = 0) => (v == null ? '—' : `%${trFmt(v, d)}`);

  return (
    <>
      <Header title="Etki özeti" subtitle="Sistemin işe yarayıp yaramadığını görebilirsiniz: önlenen aşımlar, uyarıların ne kadar erken geldiği ve tahminlerin laboratuvarla uyumu."
        actions={<button type="button" className="btn" onClick={() => setAbout(true)}>Yöntem hakkında</button>} />
      <div className="space-y-4 p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-[17px] font-semibold leading-snug" aria-live="polite">
            {enoughData(imp) ? summarySentence(imp, period) : 'Henüz yeterli kayıt yok — bir senaryo çalıştırın veya laboratuvar sonucu yükleyin.'}
          </p>
          <div role="group" aria-label="Dönem" className="flex rounded-xl bg-white p-1 shadow-card">
            {PERIODS.map((p) => (
              <button key={p.key} type="button" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)}
                className={`min-h-[40px] rounded-lg px-3 text-sm font-medium ${period === p.key ? 'bg-ink text-white' : 'hover:bg-gray-100'}`}>{p.label}</button>
            ))}
          </div>
        </div>

        {!enoughData(imp) && (
          <p className="rounded-2xl bg-white p-4 text-sm text-muted">Bu dönemde sayılacak uyarı, karar veya laboratuvar numunesi yok. Dijital ikiz sayfasından bir senaryo başlatıp öneriyi onaylayın ya da Laboratuvar sayfasından bir rapor yükleyin; rakamlar kendiliğinden dolar.</p>
        )}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="grid grid-cols-2 content-start gap-3">
            <Stat icon={ShieldCheck} tone="bg-[#E7F6EC] text-[#16A34A]" label="Önlenen aşım" value={imp.prevented}
              sub="Onaylanan eylemin şebeke borunu sınırın altında tuttuğu uyarılar" />
            <Stat icon={Timer} tone="bg-[#FFF1DF] text-[#F59E0B]" label="Ortalama erken uyarı" value={imp.leadH == null ? '—' : fmtLead(imp.leadH)}
              sub={imp.leadN ? `Eylem olmasaydı sınırın aşılacağı andan önce · ${imp.leadN} uyarı` : 'Bir senaryo uyarısı gelince hesaplanır'} />
            <Stat icon={Gauge} tone="bg-[#E8F0FE] text-[#2563EB]" label="Sınır üstü su gitmeyen süre" value={pct(imp.compliance, 1)}
              sub={`Şebeke bor < sınır (${trFmt(state.limit, 1)} mg/l) olduğu sürenin payı`} />
            <Stat icon={FlaskConical} tone="bg-[#E8F0FE] text-[#2563EB]" label="Tahmin–laboratuvar uyumu" value={imp.labMedian == null ? '—' : `%${trFmt(imp.labMedian, 0)} sapma`}
              sub={imp.labN ? `Medyan |tahmin − lab| / lab · ${imp.labN} numune` : 'Henüz karşılaştırılacak numune yok'} />
            <div className="card col-span-2 p-4">
              <div className="flex items-center gap-2 text-sm text-muted"><span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gray-100 text-gray-600"><ListChecks size={16} aria-hidden="true" /></span>Öneriler</div>
              <dl className="mt-2 grid grid-cols-3 gap-3 text-center">
                <div><dd className="text-[26px] font-bold leading-none">{imp.pending}</dd><dt className="mt-1 text-xs text-muted">Bekleyen</dt></div>
                <div><dd className="text-[26px] font-bold leading-none">{imp.applied}</dd><dt className="mt-1 text-xs text-muted">Uygulanan</dt></div>
                <div><dd className="text-[26px] font-bold leading-none">{imp.rejected}</dd><dt className="mt-1 text-xs text-muted">Reddedilen</dt></div>
              </dl>
            </div>
          </div>

          <section className="card p-5" aria-labelledby="m-sc">
            <h2 id="m-sc" className="text-lg font-bold">Tahminler laboratuvarla ne kadar tutuyor?</h2>
            <p className="text-xs text-muted">Her laboratuvar numunesi modelin o anki tahminiyle karşılaştırılır · kesikli çizgi: kusursuz tahmin · kırmızı çizgiler: 1 mg/l</p>
            {labs.length === 0 ? (
              <p className="mt-4 rounded-xl bg-bg p-4 text-sm text-muted">Bu dönemde karşılaştırılacak numune yok. Laboratuvar sayfasında bir sonuç girdiğinizde veya rapor yüklediğinizde, o andaki tahminle birlikte buraya bir nokta eklenir.</p>
            ) : (
              <div className="mt-2 h-[340px]">
                <ResponsiveContainer width="100%" height="100%">
                  <ScatterChart margin={{ top: 4, right: 16, bottom: 22, left: 0 }}>
                    <CartesianGrid stroke="#ECEEF1" />
                    <XAxis type="number" dataKey="lab" name="Laboratuvar" domain={[0, top]} tick={{ fontSize: 12 }} tickFormatter={(v: number) => trFmt(v, 1)} label={{ value: 'Laboratuvar (mg/l)', position: 'insideBottom', offset: -12, fontSize: 12 }} />
                    <YAxis type="number" dataKey="model" name="Tahmin" domain={[0, top]} tick={{ fontSize: 12 }} tickFormatter={(v: number) => trFmt(v, 1)} label={{ value: 'Tahmin (mg/l)', angle: -90, position: 'insideLeft', fontSize: 12 }} />
                    <Tooltip cursor={{ strokeDasharray: '3 3' }} formatter={(v: number) => `${trFmt(v)} mg/l`} />
                    <ReferenceLine segment={[{ x: 0, y: 0 }, { x: top, y: top }]} stroke="#9CA3AF" strokeDasharray="5 4" />
                    <ReferenceLine x={1} stroke="#E5484D" strokeDasharray="3 3" />
                    <ReferenceLine y={1} stroke="#E5484D" strokeDasharray="3 3" />
                    <Legend verticalAlign="top" height={28} />
                    {wellsWithLab.map((w) => <Scatter key={w.id} name={w.name} data={labs.filter((l) => l.wellId === w.id)} fill={w.color} isAnimationActive={false} />)}
                  </ScatterChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      </div>

      {about && (
        <Modal title="Yöntem hakkında" onClose={() => setAbout(false)}>
          <ol className="list-decimal space-y-2 pl-5 text-sm">
            <li>Bor, ABD’deki {metrics.n_train + metrics.n_test} ölçümle iletkenlik ve sıcaklıktan tahmin etmeyi öğrenen bir modelle başlar.</li>
            <li>Türkiye’de tek formül yetmedi; Ege jeotermal suyu çok daha fazla bor taşıyor.</li>
            <li>Bu yüzden her kuyu kendi son laboratuvar sonucuyla kalibre edilir: Bor = Bor_lab × (EC / EC_lab)^2,5.</li>
          </ol>
          <p className="mt-4 text-xs leading-relaxed text-muted"><b className="text-ink">Kaynaklar:</b> USGS Western USA wells &amp; hot springs 1930–2006 · Tonkul vd. 2021 (Alaşehir, Environmental Earth Sciences 80:261) · Özen &amp; Tarcan (Salihli).</p>
        </Modal>
      )}
    </>
  );
}
