import { STATUS_LABEL, STATUS_STYLE, type Well } from '../lib/mockData';
import ActionChip from './ActionChip';
import { useStore, wellChip } from '../lib/store';
import { trFmt } from '../lib/twin';

const SCALE = 1.5; // bar scale = 1,5 × active limit, so the limit marker sits at 67 %

export default function WellBar({ well }: { well: Well }) {
  const { state } = useStore();
  const chip = wellChip(state, well.id);
  const limit = state.limit;
  const MAX = limit * SCALE;
  const bPct = well.boron == null ? 0 : Math.min(100, (well.boron / MAX) * 100);
  const mPct = well.mixing == null ? 0 : Math.min(100, (well.mixing / 5) * 100);
  return (
    <div className="grid grid-cols-[56px_1fr] items-center gap-3 sm:grid-cols-[56px_1fr_230px]">
      <span className="text-sm font-medium">{well.name}</span>
      <div className="relative space-y-1" role="img"
        aria-label={well.boron == null ? `${well.name} bakımda` : `${well.name}: tahmini bor ${trFmt(well.boron, 1)} mg/l, jeotermal karışım %${trFmt(well.mixing ?? 0, 1)}`}>
        <div className="h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-brand" style={{ width: `${bPct}%` }} /></div>
        <div className="h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-warn" style={{ width: `${mPct}%` }} /></div>
        <div className="absolute -top-1 bottom-[-4px] w-0.5 bg-danger" style={{ left: `${(limit / MAX) * 100}%` }} />
      </div>
      <div className="col-span-2 flex flex-col items-end gap-1.5 sm:col-span-1">
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold">{well.boron == null ? '—' : `${trFmt(well.boron, 1)} mg/l`}</span>
          <span className={`chip ${STATUS_STYLE[well.status]}`}>{STATUS_LABEL[well.status]}</span>
        </div>
        {chip && <ActionChip action={chip.action} applied={chip.applied} />}
      </div>
    </div>
  );
}
