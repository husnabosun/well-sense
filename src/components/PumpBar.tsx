import { useEffect, useRef, useState } from 'react';
import { usePrefersReducedMotion } from '../lib/reducedMotion';
import InfoTip, { TIPS } from './InfoTip';

/** Tweens to `target` whenever it changes (instant with reduced motion). */
function useTween(target: number, ms = 1100): number {
  const reduced = usePrefersReducedMotion();
  const [v, setV] = useState(target);
  const cur = useRef(target);
  useEffect(() => {
    if (reduced || cur.current === target) { cur.current = target; setV(target); return; }
    const from = cur.current;
    const t0 = performance.now();
    let raf = 0;
    const step = (t: number) => {
      const p = Math.min(1, (t - t0) / ms);
      cur.current = from + (target - from) * (1 - Math.pow(1 - p, 3));
      setV(cur.current);
      if (p < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, ms, reduced]);
  return v;
}

/** Virtual pump speed: the number and the bar animate to the new value after a decision. */
export default function PumpBar({ pct, color }: { pct: number; color: string }) {
  const v = useTween(pct);
  return (
    <div>
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted">Pompa hızı (sanal)<InfoTip text={TIPS.pump} /></span>
        <b className="text-sm" aria-label={`Pompa hızı yüzde ${pct}`}>%{Math.round(v)}</b>
      </div>
      <div className="mt-1 h-2 rounded-full bg-gray-100" role="presentation"><div className="h-2 rounded-full" style={{ width: `${Math.min(100, v)}%`, background: color }} /></div>
    </div>
  );
}
