import { STATUS_LABEL, STATUS_STYLE, type Well } from '../lib/mockData';
import { trFmt, IRRIGATION_LIMIT } from '../lib/twin';

const MAX = 2; // mg/l scale for bars; limit marker sits at 1 mg/l

export default function WellBar({ well }: { well: Well }) {
  const bPct = well.boron == null ? 0 : Math.min(100, (well.boron / MAX) * 100);
  const mPct = well.mixing == null ? 0 : Math.min(100, (well.mixing / 2) * 100);
  return (
    <div className="grid grid-cols-[56px_1fr] items-center gap-3 sm:grid-cols-[56px_1fr_190px]">
      <span className="text-sm font-medium">{well.name}</span>
      <div className="relative space-y-1" role="img"
        aria-label={well.boron == null ? `${well.name} bakımda` : `${well.name}: tahmini bor ${trFmt(well.boron, 1)} mg/l, jeotermal karışım %${trFmt(well.mixing ?? 0, 1)}`}>
        <div className="h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-brand" style={{ width: `${bPct}%` }} /></div>
        <div className="h-2 rounded-full bg-gray-100"><div className="h-2 rounded-full bg-warn" style={{ width: `${mPct}%` }} /></div>
        <div className="absolute -top-1 bottom-[-4px] w-0.5 bg-danger" style={{ left: `${(IRRIGATION_LIMIT / MAX) * 100}%` }} />
      </div>
      <div className="col-span-2 flex items-center justify-end gap-3 sm:col-span-1">
        <span className="text-sm font-semibold">{well.boron == null ? '—' : `${trFmt(well.boron, 1)} mg/l`}</span>
        <span className={`chip ${STATUS_STYLE[well.status]}`}>{STATUS_LABEL[well.status]}</span>
      </div>
    </div>
  );
}
