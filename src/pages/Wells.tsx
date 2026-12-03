import { Link } from 'react-router-dom';
import Header from '../components/Header';
import AddWell from '../components/AddWell';
import ActionChip from '../components/ActionChip';
import Sparkline from '../components/Sparkline';
import PumpBar from '../components/PumpBar';
import VirtualTag from '../components/VirtualTag';
import { SOURCE_LABEL } from '../config/constants';
import { STATUS_LABEL, STATUS_STYLE } from '../lib/mockData';
import { liveSeries } from '../lib/sim';
import { useStore, wellChip } from '../lib/store';
import { runningCount } from '../lib/recommend';
import { fmtLimit, trFmt } from '../lib/twin';
import { SUSPENDED_TEXT } from '../lib/labels';
import { wellPath } from '../lib/routes';

const fmtDate = (ms: number) => new Date(ms).toLocaleDateString('tr-TR', { day: '2-digit', month: 'short' });

export default function Wells() {
  const { state } = useStore();
  const { wells } = state;
  const summary = [
    { label: 'Toplam kuyu', value: wells.length },
    { label: 'Çalışan', value: runningCount(wells) },
    { label: 'Durdurulan', value: wells.filter((w) => w.status === 'durduruldu').length },
    { label: 'Bakımda', value: wells.filter((w) => w.status === 'bakimda').length },
  ];
  return (
    <>
      <Header title="Kuyular" actions={<AddWell />} />
      <div className="space-y-5 p-4 sm:p-7">
        <ul className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Özet">
          {summary.map((s) => (
            <li key={s.label} className="card p-4">
              <div className="text-[28px] font-bold leading-none">{s.value}</div>
              <div className="mt-1.5 text-sm text-muted">{s.label}</div>
            </li>
          ))}
        </ul>

        <ul className="grid gap-4 md:grid-cols-2 min-[1200px]:grid-cols-4">
          {wells.map((w) => {
            const chip = wellChip(state, w.id);
            const noData = w.boron == null;
            const last = liveSeries(w.id, 24, state.events, state.now).slice(-1)[0];
            const half = last.hi - last.boron;
            const lab = state.labResults.filter((r) => r.wellId === w.id).sort((a, b) => b.atMs - a.atMs)[0];
            return (
              <li key={w.id} className="card flex flex-col p-5">
                <div className="flex items-center justify-between">
                  <div><b className="text-lg">{w.name}</b><div className="text-xs text-muted">{w.location}</div></div>
                  <span className={`chip ${STATUS_STYLE[w.status]}`}>{STATUS_LABEL[w.status]}</span>
                </div>
                {noData ? (
                  <p className="mt-4 text-sm text-muted">Planlı bakımda; ölçüm verisi yok.</p>
                ) : (
                  <>
                    {w.suspended ? <p className="mt-3 text-sm font-semibold text-[#9A5B00]">{SUSPENDED_TEXT}</p> : <>
                    <div className="mt-3 text-3xl font-bold">{trFmt(w.boron!)} <span className="text-sm font-medium text-muted">mg/l</span></div>
                    <div className="text-xs text-muted">Tahmini bor<VirtualTag /> · aralık {trFmt(Math.max(0, w.boron! - half))}–{trFmt(w.boron! + half)}</div>
                    </>}
                    <dl className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <div><dt className="text-xs text-muted">Jeotermal karışım</dt><dd className="font-semibold">{w.suspended ? '—' : `%${trFmt(w.mixing ?? 0, 1)}`}</dd></div>
                      <div><dt className="text-xs text-muted">Debi</dt><dd className="font-semibold">{Math.round(w.flow ?? 0)} m³/sa</dd></div>
                      <div><dt className="text-xs text-muted">Kaynak</dt><dd className="font-semibold">{SOURCE_LABEL[w.source]}</dd></div>
                      <div><dt className="text-xs text-muted">Su seviyesi</dt><dd className="font-semibold">{trFmt(w.level ?? 0, 1)} m</dd></div>
                    </dl>
                    {w.source === 'salinity' && (
                      <p role="status" className="mt-3 rounded-xl bg-[#FFF1DF] px-3 py-2 text-xs font-medium text-[#9A5B00]">Tuzlanma şüphesi — bor alarmı değil, numune önerilir</p>
                    )}
                    <div className="mt-3"><PumpBar pct={w.pump} color={w.color} /></div>
                    {!w.suspended && <div className="mt-3"><Sparkline wellId={w.id} color={w.color} /></div>}
                    <p className="text-[11px] text-muted">Son 24 saat · kırmızı çizgi: etkin sınır ({fmtLimit(state.limit)} mg/l)</p>
                  </>
                )}
                <div className="mt-3 min-h-[26px]">{chip && <ActionChip action={chip.action} applied={chip.applied} />}</div>
                <p className="mt-3 text-xs text-muted">Son numune: {lab ? `${fmtDate(lab.atMs)} · ${trFmt(lab.lab)} mg/l` : 'henüz yok'}</p>
                <p className="mt-1 text-[11px] text-muted">{w.realId ? `Alaşehir ${w.realId} ölçümlerinden uyarlanmıştır` : 'Sizin eklediğiniz kuyu'}</p>
                <div className="mt-auto grid grid-cols-2 gap-2 pt-4">
                  <Link to={wellPath(w.id)} className="btn btn-dark">Detay</Link>
                  <Link to={wellPath(w.id, 'dijital-ikiz')} className="btn">İkizde dene</Link>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </>
  );
}
