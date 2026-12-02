import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { useMemo } from 'react';
import { WELLS } from '../../lib/mockData';
import { liveSeries } from '../../lib/sim';
import { useStore } from '../../lib/store';
import { fmtLimit, trFmt } from '../../lib/twin';

const keys = [['k1', 0], ['k2', 1], ['k3', 2]] as const;

function Tip({ active, payload, label }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold">{label}</div>
      {keys.map(([k, i]) => {
        const p = payload.find((x) => x.dataKey === k);
        return p ? (
          <div key={k} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: WELLS[i].color }} />
            <span className="w-12">{WELLS[i].name}</span>
            <b>{trFmt(p.value as number)} mg/l</b>
          </div>
        ) : null;
      })}
    </div>
  );
}

export default function OverviewChart() {
  const { state } = useStore();
  const { limit } = state;
  const data = useMemo(() => {
    const [a, b, c] = [1, 2, 3].map((id) => liveSeries(id, 24, state.events, state.now));
    return a.map((p, i) => ({ label: p.label, k1: p.boron, k2: b[i].boron, k3: c[i].boron }));
  }, [state.events, state.now]);
  const top = Math.ceil(Math.max(limit * 1.3, ...data.map((d) => Math.max(d.k1, d.k2, d.k3))) * 2) / 2;
  return (
    <div className="h-[260px] w-full" role="img" aria-label={`Son 24 saatte kuyu bazında tahmini bor grafiği ve etkin sınır çizgisi (${fmtLimit(limit)} mg/l).`}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="#ECEEF1" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7280' }} tickLine={false} axisLine={false} interval={5} />
          <YAxis domain={[0, top]} tick={{ fontSize: 11, fill: '#6B7280' }} tickLine={false} axisLine={false}
            tickFormatter={(v: number) => trFmt(v, 1)} />
          <Tooltip content={<Tip />} cursor={{ stroke: '#9CA3AF', strokeDasharray: '3 3' }} />
          <ReferenceLine y={limit} stroke="#E5484D" strokeDasharray="5 4"
            label={{ value: `Sınır ${fmtLimit(limit)} mg/l · ${state.modeText}`, position: 'insideTopRight', fill: '#E5484D', fontSize: 11 }} />
          {keys.map(([k, i]) => (
            <Line key={k} type="monotone" dataKey={k} stroke={WELLS[i].color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
