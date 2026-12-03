import { useMemo } from 'react';
import { Area, CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { wellSeriesWithLab } from '../../lib/mockData';
import { liveSeries } from '../../lib/sim';
import { useStore } from '../../lib/store';
import { fmtLimit, trFmt } from '../../lib/twin';

function Tip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as { label: string; h: number; boron: number; lo: number; hi: number; lab?: number };
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold">{p.h === 0 ? 'Şimdi' : `${-p.h} sa önce`} · {p.label}</div>
      <div>Model: <b>{trFmt(p.boron)} mg/l</b></div>
      <div className="text-muted">Güven aralığı: {trFmt(p.lo)}–{trFmt(p.hi)}</div>
      {p.lab !== undefined && <div className="text-[#B45309]">Laboratuvar: <b>{trFmt(p.lab)} mg/l</b></div>}
    </div>
  );
}

export default function WellChart({ wellId }: { wellId: number }) {
  const { state } = useStore();
  const { limit } = state;
  const suspended = !!state.wells.find((w) => w.id === wellId)?.suspended;
  const labs = useMemo(() => wellSeriesWithLab(wellId), [wellId]);
  const data = useMemo(
    () => liveSeries(wellId, 72, state.events, state.now).map((p, i) => ({ ...p, lab: labs[i]?.lab, band: [p.lo, p.hi] as [number, number] })).filter((p) => !suspended || p.h < -3),
    [wellId, labs, state.events, state.now, suspended],
  );
  const top = Math.ceil(Math.max(limit * 1.3, ...data.map((d) => d.hi)) * 2) / 2;
  return (
    <div className="h-[280px] w-full" role="img" aria-label="Son 72 saatte tahmini bor, güven aralığı, sınır değerleri ve laboratuvar numuneleri">
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid stroke="#ECEEF1" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#6B7280' }} tickLine={false} axisLine={false} interval={11} />
          <YAxis domain={[0, top]} tick={{ fontSize: 11, fill: '#6B7280' }} tickLine={false} axisLine={false}
            tickFormatter={(v: number) => trFmt(v, 1)} />
          <Tooltip content={<Tip />} cursor={{ stroke: '#9CA3AF', strokeDasharray: '3 3' }} />
          <ReferenceLine y={limit * 0.8} stroke="#F59E0B" strokeDasharray="2 3"
            label={{ value: 'Uyarı eşiği (0,8 × sınır)', position: 'insideBottomLeft', fill: '#B45309', fontSize: 11 }} />
          <ReferenceLine y={limit} stroke="#E5484D" strokeDasharray="6 4"
            label={{ value: `Sınır ${fmtLimit(limit)} mg/l · ${state.modeText}`, position: 'insideTopRight', fill: '#E5484D', fontSize: 11 }} />
          <Area dataKey="band" stroke="none" fill="#2563EB" fillOpacity={0.15} isAnimationActive={false} activeDot={false} />
          <Line type="monotone" dataKey="boron" stroke="#2563EB" strokeWidth={2} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          <Line dataKey="lab" stroke="none" dot={{ r: 5, fill: '#F59E0B', stroke: '#fff', strokeWidth: 1.5 }} activeDot={{ r: 6 }} isAnimationActive={false} legendType="none" />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
