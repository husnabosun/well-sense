import { useState, type ReactNode } from 'react';
import { CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Scatter, ScatterChart, Tooltip, XAxis, YAxis } from 'recharts';
import { ShieldCheck, Timer, Gauge, FlaskConical, ListChecks, type LucideIcon } from 'lucide-react';
import Header from '../components/Header';
import Modal from '../components/Modal';
import { useStore } from '../lib/store';
import { fmtLead, impactOf, PERIODS, summarySentence, PAST_COMPLIANCE, type Impact, type Period } from '../lib/impact';
import { trFmt } from '../lib/twin';
import metrics from '../../data/metrics.json';

function Stat({ icon: Icon, label, value, tone, badge }: { icon: LucideIcon; label: string; value: ReactNode; tone: string; badge?: ReactNode }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2 text-sm text-muted"><span className={`flex h-8 w-8 items-center justify-center rounded-xl ${tone}`}><Icon size={16} aria-hidden="true" /></span>{label}</div>
      {badge && <div className="mt-2 flex">{badge}</div>}
      <div className="mt-2 text-[26px] font-bold leading-none">{value}</div>
    </div>
  );
}

// lab figures always cover every charted sample, whatever the period
const labStats = ({ labError, labWorst, labN }: Impact) => ({ labError, labWorst, labN });
const DEMO = <span className="chip ml-auto shrink-0 bg-[#FFF1DF] text-[#9A5B00]">Demo senaryosu</span>;

export default function Model() {
  const { state } = useStore();
  const [period, setPeriod] = useState<Period>('all');
  const [about, setAbout] = useState(false);
  const now = state.now;
  const imp = { ...impactOf(state, period, now), compliance: PAST_COMPLIANCE[period], ...labStats(impactOf(state, 'all', now)) };
  const labs = state.labResults.filter((l) => l.model != null);
  const wellsWithLab = state.baseWells.filter((w) => labs.some((l) => l.wellId === w.id));
  const top = Math.ceil(Math.max(2, ...labs.flatMap((l) => [l.lab, l.model ?? 0])) * 2) / 2;
  const pct = (v: number | null, d = 0) => (v == null ? '—' : `%${trFmt(v, d)}`);

  return (
    <>
      <Header title="Etki özeti"
        actions={<button type="button" className="btn" onClick={() => setAbout(true)}>Yöntem hakkında</button>} />
      <div className="space-y-4 p-4 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="min-w-0 flex-1 text-[17px] font-semibold leading-snug" aria-live="polite">
            {summarySentence(imp, period)}
          </p>
          <div role="group" aria-label="Dönem" className="flex rounded-xl bg-white p-1 shadow-card">
            {PERIODS.map((p) => (
              <button key={p.key} type="button" aria-pressed={period === p.key} onClick={() => setPeriod(p.key)}
                className={`min-h-[40px] rounded-lg px-3 text-sm font-medium ${period === p.key ? 'bg-ink text-white' : 'hover:bg-gray-100'}`}>{p.label}</button>
            ))}
          </div>
        </div>


        <div className="grid gap-4 xl:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <div className="grid grid-cols-2 content-start gap-3">
            <Stat icon={ShieldCheck} tone="bg-[#E7F6EC] text-[#16A34A]" badge={DEMO} label="Önlenen aşım" value={imp.prevented} />
            <Stat icon={Timer} tone="bg-[#FFF1DF] text-[#F59E0B]" badge={DEMO} label="Ortalama erken uyarı" value={imp.leadH == null ? '—' : fmtLead(imp.leadH)} />
            <Stat icon={Gauge} tone="bg-[#E8F0FE] text-[#2563EB]" badge={DEMO} label="Sınır üstü su gitmeyen süre" value={pct(imp.compliance, 1)} />
            <Stat icon={FlaskConical} tone="bg-[#E8F0FE] text-[#2563EB]" label="Tahmin–laboratuvar uyumu" value={imp.labError == null ? '—' : `%${trFmt(imp.labError, 0)} ort. sapma`} />
            <div className="card col-span-2 bg-[#E7F6EC] p-4">
              <div className="text-sm font-semibold">Alaşehir ön testi (gerçek veri)</div>
              <p className="mt-1 text-lg font-bold leading-snug">5/5 aşım yakalandı · 9 temiz ölçümde 1 yanlış alarm</p>
            </div>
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
            <p className="text-xs text-muted">Gerçek laboratuvar numuneleri · kesikli çizgi: kusursuz tahmin</p>
            {labs.length === 0 ? (
              <p className="mt-4 rounded-xl bg-bg p-4 text-sm text-muted">Numune yok.</p>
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
