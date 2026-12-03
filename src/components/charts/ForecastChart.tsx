import { useMemo } from 'react';
import { CartesianGrid, Line, LineChart, ReferenceDot, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, type TooltipProps } from 'recharts';
import { fmtLimit, trFmt } from '../../lib/twin';
import { HORIZON } from '../../config/constants';
import { crossing } from '../../lib/whatIf';

function Tip({ active, payload }: TooltipProps<number, string>) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload as { t: number; boron: number };
  return (
    <div className="rounded-xl border border-line bg-white px-3 py-2 text-xs shadow-md">
      <div className="font-semibold">+{p.t} sa</div>
      <div>Tahmini bor: <b>{trFmt(p.boron)} mg/l</b></div>
    </div>
  );
}

interface Props { value: (t: number) => number; compare?: (t: number) => number; t: number; limit: number; limitLabel: string }

export default function ForecastChart({ value, compare, t, limit, limitLabel }: Props) {
  const data = useMemo(() => Array.from({ length: HORIZON + 1 }, (_, h) => ({ t: h, boron: value(h), other: compare?.(h) })), [value, compare]);
  const cross = crossing(value, limit);
  const maxB = Math.max(limit * 1.3, ...data.map((d) => Math.max(d.boron, d.other ?? 0)));
  return (
    <div className="h-[300px] w-full" role="img"
      aria-label={`Önümüzdeki 48 saat için tahmini bor. Seçili zaman +${t} saatte ${trFmt(value(t))} mg/l.`}>
      <ResponsiveContainer>
        <LineChart data={data} margin={{ top: 10, right: 16, left: -12, bottom: 0 }}>
          <CartesianGrid stroke="#ECEEF1" strokeDasharray="2 4" vertical={false} />
          <XAxis dataKey="t" type="number" domain={[0, 48]} ticks={[0, 12, 24, 36, 48]} tickFormatter={(v: number) => `+${v} sa`}
            tick={{ fontSize: 11, fill: '#6B7280' }} tickLine={false} axisLine={false} />
          <YAxis domain={[0, Math.ceil(maxB * 2) / 2]} tick={{ fontSize: 11, fill: '#6B7280' }} tickLine={false} axisLine={false}
            tickFormatter={(v: number) => trFmt(v, 1)} />
          <Tooltip content={<Tip />} cursor={false} />
          <ReferenceLine y={limit} stroke="#E5484D" strokeDasharray="5 4"
            label={{ value: `Sınır ${fmtLimit(limit)} mg/l · ${limitLabel}`, position: 'insideBottomRight', fill: '#E5484D', fontSize: 11 }} />
          <ReferenceLine x={t} stroke="#9CA3AF" strokeWidth={1.5} />
          {compare && <Line type="monotone" dataKey="other" stroke="#9CA3AF" strokeWidth={2} strokeDasharray="6 4" dot={false} activeDot={false} isAnimationActive={false} />}
          <Line type="monotone" dataKey="boron" stroke="#2563EB" strokeWidth={2.5} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          {cross !== null && <ReferenceDot x={cross} y={limit} r={5} fill="#E5484D" stroke="#fff" strokeWidth={1.5} />}
          <ReferenceDot x={t} y={value(t)} r={5} fill="#2563EB" stroke="#fff" strokeWidth={1.5} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
