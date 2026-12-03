import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { useMemo } from 'react';
import { liveSeries } from '../../lib/sim';
import { useStore } from '../../lib/store';
import { fmtLimit, trFmt } from '../../lib/twin';


function Tip({ active, payload, label, wells }: TooltipProps<number, string> & { wells: { id: number; name: string; color: string }[] }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold">{label}</div>
      {wells.map((w) => {
        const p = payload.find((x) => x.dataKey === `k${w.id}`);
        return p ? (
          <div key={w.id} className="flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ background: w.color }} />
            <span className="w-12">{w.name}</span>
            <b>{trFmt(p.value as number)} mg/l</b>
          </div>
        ) : null;
      })}
    </div>
  );
}

export default function OverviewChart() {
  const { state } = useStore();
  const hide = (id: number, h: number) => h >= -3 && !!state.wells.find((w) => w.id === id)?.suspended;
  const { limit } = state;
  const data = useMemo(() => {
    const series = state.wells.map((w) => liveSeries(w.id, 24, state.events, state.now));
    return series[0].map((p, i) => {
      const row: Record<string, string | number | undefined> = { label: p.label };
      state.wells.forEach((w, j) => { row[`k${w.id}`] = hide(w.id, p.h) ? undefined : series[j][i].boron; });
      return row;
    });
  }, [state.events, state.now, state.wells]);
  const top = Math.ceil(Math.max(limit * 1.3, ...data.flatMap((d) => state.wells.map((w) => Number(d[`k${w.id}`] ?? 0)))) * 2) / 2;
  return (
    <div className="h-[260px] w-full" role="img" aria-label={`Son 24 saatte kuyu bazında tahmini bor grafiği ve etkin sınır çizgisi (${fmtLimit(limit)} mg/l).`}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="#ECEEF1" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7280' }} tickLine={false} axisLine={false} interval={5} />
          <YAxis domain={[0, top]} tick={{ fontSize: 11, fill: '#6B7280' }} tickLine={false} axisLine={false}
            tickFormatter={(v: number) => trFmt(v, 1)} />
          <Tooltip content={<Tip wells={state.wells} />} cursor={{ stroke: '#9CA3AF', strokeDasharray: '3 3' }} />
          <ReferenceLine y={limit} stroke="#E5484D" strokeDasharray="5 4"
            label={{ value: `Sınır ${fmtLimit(limit)} mg/l · ${state.modeText}`, position: 'insideTopRight', fill: '#E5484D', fontSize: 11 }} />
          {state.wells.map((w) => (
            <Line key={w.id} type="monotone" dataKey={`k${w.id}`} stroke={w.color} strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
