import { Link } from 'react-router-dom';
import { wellPath } from '../lib/routes';
import { SUSPENDED_TEXT } from '../lib/labels';
import { STATUS_LABEL, type Well, type WellStatus } from '../lib/mockData';
import { ACTIONS } from '../lib/actions';
import { useStore, wellChip } from '../lib/store';
import { trFmt } from '../lib/twin';

const SCALE = 1.5; // bar scale = 1,5 × active limit, so the limit marker sits at 67 %

const STATUS_DOT: Record<WellStatus, string> = {
  guvenli: 'bg-[#16A34A]', izlenmeli: 'bg-[#F59E0B]', riskli: 'bg-[#E5484D]', bakimda: 'bg-gray-400', durduruldu: 'bg-gray-500',
};

export default function WellBar({ well }: { well: Well }) {
  const { state } = useStore();
  const chip = wellChip(state, well.id);
  const action = chip ? ACTIONS[chip.action] : null;
  const limit = state.limit;
  const MAX = limit * SCALE;
  const suspended = !!(well as { suspended?: boolean }).suspended;
  const bPct = well.boron == null || suspended ? 0 : Math.min(100, (well.boron / MAX) * 100);
  const mPct = well.mixing == null || suspended ? 0 : Math.min(100, (well.mixing / 5) * 100);
  return (
    <div className="grid grid-cols-[56px_1fr] items-center gap-x-4 gap-y-1 lg:grid-cols-[56px_1fr_440px]">
      <Link to={wellPath(well.id)} className="text-sm font-medium text-brand underline">{well.name}</Link>
      <div className="relative space-y-1" role="img"
        aria-label={suspended ? `${well.name}: ${SUSPENDED_TEXT}` : well.boron == null ? `${well.name} bakımda` : `${well.name}: tahmini bor ${trFmt(well.boron, 1)} mg/l, jeotermal karışım %${trFmt(well.mixing ?? 0, 1)}`}>
        <div className="h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-brand" style={{ width: `${bPct}%` }} /></div>
        <div className="h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-warn" style={{ width: `${mPct}%` }} /></div>
        <div className="absolute -top-1 bottom-[-4px] w-0.5 bg-danger" style={{ left: `${(limit / MAX) * 100}%` }} />
      </div>
      <div className="col-span-2 grid grid-cols-[72px_90px_1fr] items-center gap-3 text-sm lg:col-span-1">
        <span className="text-right font-semibold tabular-nums" title={suspended ? SUSPENDED_TEXT : undefined}>
          {suspended || well.boron == null ? '—' : `${trFmt(well.boron, 1)} mg/l`}
        </span>
        <span className="flex items-center gap-1.5">
          <span className={`h-2 w-2 shrink-0 rounded-full ${STATUS_DOT[well.status]}`} aria-hidden="true" />
          {STATUS_LABEL[well.status]}
        </span>
        {action ? (
          <span className={`flex items-center gap-1.5 text-xs font-medium ${action.text}`} title={chip!.applied ? 'Uygulandı' : 'Önerilen eylem'}>
            <action.icon size={14} className="shrink-0" aria-hidden="true" />
            {action.label}{chip!.applied && ' · uygulandı'}
          </span>
        ) : <span />}
      </div>
    </div>
  );
}
