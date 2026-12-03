import { useState } from 'react';
import { Link } from 'react-router-dom';
import ActionChip from '../ActionChip';
import ActionModal from '../ActionModal';
import InfoTip, { TIPS } from '../InfoTip';
import PumpBar from '../PumpBar';
import WellChart from '../charts/WellChart';
import { SOURCE_LABEL } from '../../config/constants';
import { SUSPENDED_TEXT } from '../../lib/labels';
import { alertForWell, effStatus, useStore } from '../../lib/store';
import { recommend } from '../../lib/recommend';
import { wellPath } from '../../lib/routes';
import { trFmt } from '../../lib/twin';

function Tile({ label, value, unit, sub }: { label: React.ReactNode; value: React.ReactNode; unit?: string; sub?: string }) {
  return (
    <div className="card px-3 py-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-1 text-2xl font-bold leading-tight">{value}{unit && <span className="ml-1 text-xs font-medium text-muted">{unit}</span>}</div>
      <div className="text-[11px] text-muted">{sub}</div>
    </div>
  );
}

/** "Özet": status tiles, chart and a short side panel; fits one laptop screen. */
export default function WellSummary({ wellId }: { wellId: number }) {
  const { state } = useStore();
  const [openId, setOpenId] = useState<string | null>(null);
  const well = state.wells.find((w) => w.id === wellId)!;
  const base = state.baseWells.find((w) => w.id === wellId)!;
  const wa = alertForWell(state, wellId);
  const pending = wa && effStatus(wa.alert, Date.now()) === 'acik' ? wa.alert : null;
  const reviewed = state.alerts.find((a) => a.id === openId);
  const delta = (v: number, b: number, d: number) => {
    const x = v - b;
    return Math.abs(x) < Math.pow(10, -d) / 2 ? 'değişmedi' : `${x > 0 ? '+' : '−'}${trFmt(Math.abs(x), d)}`;
  };

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 min-[1200px]:grid-cols-6">
        <Tile label={<>Bor tahmini<InfoTip text={TIPS.boron} /></>} value={well.suspended ? <span className="text-sm leading-tight text-[#9A5B00]">{SUSPENDED_TEXT}</span> : trFmt(well.boron!)}
          unit={well.suspended ? undefined : 'mg/l'} sub={well.suspended ? undefined : delta(well.boron!, base.boron!, 2)} />
        <Tile label="İletkenlik (EC)" value={Math.round(well.conductivity!).toLocaleString('tr-TR')} unit="µS/cm" sub={delta(well.conductivity!, base.conductivity!, 0)} />
        <Tile label="Sıcaklık" value={trFmt(well.temperature!, 1)} unit="°C" sub={delta(well.temperature!, base.temperature!, 1)} />
        <Tile label="Debi" value={Math.round(well.flow ?? 0)} unit="m³/sa" sub={delta(well.flow ?? 0, base.flow ?? 0, 0)} />
        <Tile label="Su seviyesi" value={trFmt(well.level ?? 0, 1)} unit="m" sub={delta(well.level ?? 0, base.level ?? 0, 1)} />
        <div className="card px-3 py-2.5">
          <div className="text-xs text-muted">Öneri</div>
          {pending ? (
            <>
              <div className="mt-1"><ActionChip action={recommend(pending, state.wells, state.ctx).primary.action} /></div>
              <button type="button" className="btn btn-dark mt-1.5 !min-h-[32px] w-full" onClick={() => setOpenId(pending.id)}>İncele</button>
            </>
          ) : (
            <>
              <div className="mt-1 text-sm font-semibold">Bekleyen eylem yok</div>
              {wa && <button type="button" className="mt-1 text-xs text-brand underline" onClick={() => setOpenId(wa.alert.id)}>Son kararı gör</button>}
            </>
          )}
        </div>
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1fr)_280px]">
        <section className="card p-4" aria-labelledby="wd-chart">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="wd-chart" className="text-base font-bold">Tahmini bor · son 72 saat<InfoTip text={TIPS.range} /></h2>
            {well.suspended && <span className="chip bg-[#FFF1DF] text-[#9A5B00]">{SUSPENDED_TEXT}</span>}
          </div>
          <div className="mt-2"><WellChart wellId={wellId} /></div>
        </section>
        <section className="card p-4 text-sm" aria-label="Sistemin yorumu">
          <h2 className="text-base font-bold">Sistemin yorumu</h2>
          <p className="mt-2"><span className="text-muted">Kaynak<InfoTip text={TIPS.source} />:</span> <b>{SOURCE_LABEL[well.source]}</b></p>
          {well.source === 'salinity' && <p className="mt-1 text-[#9A5B00]">Bor alarmı değil; numune önerilir.</p>}
          <p className="mt-1"><span className="text-muted">Jeotermal karışım<InfoTip text={TIPS.mixing} />:</span> <b>{well.suspended ? '—' : `%${trFmt(well.mixing!, 1)}`}</b></p>
          <p className="mt-1"><span className="text-muted">Sensörler:</span> <b className={well.sensorFault ? 'text-[#C62828]' : 'text-[#15803D]'}>{well.sensorFault ? 'İletkenlik tutarsız' : 'Tutarlı'}</b></p>
          <div className="mt-3"><PumpBar pct={well.pump} color={well.color} /></div>
          <p className="mt-2 text-xs text-muted">Pompa kontrolü: {well.pumpConnected ? 'akıllı kontrolör (Modbus)' : 'elle (vana)'}</p>
          <p className="mt-1 text-xs text-muted">Son kalibrasyon: {well.calibration.date} · lab bor {trFmt(well.calibration.boronLab)} mg/l</p>
          <Link to={wellPath(wellId, 'laboratuvar')} className="mt-2 inline-block text-xs text-brand underline">Laboratuvar sonuçları</Link>
          <p className="mt-2 text-[11px] text-muted">{well.realId ? `Alaşehir ${well.realId} ölçümlerinden uyarlanmıştır; debi, seviye ve eğilim örnek veridir.` : 'Sizin eklediğiniz kuyu; seviye ve geçmiş eğilim örnek veridir.'}</p>
        </section>
      </div>
      {reviewed && <ActionModal alert={reviewed} onClose={() => setOpenId(null)} />}
    </div>
  );
}
