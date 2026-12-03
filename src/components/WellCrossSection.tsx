import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { drawdown, trFmt, type TwinEvent } from '../lib/twin';
import { mixingOf } from '../lib/mockData';
import { GEO_END } from '../config/alasehir';
import { usePrefersReducedMotion } from '../lib/reducedMotion';

// ---------- Geometry (SVG user units) ----------
const W = 760;
const H = 476;
const X0 = 56; // left edge of drawing
const X1 = 560; // right edge of drawing
const CX = 300; // well axis
const Y_SURFACE = 96;
const Y_BOTTOM = 456;
const PX_PER_M = (Y_BOTTOM - Y_SURFACE) / 200; // 1.8 px per metre
const Y_WT = 150; // undisturbed water table
const Y_CLAY_TOP = 276;
const Y_CLAY_BOTTOM = 306;
const Y_SCREEN_TOP = 232;
const Y_SCREEN_BOTTOM = 268;
const PLUME_BASE_Y = 332;
const FAULT: [number, number][] = [[CX + 8, Y_SCREEN_BOTTOM], [CX + 24, 286], [CX + 18, 304], [CX + 46, 330], [CX + 40, 356], [CX + 68, 382], [CX + 66, 410], [CX + 92, 434], [CX + 100, Y_BOTTOM]];
const DRAW_SCALE = 3.4; // visual px per metre of drawdown (exaggerated so the cone is readable)

