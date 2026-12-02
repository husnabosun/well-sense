import { Play, X } from 'lucide-react';
import { EVENT_PROFILES } from '../config/constants';
import { useStore } from '../lib/store';
import { elapsedH } from '../lib/sim';

/** Thin banner under the header on every page while a demo scenario runs. */
export default function ScenarioBanner() {
  const { state, clearEvents } = useStore();
  const ev = [...state.events].sort((a, b) => b.startMs - a.startMs)[0];
  if (!ev) return null;
  const wn = state.baseWells.find((w) => w.id === ev.wellId)?.name ?? `Kuyu ${ev.wellId}`;
  const detected = ev.detectedMs != null ? `sistem ${Math.max(1, Math.round(elapsedH(ev, ev.detectedMs) * 60))} dk sonra algıladı` : 'sistem izliyor…';
  const more = state.events.length - 1;
  return (
    <div className="flex items-center gap-3 border-b border-[#F5DDB8] bg-[#FFF1DF] px-4 py-1.5 text-sm text-[#9A5B00] sm:px-7" role="status">
      <Play size={14} className="shrink-0" aria-hidden="true" />
      <p className="min-w-0 flex-1 truncate font-medium">
        Demo senaryosu: {wn} · {EVENT_PROFILES[ev.type].label} · {detected}{more > 0 && <span className="font-normal"> (+{more} senaryo daha)</span>}
      </p>
      <button type="button" aria-label="Senaryoyu durdur" title="Senaryoyu durdur" className="-m-2 p-2 hover:text-ink" onClick={clearEvents}><X size={16} aria-hidden="true" /></button>
    </div>
  );
}
