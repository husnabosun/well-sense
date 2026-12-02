import { useMemo } from 'react';
import { Line, LineChart, ReferenceLine, ResponsiveContainer, YAxis } from 'recharts';
import { liveSeries } from '../lib/sim';
import { useStore } from '../lib/store';

/** 24-hour boron sparkline with the active limit line. */
export default function Sparkline({ wellId, color }: { wellId: number; color: string }) {
  const { state } = useStore();
  const { limit } = state;
  const data = useMemo(() => liveSeries(wellId, 24, state.events, state.now), [wellId, state.events, state.now]);
  const top = Math.max(limit * 1.3, ...data.map((d) => d.boron));
  return (
    <div className="h-14" role="img" aria-label="Son 24 saat tahmini bor eğilimi ve etkin sınır çizgisi">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 4, right: 2, bottom: 4, left: 2 }}>
          <YAxis hide domain={[0, top]} />
          <ReferenceLine y={limit} stroke="#E5484D" strokeDasharray="4 3" />
          <Line type="monotone" dataKey="boron" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