const depthY = (m: number) => Y_SURFACE + m * PX_PER_M;
const hash = (i: number) => { const s = Math.sin(i * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); };
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** Smooth, slightly irregular horizontal boundary (deterministic). */
function wavyTop(yBase: number, amp: number, seed: number): string {
  const pts: [number, number][] = [];
  for (let x = X0; x <= X1 + 28; x += 28) {
    pts.push([x, yBase + amp * (Math.sin(x / 41 + seed) + 0.5 * Math.sin(x / 17 + seed * 2.3))]);
  }
  let d = `M${pts[0][0]} ${pts[0][1].toFixed(1)}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const mx = (pts[i][0] + pts[i + 1][0]) / 2, my = (pts[i][1] + pts[i + 1][1]) / 2;
    d += ` Q${pts[i][0]} ${pts[i][1].toFixed(1)} ${mx.toFixed(1)} ${my.toFixed(1)}`;
  }
  return d;
}
const closeDown = (top: string) => `${top} L${X1 + 28} ${Y_BOTTOM + 20} L${X0} ${Y_BOTTOM + 20} Z`;
const TOP_CLAY = wavyTop(Y_CLAY_TOP, 4, 1.3);
const TOP_RES = wavyTop(Y_CLAY_BOTTOM, 5, 4.2);

/** Water table with cone of depression. Same command structure for every d so Framer can tween it. */
function waterTablePath(dPx: number): string {
  const y = Y_WT, r = 200;
  return `M${X0} ${y} L${CX - r} ${y} C${CX - 110} ${y} ${CX - 50} ${y + dPx * 0.9} ${CX - 9} ${y + dPx} L${CX + 9} ${y + dPx} C${CX + 50} ${y + dPx * 0.9} ${CX + 110} ${y} ${CX + r} ${y} L${X1} ${y}`;
}

/** Plume rising along the fault; height proportional to mixing fraction. */
function plumeTopY(m: number): number {
  return clamp(PLUME_BASE_Y - 14 - 2200 * m, 196, PLUME_BASE_Y - 14);
}
function plumePath(m: number): string {
  const top = plumeTopY(m);
  const bx = CX + 44;
  const tx = Math.max(CX + 8, CX + 8 + (top - Y_SCREEN_BOTTOM) * 0.5);
  const mid = (PLUME_BASE_Y + top) / 2 + 10;
  return `M${bx - 52} ${PLUME_BASE_Y} C${bx - 48} ${mid} ${tx - 26} ${top + 28} ${tx} ${top} C${tx + 26} ${top + 28} ${bx + 48} ${mid} ${bx + 52} ${PLUME_BASE_Y} Z`;
}

/** Boron -> colour (blue 0.3 mg/l, orange ~1.1, red 2+). */
function boronColor(b: number): string {
  const t = clamp((b - 0.3) / 1.7, 0, 1);
  const stops: [number, number, number][] = [[59, 130, 246], [245, 158, 11], [220, 38, 38]];
  const s = t * 2, i = Math.min(1, Math.floor(s)), f = s - i;
  const c = stops[i].map((v, k) => Math.round(v + (stops[i + 1][k] - v) * f));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

/** q: what the well pumps (0 = stopped); wellB: boron in the well water; cleanQ: clean water blended at the surface. */
interface Props { q: number; t: number; event: TwinEvent; wellB: number; cleanQ?: number; delivered?: number }

export default function WellCrossSection({ q, t, event, wellB: b, cleanQ = 0, delivered }: Props) {
  const reduce = usePrefersReducedMotion();
  const m = mixingOf(b) / 100;
  const stopped = q <= 0;
  const dd = stopped ? 0 : Math.max(0, drawdown(q));
  const dPx = dd * DRAW_SCALE;
  const wt = waterTablePath(dPx);
  const waterY = Y_WT + dPx;
  const color = boronColor(b);
  const sensorFault = event === 'fault';
  const top = plumeTopY(m);

  const nParticles = clamp(Math.round(4 + m * 900), 4, 22);
  const speed = clamp(5.2 - m * 150, 1.8, 5.2); // seconds per rise
  const particles = useMemo(() => Array.from({ length: 22 }, (_, i) => ({ ox: (hash(i) - 0.5) * 60, oy: hash(i + 50) * 26, dur: 0.8 + hash(i + 90) * 0.5, delay: hash(i + 130) * 3, r: 1.6 + hash(i + 7) * 1.6 })), []);
  const label = `Kuyu kesiti, +${t} saat: jeotermal karışım yüzde ${trFmt(m * 100, 1)}, tahmini bor ${trFmt(b)} mg/l, su seviyesi düşümü ${trFmt(dd, 1)} m.${sensorFault ? ' Sensör tutarsız okuma veriyor.' : ''}`;
  const tw = { duration: 0.4, ease: 'easeInOut' as const };
  const faultD = FAULT.map((p, i) => `${i ? 'L' : 'M'}${p[0]} ${p[1]}`).join(' ');

  const leaders: { y: number; lines: string[]; color: string; tx?: number }[] = [
    { y: 123, lines: ['Doymamış zon'], color: '#7A6A4F' },
    { y: 213, lines: ['Temiz su akiferi'], color: '#2F6FA3' },
    { y: 291, lines: ['Kil katman'], color: '#6F6150' },
    { y: 372, lines: ['Jeotermal rezervuar', `bor ~${Math.round(GEO_END.boron)} mg/l`], color: '#A5411B' },
  ];
  const mixPct = trFmt(m * 100, 1);

  return (
    <div>
      <svg viewBox={`0 0 ${W} ${H}`} className="block h-auto w-full" role="img" aria-label={label} fontFamily="DM Sans, sans-serif">
        <defs>
          <linearGradient id="xs-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#E3F0FA" /><stop offset="1" stopColor="#F7FAFC" /></linearGradient>
          <linearGradient id="xs-unsat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#EFE4CC" /><stop offset="1" stopColor="#E6D5B2" /></linearGradient>
          <linearGradient id="xs-aq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#D6EAF8" /><stop offset="1" stopColor="#A6CDEC" /></linearGradient>
          <linearGradient id="xs-clay" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#C4B3A0" /><stop offset="1" stopColor="#B09D88" /></linearGradient>
          <linearGradient id="xs-res" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#F6B877" /><stop offset=".45" stopColor="#E5793A" /><stop offset="1" stopColor="#8E2A1B" /></linearGradient>
          <linearGradient id="xs-plume" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stopColor="#EA580C" stopOpacity=".95" /><stop offset=".6" stopColor="#F97316" stopOpacity=".8" /><stop offset="1" stopColor="#FBBF24" stopOpacity=".55" /></linearGradient>
          <linearGradient id="xs-steel" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#8A94A1" /><stop offset=".45" stopColor="#D3D9E0" /><stop offset="1" stopColor="#7C8693" /></linearGradient>
          <linearGradient id="xs-bore" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="#000" stopOpacity=".28" /><stop offset=".35" stopColor="#000" stopOpacity="0" /><stop offset="1" stopColor="#000" stopOpacity=".12" /></linearGradient>
          <linearGradient id="xs-scale" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stopColor="rgb(59,130,246)" /><stop offset=".5" stopColor="rgb(245,158,11)" /><stop offset="1" stopColor="rgb(220,38,38)" /></linearGradient>
          <pattern id="xs-dots" width="9" height="9" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r=".8" fill="#B79F74" opacity=".6" /><circle cx="6.5" cy="6" r=".6" fill="#B79F74" opacity=".5" /></pattern>
          <pattern id="xs-wave" width="44" height="14" patternUnits="userSpaceOnUse"><path d="M0 7 Q11 1 22 7 T44 7" fill="none" stroke="#fff" strokeWidth="1" opacity=".45" /></pattern>
          <pattern id="xs-hatch" width="8" height="5" patternUnits="userSpaceOnUse"><path d="M0 2.5H8" stroke="#7D6D5A" strokeWidth=".9" opacity=".45" /></pattern>
          <filter id="xs-blur" filterUnits="userSpaceOnUse" x="56" y="150" width="504" height="306"><feGaussianBlur stdDeviation="5" /></filter>
          <clipPath id="xs-clip"><rect x={X0} y={Y_SURFACE} width={X1 - X0} height={Y_BOTTOM - Y_SURFACE} /></clipPath>
        </defs>

        {/* Sky / surface strip */}
        <rect x={X0} y="20" width={X1 - X0} height={Y_SURFACE - 20} fill="url(#xs-sky)" />
        
        {/* Subsurface layers (clipped) */}
        <g clipPath="url(#xs-clip)">
          <rect x={X0} y={Y_SURFACE} width={X1 - X0} height={Y_WT - Y_SURFACE} fill="url(#xs-unsat)" />
          <rect x={X0} y={Y_SURFACE} width={X1 - X0} height={Y_WT - Y_SURFACE} fill="url(#xs-dots)" />
          <rect x={X0} y={Y_WT} width={X1 - X0} height={Y_BOTTOM - Y_WT} fill="url(#xs-aq)" />
          <path d={closeDown(TOP_CLAY)} fill="url(#xs-clay)" />
          <path d={closeDown(TOP_CLAY)} fill="url(#xs-hatch)" />
          <rect x={X0} y={Y_WT} width={X1 - X0} height={Y_CLAY_TOP - Y_WT - 4} fill="url(#xs-wave)" />
          <path d={closeDown(TOP_RES)} fill="url(#xs-res)" />
          {/* dewatered cone */}
          <motion.path d={`${wt} Z`} initial={false} animate={{ d: `${wt} Z` }} transition={tw} fill="url(#xs-unsat)" />
          <motion.path d={`${wt} Z`} initial={false} animate={{ d: `${wt} Z` }} transition={tw} fill="url(#xs-dots)" />

          {/* Geothermal upconing plume (surges when a spike event is added) */}
          <motion.g
            key={event === 'spike' ? 'spike' : 'rest'}
            initial={event === 'spike' && !reduce ? { scaleY: 0.55, opacity: 0.6 } : false}
            animate={{ scaleY: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 110, damping: 7 }}
            style={{ transformOrigin: `${CX + 44}px ${PLUME_BASE_Y}px` }}
          >
            <motion.path d={plumePath(m)} initial={false} animate={{ d: plumePath(m) }} transition={tw} fill="url(#xs-plume)" filter="url(#xs-blur)" />
            {particles.slice(0, nParticles).map((p, i) => {
              const x = CX + 44 + p.ox * 0.9 - (PLUME_BASE_Y - top) * 0.12;
              const y0 = PLUME_BASE_Y - p.oy, y1 = top + 8 + p.oy * 0.3;
              return reduce ? (
                <circle key={i} cx={x} cy={(y0 + y1) / 2} r={p.r} fill="#FFF3D6" opacity=".75" />
              ) : (
                <motion.circle key={i} cx={x} r={p.r} fill="#FFF3D6"
                  initial={{ cy: y0, opacity: 0 }} animate={{ cy: [y0, y1], opacity: [0, 0.9, 0] }}
                  transition={{ duration: speed * p.dur, repeat: Infinity, ease: 'linear', delay: p.delay }} />
              );
            })}
          </motion.g>

          {/* Fault: slightly jagged fracture */}
          <path d={faultD} fill="none" stroke="#fff" strokeOpacity=".35" strokeWidth="5" strokeLinejoin="round" />
          <path d={faultD} fill="none" stroke="#5B2E17" strokeWidth="1.8" strokeLinejoin="round" strokeDasharray="7 3" />
        </g>

        {/* Water table line */}
        <motion.path d={wt} initial={false} animate={{ d: wt }} transition={tw} fill="none" stroke="#2B6CB0" strokeWidth="2" clipPath="url(#xs-clip)" />

        {/* Ground line + frame */}
        <path d={`M${X0} ${Y_SURFACE} H${X1}`} stroke="#6E5F45" strokeWidth="2.5" />
        <rect x={X0} y={Y_SURFACE} width={X1 - X0} height={Y_BOTTOM - Y_SURFACE} fill="none" stroke="#9CA3AF" strokeWidth="1" />

        {/* Well: casing, bore, water, slotted screen */}
        <rect x={CX - 9} y={Y_SURFACE - 2} width="18" height={Y_SCREEN_BOTTOM - Y_SURFACE + 2} fill="url(#xs-steel)" stroke="#6B7480" strokeWidth=".8" />
        <rect x={CX - 5} y={Y_SURFACE - 2} width="10" height={Y_SCREEN_BOTTOM - Y_SURFACE + 2} fill="#EEF2F6" />
        <motion.rect x={CX - 5} y={waterY} width="10" height={Y_SCREEN_BOTTOM - waterY} fill={color} initial={false} animate={{ attrY: waterY, height: Y_SCREEN_BOTTOM - waterY, fill: color }} transition={tw} opacity=".9" />
        <rect x={CX - 5} y={Y_SURFACE - 2} width="10" height={Y_SCREEN_BOTTOM - Y_SURFACE + 2} fill="url(#xs-bore)" />
        {/* riser pipe with pumping flow */}
        <motion.path d={`M${CX} ${Y_SCREEN_BOTTOM - 8} V${Y_SURFACE}`} stroke={color} initial={false} animate={{ stroke: color }} transition={tw} strokeWidth="3.5" fill="none" />
        {stopped ? null : reduce ? (
          <path d={`M${CX} ${Y_SCREEN_BOTTOM - 8} V${Y_SURFACE}`} stroke="#fff" strokeOpacity=".8" strokeWidth="1.6" strokeDasharray="3 7" fill="none" />
        ) : (
          <motion.path d={`M${CX} ${Y_SCREEN_BOTTOM - 8} V${Y_SURFACE}`} stroke="#fff" strokeOpacity=".85" strokeWidth="1.6" strokeDasharray="3 7" fill="none"
            animate={{ strokeDashoffset: [0, -10] }} transition={{ duration: clamp(1.1 - (q - 20) / 80, 0.4, 1.1), repeat: Infinity, ease: 'linear' }} />
        )}
        {/* screen slots */}
        <rect x={CX - 9} y={Y_SCREEN_TOP} width="18" height={Y_SCREEN_BOTTOM - Y_SCREEN_TOP} fill="#9AA4B0" stroke="#6B7480" strokeWidth=".8" />
        {Array.from({ length: 6 }, (_, k) => (
          <g key={k}><rect x={CX - 8} y={Y_SCREEN_TOP + 3 + k * 5.6} width="6" height="2.2" rx="1" fill="#EEF2F6" /><rect x={CX + 2} y={Y_SCREEN_TOP + 3 + k * 5.6} width="6" height="2.2" rx="1" fill="#EEF2F6" /></g>
        ))}
        <rect x={CX - 9} y={Y_SCREEN_BOTTOM} width="18" height="4" rx="1.5" fill="#6B7480" />

        {/* Pump station + sensor */}
        <rect x={CX - 24} y={Y_SURFACE - 7} width="48" height="7" rx="2" fill="#4B5563" />
        <rect x={CX - 14} y={Y_SURFACE - 32} width="28" height="25" rx="5" fill="#1F3A3A" />
        <rect x={CX - 14} y={Y_SURFACE - 32} width="28" height="6" rx="3" fill="#2E5555" />
        <path d={`M${CX + 14} ${Y_SURFACE - 18} H${CX + 54} V${Y_SURFACE - 7}`} stroke="#6B7280" strokeWidth="6" fill="none" strokeLinejoin="round" />
        <rect x={CX - 9} y={Y_SURFACE - 52} width="18" height="15" rx="3" fill="#fff" stroke="#CBD5E1" />
        <rect x={CX - 2} y={Y_SURFACE - 37} width="4" height="5" fill="#94A3B8" />
        {sensorFault ? (
          <>
            <circle cx={CX} cy={Y_SURFACE - 44.5} r="3.5" fill="#E5484D" />
            <g>
              <rect x={CX - 118} y={Y_SURFACE - 58} width="98" height="20" rx="10" fill="#FDECEC" stroke="#F5B5B5" />
              <text x={CX - 69} y={Y_SURFACE - 44} textAnchor="middle" fontSize="13" fontWeight="600" fill="#C62828">tutarsız okuma</text>
            </g>
          </>
        ) : (
          <>
            {!reduce && (
              <motion.circle cx={CX} cy={Y_SURFACE - 44.5} fill="none" stroke="#16A34A" strokeWidth="1.2"
                initial={{ r: 3.5, opacity: 0.7 }} animate={{ r: [3.5, 9], opacity: [0.7, 0] }} transition={{ duration: 1.8, repeat: Infinity, ease: 'easeOut' }} />
            )}
            <circle cx={CX} cy={Y_SURFACE - 44.5} r="3.5" fill="#16A34A" />
          </>
        )}
        <text x={CX - 30} y={Y_SURFACE - 12} textAnchor="end" fontSize="13" fill="#4B5563">{stopped ? 'Pompa durdu' : cleanQ > 0 ? '' : 'Pompa'}</text>
        {cleanQ > 0 && (
          <g>
            <path d={`M${CX - 130} 44 V${Y_SURFACE - 18} H${CX - 14}`} stroke="#2563EB" strokeWidth="5" fill="none" strokeLinejoin="round" />
            <rect x={CX - 194} y="24" width="128" height="22" rx="11" fill="#2563EB" />
            <text x={CX - 130} y="39" textAnchor="middle" fontSize="13" fontWeight="600" fill="#fff">+ temiz su {cleanQ}</text>
          </g>
        )}

        {/* Drawdown dimension */}
        <g stroke="#1E3A5F" strokeWidth="1">
          <path d={`M${CX - 20} ${Y_WT} V${Y_WT + dPx}`} /><path d={`M${CX - 24} ${Y_WT}H${CX - 16}M${CX - 24} ${Y_WT + dPx}H${CX - 16}`} />
        </g>
        <text x={CX - 28} y={Y_WT + dPx / 2 + 4} textAnchor="end" fontSize="13" fontWeight="600" fill="#1E3A5F" stroke="#D6EAF8" strokeWidth="3" paintOrder="stroke">
          ≈ {trFmt(dd, 1)} m
        </text>

        {/* Depth ruler */}
        <g stroke="#6B7280" strokeWidth="1">
          <path d={`M${X0 - 6} ${Y_SURFACE} V${Y_BOTTOM}`} />
          {Array.from({ length: 21 }, (_, k) => k * 10).map((d) => (
            <path key={d} d={`M${X0 - (d % 50 === 0 ? 14 : 10)} ${depthY(d)} H${X0 - 6}`} />
          ))}
        </g>
        {[0, 50, 100, 150, 200].map((d) => (
          <text key={d} x={X0 - 18} y={depthY(d) + 4} textAnchor="end" fontSize="13" fill="#4B5563">{d} m</text>
        ))}

        {/* Layer labels with leader lines */}
        {leaders.map((l) => (
          <g key={l.y}>
            <circle cx={X1 - 22} cy={l.y} r="2.5" fill={l.color} />
            <path d={`M${X1 - 22} ${l.y} H${X1 + 12}`} stroke={l.color} strokeWidth=".9" />
            {l.lines.map((s, i) => (
              <text key={s} x={X1 + 16} y={l.y + 4 + i * 14 - (l.lines.length - 1) * 7} fontSize="14" fill={l.color} fontWeight={i === 0 ? 600 : 400}>{s}</text>
            ))}
          </g>
        ))}
        <g>
          <circle cx={FAULT[7][0]} cy={FAULT[7][1]} r="2.5" fill="#5B2E17" />
          <path d={`M${FAULT[7][0]} ${FAULT[7][1]} H${X1 + 12}`} stroke="#5B2E17" strokeWidth=".9" />
          <text x={X1 + 16} y={FAULT[7][1] + 4} fontSize="14" fontWeight="600" fill="#5B2E17">Fay hattı</text>
        </g>

        {/* Legend */}
        <g transform={`translate(${X1 - 196} 24)`}>
          <rect width="192" height="68" rx="10" fill="#fff" fillOpacity=".95" stroke="#E5E7EB" />
          <rect x="10" y="9" width="12" height="12" rx="3" fill="#A6CDEC" /><text x="28" y="20" fontSize="12.5" fill="#374151">Temiz su</text>
          <rect x="102" y="9" width="12" height="12" rx="3" fill="#E5793A" /><text x="120" y="20" fontSize="12.5" fill="#374151">Jeotermal</text>
          <text x="10" y="38" fontSize="12" fill="#374151">Bor renk ölçeği (mg/l)</text>
          <rect x="10" y="44" width="172" height="7" rx="3.5" fill="url(#xs-scale)" />
          <text x="10" y="63" fontSize="11" fill="#6B7280">0,3</text><text x="96" y="63" textAnchor="middle" fontSize="11" fill="#6B7280">1,15</text><text x="182" y="63" textAnchor="end" fontSize="11" fill="#6B7280">2+</text>
        </g>
      </svg>

      <div className={`mt-3 grid gap-3 ${delivered == null ? 'grid-cols-3' : 'grid-cols-2 sm:grid-cols-4'}`}>
        <Readout label="Jeotermal karışım" value={`%${mixPct}`} />
        <Readout label="Kuyudaki bor" value={trFmt(b)} unit="mg/l" />
        {delivered != null && <Readout label="Şebekeye giden bor" value={trFmt(delivered)} unit="mg/l" />}
        <Readout label="Su seviyesi düşümü" value={trFmt(dd, 1)} unit="m" />
      </div>
    </div>
  );
}

function Readout({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-xl border border-line px-3 py-2.5">
      <div className="text-xs text-muted">{label}</div>
      <div className="mt-0.5 text-xl font-bold" aria-live="polite">{value}{unit && <span className="ml-1 text-xs font-medium text-muted">{unit}</span>}</div>
    </div>
  );
}
